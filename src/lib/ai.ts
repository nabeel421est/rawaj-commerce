import OpenAI from "openai";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { getSettings } from "./settings";
import { stripHtml } from "./text";
import { contextFor } from "./suppliers";
import { getAdapter } from "@/adapters/registry";
import { computeSalePrice } from "./pricing";
import { getRates } from "./currency";
import { convert } from "./money";
import { importProduct } from "./importer";
import { normalizeSupplierDescription } from "@/lib/supplier-description";
import { UserFacingErrorLite } from "./errors";

let client: OpenAI | null | undefined;
export function aiEnabled() { return !!process.env.OPENAI_API_KEY; }
function ai() {
  if (client === undefined) client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
  if (!client) throw new UserFacingErrorLite("الذكاء الاصطناعي غير مفعّل — أضف OPENAI_API_KEY في متغيرات البيئة");
  return client;
}
// Newer models (gpt-5*) need a verified OpenAI organization; fall back automatically when the account can't use them.
const FALLBACK_MODEL = "gpt-4.1-mini";
let modelOverride: string | null = null;
const model = () => modelOverride || process.env.OPENAI_MODEL || "gpt-5-mini";
function needsFallback(e: unknown) {
  const err = e as { status?: number; code?: string; message?: string };
  return (err.status === 404 || err.status === 403 || err.code === "model_not_found") && /model|verif/i.test(err.message || "") && model() !== FALLBACK_MODEL;
}

/** Turn OpenAI API failures into a message the admin can act on (shown in the dashboard). */
export function openAiErrorMessage(e: unknown): string {
  const err = e as { status?: number; code?: string; type?: string; message?: string; name?: string };
  const detail = err.message ? ` (${String(err.message).slice(0, 200)})` : "";
  if (err.status === 401) return "مفتاح OpenAI غير صحيح أو ملغى — تأكد من قيمة OPENAI_API_KEY في Railway" + detail;
  if (err.status === 429 && (err.code === "insufficient_quota" || /quota|billing/i.test(err.message || ""))) return "لا يوجد رصيد في حساب OpenAI — أضف رصيداً من platform.openai.com ← Billing" + detail;
  if (err.status === 429) return "تم تجاوز حد الطلبات في OpenAI — حاول بعد دقيقة" + detail;
  if (err.status === 404 || err.code === "model_not_found") return `النموذج ${model()} غير متاح لحسابك — غيّر OPENAI_MODEL (مثلاً gpt-4o-mini)` + detail;
  if (err.status === 403) return "حساب OpenAI لا يملك صلاحية لهذا النموذج أو المنطقة" + detail;
  if (err.status === 400) return "رفضت OpenAI الطلب" + detail;
  if (err.name === "APIConnectionTimeoutError" || /timeout/i.test(err.message || "")) return "انتهت مهلة الاتصال بـ OpenAI — حاول مرة أخرى";
  if (err.name === "SyntaxError") return "ردّ الذكاء الاصطناعي لم يكن بصيغة صحيحة — حاول مرة أخرى";
  return "فشل الاتصال بـ OpenAI" + detail;
}

export async function chatJson<T>(system: string, user: string | OpenAI.Chat.ChatCompletionContentPart[]): Promise<T> {
  try {
    const call = () => ai().chat.completions.create({
      model: model(), response_format: { type: "json_object" },
      messages: [{ role: "system", content: system + "\nRespond with a single valid JSON object only." }, { role: "user", content: user }],
    });
    let r: Awaited<ReturnType<typeof call>>;
    try { r = await call(); } catch (e) {
      if (!needsFallback(e)) throw e;
      console.warn(`[ai] model ${model()} unavailable for this account — using ${FALLBACK_MODEL}`);
      modelOverride = FALLBACK_MODEL;
      r = await call();
    }
    const text = r.choices[0]?.message?.content || "{}";
    return JSON.parse(text) as T;
  } catch (e) {
    if (e instanceof UserFacingErrorLite) throw e;
    console.error("[ai] OpenAI call failed", e);
    throw new UserFacingErrorLite(openAiErrorMessage(e));
  }
}

// ── Product content: rewrite, translate (AR/EN), SEO ──
export type ProductCopy = { titleAr: string; titleEn: string; descriptionAr: string; descriptionEn: string; seoTitleAr: string; seoTitleEn: string; seoDescAr: string; seoDescEn: string; keywords: string[] };

export async function rewriteProduct(productId: string, apply = true) {
  const p = await db.product.findUniqueOrThrow({ where: { id: productId }, include: { category: true } });
  const source = stripHtml(normalizeSupplierDescription(p.originalDescription || p.descriptionEn || "")).slice(0, 4000);
  const copy = await chatJson<ProductCopy>(
    `You are a senior e-commerce copywriter for a GCC-focused store (Bahrain, Saudi, UAE, Kuwait, Qatar, Oman).
Rewrite the product content in original wording (never copy supplier text verbatim), accurate to the facts given — never invent specs, certifications, warranties or claims.
Write natural Modern Standard Arabic (not literal translation) and clear English. Descriptions: short intro + bullet list (HTML <p>, <ul><li>). Remove supplier/brand-spam, "free shipping", "2024 hot sale" etc.
SEO titles <= 60 chars, meta descriptions <= 155 chars. 6-10 keywords mixing Arabic and English search terms.
JSON keys: titleAr, titleEn, descriptionAr, descriptionEn, seoTitleAr, seoTitleEn, seoDescAr, seoDescEn, keywords.`,
    `Title: ${p.titleEn}\nBrand: ${p.brand || "-"}\nCategory: ${p.category?.nameEn || "-"}\nSpecs: ${JSON.stringify(p.specs || {})}\nSupplier description:\n${source}`,
  );
  if (apply) {
    await db.product.update({ where: { id: productId }, data: {
      titleAr: copy.titleAr, titleEn: copy.titleEn || p.titleEn, descriptionAr: copy.descriptionAr, descriptionEn: copy.descriptionEn,
      seoTitleAr: copy.seoTitleAr, seoTitleEn: copy.seoTitleEn, seoDescAr: copy.seoDescAr, seoDescEn: copy.seoDescEn, keywords: copy.keywords?.slice(0, 12) ?? [], aiGenerated: true,
    } });
  }
  return copy;
}

// ── Image search → keywords ──
export async function imageToQuery(imageDataUrl: string) {
  const r = await chatJson<{ query: string; queryAr: string; category: string }>(
    "Identify the main retail product in the image. Return a concise English search query (3-6 words), the Arabic equivalent, and a category word.",
    [{ type: "text", text: "What product is this?" }, { type: "image_url", image_url: { url: imageDataUrl } }],
  );
  return r;
}

// ── Research agent: finds real candidates from connected suppliers, scores margin, asks the model to rank ──
export async function researchProducts(opts: { keywords?: string[]; perSupplier?: number; byUserId?: string } = {}) {
  const cfg = await getSettings(["ai.targetCountries", "ai.minMarginPercent", "ai.autoPublish", "pricing.paymentFeePercent", "pricing.paymentFeeFixedUsd", "pricing.minProfitUsd", "pricing.defaultMarginValue", "pricing.defaultShippingUsd"]);
  const suppliers = await db.supplier.findMany({ where: { isActive: true, status: "CONNECTED" } });
  if (!suppliers.length) throw new Error("لا يوجد موردون متصلون — اربط مورداً واحداً على الأقل");
  const rates = await getRates();
  const keywords = opts.keywords?.length ? opts.keywords : ["trending gadgets", "home organization", "fitness accessories", "beauty tools", "kids toys"];
  type Cand = { supplierId: string; supplier: string; externalId: string; title: string; image?: string; costUsd: number; listUsd?: number; shippingUsd: number; rating?: number; reviews?: number; commission?: number; mode: string; estSaleUsd: number; estMarginPct: number; seller?: string };
  const candidates: Cand[] = [];
  for (const s of suppliers) {
    const a = getAdapter(s.adapter);
    const ctx = contextFor(s);
    for (const kw of keywords.slice(0, 5)) {
      try {
        const r = a.bestSellers ? await a.bestSellers(ctx, { keyword: kw, pageSize: opts.perSupplier || 10 }) : a.search ? await a.search(ctx, { keyword: kw, pageSize: opts.perSupplier || 10, sort: "orders" }) : null;
        for (const p of r?.items || []) {
          const costUsd = convert(p.price, p.currency, "USD", rates);
          const ship = p.shippingCost != null ? convert(p.shippingCost, p.currency, "USD", rates) : Number(cfg["pricing.defaultShippingUsd"]);
          const sale = computeSalePrice({ costUsd, shippingUsd: ship, rule: { marginType: "percent", marginValue: Number(cfg["pricing.defaultMarginValue"]) }, minProfitUsd: Number(cfg["pricing.minProfitUsd"]), paymentFeePercent: Number(cfg["pricing.paymentFeePercent"]), paymentFeeFixedUsd: Number(cfg["pricing.paymentFeeFixedUsd"]), includeShippingInPrice: false });
          candidates.push({ supplierId: s.id, supplier: s.name, externalId: p.externalId, title: p.title, image: p.images[0], costUsd: Math.round(costUsd * 100) / 100, listUsd: p.listPrice ? convert(p.listPrice, p.currency, "USD", rates) : undefined,
            shippingUsd: ship, rating: p.rating, reviews: p.ratingCount, commission: p.commissionRate, mode: s.mode, estSaleUsd: sale.salePriceUsd, estMarginPct: Math.round((sale.estProfitUsd / sale.salePriceUsd) * 100), seller: p.sellerName });
        }
      } catch (e) {
        await db.syncLog.create({ data: { supplierId: s.id, type: "ai", status: "error", message: `research "${kw}": ${(e as Error).message}`, finishedAt: new Date() } });
      }
    }
  }
  if (!candidates.length) throw new Error("لم يتم العثور على منتجات من الموردين المتصلين");
  const existing = new Set((await db.offer.findMany({ select: { supplierId: true, externalId: true } })).map((o) => `${o.supplierId}:${o.externalId}`));
  const fresh = candidates.filter((c) => !existing.has(`${c.supplierId}:${c.externalId}`)).slice(0, 80);

  let ranked: { picks: { index: number; score: number; reason: string; countries: string[]; suggestedPriceUsd?: number }[]; trends?: string; lowRatedSuppliers?: string[] } = { picks: [] };
  if (aiEnabled()) {
    ranked = await chatJson(
      `You are an e-commerce product research analyst for a store targeting ${cfg["ai.targetCountries"].join(", ")}.
You are given REAL candidate products fetched from connected supplier APIs (costs in USD, estimated margin after fees).
Pick up to 15 best opportunities considering demand signals (reviews, rating), margin >= ${cfg["ai.minMarginPercent"]}% for dropship or commission for affiliate, shipping cost, suitability for Gulf culture/climate (no alcohol, pork, inappropriate items), and seller rating.
Return JSON: {"picks":[{"index":n,"score":0-100,"reason":"Arabic, 1-2 sentences","countries":["BH",...],"suggestedPriceUsd":number}],"trends":"Arabic paragraph summarising observed trends","lowRatedSuppliers":["seller names with rating < 4"]}.
Base everything ONLY on the data provided; do not invent sales numbers.`,
      JSON.stringify(fresh.map((c, i) => ({ index: i, title: c.title, supplier: c.supplier, seller: c.seller, costUsd: c.costUsd, shippingUsd: c.shippingUsd, estSaleUsd: c.estSaleUsd, estMarginPct: c.estMarginPct, rating: c.rating, reviews: c.reviews, commission: c.commission, mode: c.mode }))),
    );
  } else {
    // Deterministic fallback when no AI key: rank by margin × social proof
    ranked.picks = fresh.map((c, i) => ({ index: i, score: Math.round(Math.min(100, c.estMarginPct + Math.log10((c.reviews || 0) + 1) * 15 + (c.rating || 0) * 4)), reason: `هامش متوقع ${c.estMarginPct}% وتقييم ${c.rating ?? "غير متوفر"} (${c.reviews ?? 0} مراجعة)`, countries: cfg["ai.targetCountries"] }))
      .filter((p) => fresh[p.index].estMarginPct >= Number(cfg["ai.minMarginPercent"]) || fresh[p.index].mode === "AFFILIATE").sort((a, b) => b.score - a.score).slice(0, 15);
  }

  const created = [];
  for (const pick of ranked.picks || []) {
    const c = fresh[pick.index];
    if (!c) continue;
    const s = await db.aiSuggestion.create({ data: { kind: "product", title: c.title, reasoning: pick.reason, payload: { ...c, score: pick.score, countries: pick.countries, suggestedPriceUsd: pick.suggestedPriceUsd } as Prisma.InputJsonValue } });
    created.push(s);
    if (cfg["ai.autoPublish"]) await applySuggestion(s.id, null);
  }
  for (const name of ranked.lowRatedSuppliers || []) {
    await db.aiSuggestion.create({ data: { kind: "supplier_warning", title: `بائع منخفض التقييم: ${name}`, payload: { seller: name }, reasoning: "تقييم البائع أقل من 4 — يُنصح بتجنب منتجاته أو مراقبتها" } });
  }
  if (ranked.trends) await db.aiReport.create({ data: { type: "research", content: ranked.trends, data: { keywords, candidates: candidates.length } } });
  return { candidates: candidates.length, suggestions: created.length };
}

/** Approve & apply a suggestion (product import, price change, category...). */
export async function applySuggestion(id: string, userId: string | null) {
  const s = await db.aiSuggestion.findUniqueOrThrow({ where: { id } });
  const p = s.payload as Record<string, unknown>;
  const importFromSupplier = async () => {
    const supplier = await db.supplier.findUniqueOrThrow({ where: { id: String(p.supplierId) } });
    const full = await getAdapter(supplier.adapter).getProduct?.(contextFor(supplier), String(p.externalId));
    if (!full) throw new Error("تعذر جلب المنتج من المورد");
    const res = await importProduct(supplier, full, { publish: true, byUserId: userId, source: "ai" });
    if (aiEnabled()) await rewriteProduct(res.productId).catch(() => null);
  };
  const { applyAgentSuggestion } = await import("./ai-agents");
  if (await applyAgentSuggestion(s.kind, p, userId, importFromSupplier)) { /* handled by agents */ }
  else if (s.kind === "product") {
    const supplier = await db.supplier.findUniqueOrThrow({ where: { id: String(p.supplierId) } });
    const adapter = getAdapter(supplier.adapter);
    const full = await adapter.getProduct?.(contextFor(supplier), String(p.externalId));
    if (!full) throw new Error("تعذر جلب المنتج من المورد");
    const res = await importProduct(supplier, full, { publish: true, byUserId: userId, source: "ai" });
    if (aiEnabled()) await rewriteProduct(res.productId).catch(() => null);
  } else if (s.kind === "price") {
    await db.offer.update({ where: { id: String(p.offerId) }, data: { manualSalePrice: Number(p.suggestedPriceUsd) } });
  } else if (s.kind === "category") {
    await db.product.update({ where: { id: String(p.productId) }, data: { categoryId: String(p.categoryId) } });
  } else if (s.kind === "campaign") {
    // Campaigns are never launched automatically — approval only moves them to "approved".
    await db.campaign.update({ where: { id: String(p.campaignId) }, data: { status: "approved", approvedById: userId, approvedAt: new Date() } });
  }
  return db.aiSuggestion.update({ where: { id }, data: { status: "applied", decidedById: userId, decidedAt: new Date() } });
}

// ── Pricing suggestions: margin below target or more expensive than competing offers ──
export async function suggestPrices() {
  const { pricingContext, priceOffer } = await import("./catalog");
  const pc = await pricingContext();
  const cfg = await getSettings(["ai.minMarginPercent"]);
  const products = await db.product.findMany({ where: { status: "PUBLISHED", offers: { some: { type: "DROPSHIP" } } }, include: { offers: { where: { isActive: true }, include: { supplier: { select: { name: true, isDemo: true } } } } }, take: 500 });
  let n = 0;
  for (const p of products) {
    const priced = p.offers.map((o) => ({ o, x: priceOffer(o, p.categoryId, "USD", pc) }));
    for (const { o, x } of priced.filter((y) => y.o.type === "DROPSHIP")) {
      const margin = ((x._saleUsd - x._costUsd - x._shipUsd) / x._saleUsd) * 100;
      const competitors = priced.filter((y) => y.o.id !== o.id && y.o.type === "AFFILIATE").map((y) => y.x.total);
      const cheapest = competitors.length ? Math.min(...competitors) : null;
      let suggested: number | null = null, why = "";
      if (margin < Number(cfg["ai.minMarginPercent"])) { suggested = (x._costUsd + x._shipUsd) / (1 - Number(cfg["ai.minMarginPercent"]) / 100); why = `الهامش الحالي ${margin.toFixed(1)}% أقل من المستهدف`; }
      else if (cheapest && x.total > cheapest * 1.1 && cheapest > (x._costUsd + x._shipUsd) * 1.1) { suggested = cheapest * 0.98; why = `سعرك أعلى من أرخص عرض منافس (${cheapest.toFixed(2)}$) بأكثر من 10%`; }
      if (suggested) {
        await db.aiSuggestion.create({ data: { kind: "price", title: `اقتراح سعر: ${p.titleAr || p.titleEn}`, reasoning: why, payload: { offerId: o.id, productId: p.id, currentUsd: x._saleUsd, suggestedPriceUsd: Math.round(suggested * 100) / 100 } } });
        n++;
      }
    }
  }
  return n;
}

// ── Campaign suggestions (require admin approval; nothing is launched or paid automatically) ──
export async function suggestCampaigns(channel = "meta") {
  const top = await db.product.findMany({ where: { status: "PUBLISHED", isDemo: false }, orderBy: [{ salesCount: "desc" }, { viewCount: "desc" }], take: 8, select: { id: true, titleEn: true, titleAr: true } });
  if (!top.length) throw new Error("لا توجد منتجات منشورة كافية لاقتراح حملة");
  const cfg = await getSettings(["ai.targetCountries"]);
  const r = await chatJson<{ campaigns: { name: string; objective: string; audience: Record<string, unknown>; budgetDailyUsd: number; headlineAr: string; textAr: string; headlineEn: string; textEn: string; productIds: string[]; reasoning: string }[] }>(
    `You are a performance marketer for GCC e-commerce. Propose 2-3 ${channel} campaigns. Keep daily budgets conservative (5-30 USD) for a new store. Audience: countries (${cfg["ai.targetCountries"].join(",")}), age range, interests. Ad copy must be truthful, compliant with platform ad policies and GCC culture. JSON: {"campaigns":[{name,objective,audience,budgetDailyUsd,headlineAr,textAr,headlineEn,textEn,productIds,reasoning}]}`,
    JSON.stringify(top),
  );
  const out = [];
  for (const c of r.campaigns || []) {
    const camp = await db.campaign.create({ data: { name: c.name, channel, status: "awaiting_approval", objective: c.objective, audience: c.audience as Prisma.InputJsonValue, budgetDaily: c.budgetDailyUsd, creative: { headlineAr: c.headlineAr, textAr: c.textAr, headlineEn: c.headlineEn, textEn: c.textEn }, productIds: c.productIds?.filter((id) => top.some((t) => t.id === id)) ?? [], aiGenerated: true } });
    await db.aiSuggestion.create({ data: { kind: "campaign", title: c.name, reasoning: c.reasoning, payload: { campaignId: camp.id, budgetDailyUsd: c.budgetDailyUsd, channel } } });
    out.push(camp);
  }
  return out;
}

// ── Category suggestions for uncategorized products ──
export async function suggestCategories() {
  const cats = await db.category.findMany({ select: { id: true, nameEn: true } });
  const prods = await db.product.findMany({ where: { categoryId: null }, select: { id: true, titleEn: true }, take: 60 });
  if (!prods.length || !cats.length) return 0;
  const r = await chatJson<{ items: { productId: string; categoryId: string }[] }>("Assign each product to the best category id. JSON: {\"items\":[{productId,categoryId}]}", JSON.stringify({ categories: cats, products: prods }));
  let n = 0;
  for (const it of r.items || []) {
    if (!cats.some((c) => c.id === it.categoryId) || !prods.some((p) => p.id === it.productId)) continue;
    await db.aiSuggestion.create({ data: { kind: "category", title: `تصنيف: ${prods.find((p) => p.id === it.productId)!.titleEn}`, payload: { productId: it.productId, categoryId: it.categoryId, categoryName: cats.find((c) => c.id === it.categoryId)!.nameEn } } });
    n++;
  }
  return n;
}

// ── Daily profit-opportunity report ──
export async function dailyReport() {
  const { dashboardMetrics } = await import("./analytics");
  const m = await dashboardMetrics(1);
  const m7 = await dashboardMetrics(7);
  const pending = await db.aiSuggestion.count({ where: { status: "pending" } });
  const notes = await db.notification.findMany({ where: { createdAt: { gte: new Date(Date.now() - 864e5) } }, select: { type: true, title: true }, take: 50 });
  const data = { today: m, last7: m7, pendingSuggestions: pending, alerts: notes };
  const content = aiEnabled()
    ? (await chatJson<{ report: string }>("Write a concise daily business report in Arabic (Markdown, headings and bullets) for the store owner: performance vs last 7 days, top profit opportunities, risks (price changes, broken links, out of stock), and 3 concrete actions. Use only the given numbers. JSON: {\"report\":\"...\"}", JSON.stringify(data))).report
    : `# التقرير اليومي\n\n- المبيعات اليوم: ${m.sales.toFixed(2)}$\n- العمولات: ${m.commissions.toFixed(2)}$\n- صافي الربح: ${m.netProfit.toFixed(2)}$\n- الطلبات: ${m.orders}\n- نقرات العمولة: ${m.affiliateClicks}\n- اقتراحات بانتظار المراجعة: ${pending}\n- تنبيهات آخر 24 ساعة: ${notes.length}`;
  return db.aiReport.create({ data: { type: "daily", content, data: data as unknown as Prisma.InputJsonValue } });
}

// ── Customer support assistant ──
export async function supportReply(messages: { role: "user" | "assistant"; content: string }[], locale: string) {
  const [legal, store] = await Promise.all([
    db.legalPage.findMany({ where: { locale, slug: { in: ["shipping", "returns"] } }, select: { title: true, content: true } }),
    getSettings(["store.name", "store.legalEntity", "returns.windowDays"]),
  ]);
  const last = messages[messages.length - 1]?.content || "";
  let orderInfo = "";
  const num = last.match(/RW-\d{6}-[A-Z0-9]{6}/i)?.[0];
  const email = last.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0];
  if (num && email) {
    const o = await db.order.findFirst({ where: { number: num.toUpperCase(), email: email.toLowerCase() }, include: { events: { where: { isPublic: true }, orderBy: { createdAt: "desc" }, take: 3 }, supplierOrders: { select: { trackingNumber: true, carrier: true, status: true } } } });
    orderInfo = o ? `ORDER ${o.number}: status=${o.status}; tracking=${o.supplierOrders.map((s) => `${s.carrier || ""} ${s.trackingNumber || "n/a"}`).join(", ")}; latest=${o.events.map((e) => e.status).join(" > ")}` : "ORDER NOT FOUND for that number+email";
  }
  const r = await ai().chat.completions.create({
    model: model(),
    messages: [
      { role: "system", content: `You are the friendly customer service assistant of "${store["store.name"][locale === "ar" ? "ar" : "en"]}". Reply in the customer's language (${locale}). Be concise.
Facts you may use: return window ${store["returns.windowDays"]} days. Contact: ${store["store.legalEntity"].email || "-"} / WhatsApp ${store["store.legalEntity"].whatsapp || "-"}.
Policies:\n${legal.map((l) => `## ${l.title}\n${stripHtml(l.content).slice(0, 1500)}`).join("\n")}
For order status the customer must give order number (RW-XXXXXX-XXXXXX) and the email used. ${orderInfo ? `Lookup result: ${orderInfo}` : ""}
Affiliate products are sold by the external store — direct those customers to the original store for order issues.
Never invent order details, prices or policies. If unsure or the customer is upset, offer to escalate to a human agent.` },
      ...messages.slice(-12),
    ],
  });
  return r.choices[0]?.message?.content || "";
}

// ── Auto-translation between the Arabic and English content fields ──
export const BILINGUAL_PAIRS = [["titleEn", "titleAr"], ["descriptionEn", "descriptionAr"], ["seoTitleEn", "seoTitleAr"], ["seoDescEn", "seoDescAr"]] as const;
type BiField = (typeof BILINGUAL_PAIRS)[number][number];
type BiValues = Partial<Record<BiField, string | null>>;

/** Faithful translation (not a rewrite) of a set of fields. HTML tags, image tags and URLs are kept as-is. */
export async function translateFields(src: Record<string, string>, to: "ar" | "en"): Promise<Record<string, string>> {
  if (!Object.keys(src).length) return {};
  const { currentProvider, translateWithProvider } = await import("./translate");
  const provider = await currentProvider();
  if (!provider) throw new UserFacingErrorLite("لا توجد خدمة ترجمة مفعّلة. أضف GOOGLE_TRANSLATE_API_KEY أو AZURE_TRANSLATOR_KEY في Railway.");
  if (provider !== "openai") return translateWithProvider(provider, src, to);
  const lang = to === "ar" ? "natural Modern Standard Arabic" : "clear, natural English";
  const out = await chatJson<Record<string, string>>(
    `You translate e-commerce product content into ${lang} for a GCC store.
Translate faithfully: do not add, remove or invent facts, specs or claims. Keep every HTML tag, attribute, <img> tag and URL exactly as given; translate only human-readable text.
Keep brand names, model numbers and units as they are. Return a JSON object with exactly the same keys as the input, each value translated.`,
    JSON.stringify(src),
  );
  return Object.fromEntries(Object.keys(src).filter((k) => typeof out[k] === "string" && out[k].trim()).map((k) => [k, out[k]]));
}

/** Decide which fields to translate in which direction (pure; see syncTranslations). */
export function planTranslations(cur: BiValues, changed: Set<string>) {
  const has = (f: BiField) => !!stripHtml(cur[f] || "").trim();
  const toAr: Record<string, string> = {}, toEn: Record<string, string> = {};
  for (const [en, ar] of BILINGUAL_PAIRS) {
    const enCh = changed.has(en), arCh = changed.has(ar);
    if (has(en) && ((enCh && !arCh) || !has(ar))) toAr[ar] = cur[en]!;
    else if (has(ar) && ((arCh && !enCh) || !has(en))) toEn[en] = cur[ar]!;
  }
  return { toAr, toEn };
}

/**
 * Fill/sync the other language of each content pair.
 * - A side that changed in this save (and whose partner did not) is translated into its partner, overwriting it.
 * - A side that is empty while its partner has text is filled.
 * Returns the fields that were written.
 */
export async function syncTranslations(productId: string, changed: Set<string> = new Set()) {
  const p = await db.product.findUniqueOrThrow({ where: { id: productId } });
  const cur: BiValues = { titleEn: p.titleEn, titleAr: p.titleAr, descriptionEn: normalizeSupplierDescription(p.descriptionEn), descriptionAr: normalizeSupplierDescription(p.descriptionAr), seoTitleEn: p.seoTitleEn, seoTitleAr: p.seoTitleAr, seoDescEn: p.seoDescEn, seoDescAr: p.seoDescAr };
  const { toAr, toEn } = planTranslations(cur, changed);
  const [a, e] = await Promise.all([translateFields(toAr, "ar"), translateFields(toEn, "en")]);
  const data: BiValues = { ...a, ...e };
  // Store the cleaned-up supplier description too, so the admin editor shows readable HTML instead of raw JSON.
  if (p.descriptionEn && cur.descriptionEn !== p.descriptionEn && !data.descriptionEn) data.descriptionEn = cur.descriptionEn;
  if (Object.keys(data).length) await db.product.update({ where: { id: productId }, data: data as Prisma.ProductUpdateInput });
  return data;
}
