/**
 * Smart store agents. Every signal comes from real data only:
 *  - official supplier APIs (best-seller feeds with sales volume),
 *  - the store's own activity (searches, carts, wishlists, price alerts, views, clicks, sales).
 * Nothing is estimated or invented; when a signal is missing it is shown as missing.
 * Agents only create suggestions — the admin approves each one. Paid campaigns stay "awaiting_approval".
 */
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { getSettings } from "./settings";
import { contextFor } from "./suppliers";
import { getAdapter } from "@/adapters/registry";
import { computeSalePrice } from "./pricing";
import { getRates } from "./currency";
import { convert } from "./money";
import { aiEnabled, chatJson } from "./ai";
import type { NormalizedProduct } from "@/adapters/types";

const DAY = 864e5;

// ───────────── pure helpers (unit-tested) ─────────────
export { normalizeTerm } from "./text";

/** Sales gained per day between two snapshots, or null when not measurable. */
export function growthPerDay(prev: { volume: number | null; at: Date } | undefined, cur: { volume: number | null | undefined; at: Date }) {
  if (!prev || prev.volume == null || cur.volume == null) return null;
  const days = (cur.at.getTime() - prev.at.getTime()) / DAY;
  if (days < 0.25) return null;
  return Math.max(0, Math.round(((cur.volume - prev.volume) / days) * 10) / 10);
}

export function demandScore(x: { volume?: number | null; growth?: number | null; rating?: number | null; marginPct?: number | null }) {
  const v = Math.log10((x.volume || 0) + 1) * 14; // 10k sold ≈ 56
  const g = x.growth ? Math.min(30, Math.log10(x.growth + 1) * 15) : 0;
  const r = x.rating ? Math.max(0, (x.rating - 4) * 10) : 0;
  const m = x.marginPct != null ? Math.max(-10, Math.min(10, (x.marginPct - 20) / 2)) : 0;
  return Math.round(Math.max(0, Math.min(100, v + g + r + m)));
}

export function newArrivalScore(s: { views: number; wishlists: number; carts: number; clicks: number; sales: number; searchHits: number; volume?: number | null }) {
  return Math.round(s.views + s.wishlists * 5 + s.carts * 8 + s.clicks * 3 + s.sales * 15 + s.searchHits * 4 + Math.log10((s.volume || 0) + 1) * 6);
}

const BLOCKED = /\b(wine|beer|alcohol|vodka|whisk(e)?y|pork|bacon|ham\b|sex|erotic|adult toy|lingerie|bikini|gambling|casino|cigarette|vape|e-?cig|hookah|weapon|knife set for combat)\b/i;
export function gulfSuitable(title: string) { return !BLOCKED.test(title); }

async function demoFilter() {
  const s = await getSettings(["store.demoMode"]);
  return s["store.demoMode"] ? {} : { isDemo: false };
}

async function alreadyPending(kind: string, key: string) {
  return !!(await db.aiSuggestion.findFirst({ where: { kind, status: "pending", payload: { path: ["key"], equals: key } }, select: { id: true } }));
}

async function writeReport(type: string, content: string, data: unknown) {
  return db.aiReport.create({ data: { type, content, data: data as Prisma.InputJsonValue } });
}

type Copy = { i: number; title?: string; reason?: string; headlineAr?: string; textAr?: string };
/** Optional: let the model phrase the reasons in Arabic. Falls back to the template text. */
async function phrase(task: string, rows: Record<string, unknown>[]): Promise<{ items: Copy[]; summary?: string }> {
  if (!aiEnabled() || !rows.length) return { items: [] };
  try {
    return await chatJson<{ items: Copy[]; summary?: string }>(
      `You are a growth analyst for a GCC e-commerce store (Bahrain first). ${task}
Use ONLY the numbers given; never invent sales, prices or trends. Arabic output, short and practical.
JSON: {"items":[{"i":n,"title":"short Arabic title","reason":"1-2 Arabic sentences","headlineAr":"ad headline","textAr":"1 sentence ad/notification text"}],"summary":"Arabic markdown summary with 3 concrete actions"}`,
      JSON.stringify(rows),
    );
  } catch { return { items: [] }; }
}

// ───────────── 1) Global demand radar ─────────────
/** Fetch best-seller lists (every configured feed + keywords) from connected suppliers, save demand snapshots, and score each product. */
export async function scanSuppliers(opts: { keywords?: string[] } = {}) {
  const cfg = await getSettings(["ai.minMarginPercent", "pricing.paymentFeePercent", "pricing.paymentFeeFixedUsd", "pricing.minProfitUsd", "pricing.defaultMarginValue", "pricing.defaultShippingUsd", "ai.radarKeywords"]);
  const suppliers = (await db.supplier.findMany({ where: { isActive: true, status: "CONNECTED", ...(await demoFilter()) } }))
    .filter((s) => getAdapter(s.adapter).bestSellers);
  if (!suppliers.length) throw new Error("لا يوجد مورد متصل يدعم قوائم الأكثر مبيعاً (مثل AliExpress أو CJ). اربط مورداً أولاً.");
  const rates = await getRates();
  // Keywords: admin list + what customers searched for recently (real demand).
  const recent = await db.searchQuery.groupBy({ by: ["term"], where: { createdAt: { gte: new Date(Date.now() - 14 * DAY) } }, _count: { _all: true }, orderBy: { _count: { term: "desc" } }, take: 4 });
  const keywords = [...new Set([...(opts.keywords || []), ...(cfg["ai.radarKeywords"] as string[]), ...recent.map((r) => r.term)].map((k) => k.trim()).filter(Boolean))].slice(0, 6);

  type Hit = { supplierId: string; supplier: string; isDemo: boolean; p: NormalizedProduct; keyword?: string };
  const hits = new Map<string, Hit>();
  const errors: string[] = [];
  for (const s of suppliers) {
    const a = getAdapter(s.adapter); const ctx = contextFor(s);
    const queries: (string | undefined)[] = [undefined, ...(a.capabilities.includes("searchKeyword") ? keywords : [])];
    for (const kw of queries) {
      try {
        const feeds = kw ? [undefined] : String((s.config as Record<string, string> | null)?.discoverFeeds || "").split(",").map((f) => f.trim()).filter(Boolean);
        for (const feed of feeds.length ? feeds : [undefined]) {
          const r = await a.bestSellers!(ctx, { keyword: kw, pageSize: 50, feed });
          for (const p of r.items) { const k = `${s.id}:${p.externalId}`; if (!hits.has(k)) hits.set(k, { supplierId: s.id, supplier: s.name, isDemo: s.isDemo, p, keyword: kw ?? feed }); }
        }
      } catch (e) {
        errors.push(`${s.name}${kw ? ` (${kw})` : ""}: ${(e as Error).message}`);
        await db.syncLog.create({ data: { supplierId: s.id, type: "ai", status: "error", message: `radar${kw ? ` "${kw}"` : ""}: ${(e as Error).message}`.slice(0, 1000), finishedAt: new Date() } });
      }
    }
  }
  if (!hits.size) throw new Error(errors.length ? `تعذر جلب قوائم الأكثر مبيعاً: ${errors[0]}` : "لم تُرجع واجهات الموردين أي منتجات");

  const now = new Date();
  const list = [...hits.values()];
  const prevRows = await db.demandSnapshot.findMany({
    where: { OR: list.map((h) => ({ supplierId: h.supplierId, externalId: h.p.externalId })), capturedAt: { lt: new Date(now.getTime() - 6 * 36e5) } },
    orderBy: { capturedAt: "desc" }, select: { supplierId: true, externalId: true, volume: true, capturedAt: true },
  });
  const prev = new Map<string, { volume: number | null; at: Date }>();
  for (const r of prevRows) { const k = `${r.supplierId}:${r.externalId}`; if (!prev.has(k)) prev.set(k, { volume: r.volume, at: r.capturedAt }); }
  await db.demandSnapshot.createMany({ data: list.map((h) => ({ supplierId: h.supplierId, externalId: h.p.externalId, title: h.p.title.slice(0, 300), image: h.p.images[0], priceUsd: Math.round(convert(h.p.price, h.p.currency, "USD", rates) * 100) / 100, volume: h.p.salesVolume ?? null, rating: h.p.rating ?? null, reviews: h.p.ratingCount ?? null, category: h.p.category?.slice(0, 200), keyword: h.keyword })) });

  const offers = await db.offer.findMany({ where: { OR: list.map((h) => ({ supplierId: h.supplierId, externalId: h.p.externalId })) }, select: { supplierId: true, externalId: true, productId: true } });
  const inStore = new Map(offers.map((o) => [`${o.supplierId}:${o.externalId}`, o.productId]));

  const scored = list.filter((h) => gulfSuitable(h.p.title)).map((h) => {
    const key = `${h.supplierId}:${h.p.externalId}`;
    const costUsd = convert(h.p.price, h.p.currency, "USD", rates);
    const ship = h.p.shippingCost != null ? convert(h.p.shippingCost, h.p.currency, "USD", rates) : Number(cfg["pricing.defaultShippingUsd"]);
    const sale = computeSalePrice({ costUsd, shippingUsd: ship, rule: { marginType: "percent", marginValue: Number(cfg["pricing.defaultMarginValue"]) }, minProfitUsd: Number(cfg["pricing.minProfitUsd"]), paymentFeePercent: Number(cfg["pricing.paymentFeePercent"]), paymentFeeFixedUsd: Number(cfg["pricing.paymentFeeFixedUsd"]), includeShippingInPrice: false });
    const marginPct = Math.round((sale.estProfitUsd / sale.salePriceUsd) * 100);
    const growth = growthPerDay(prev.get(key), { volume: h.p.salesVolume, at: now });
    return { key, h, costUsd: Math.round(costUsd * 100) / 100, estSaleUsd: sale.salePriceUsd, marginPct, growth, score: demandScore({ volume: h.p.salesVolume, growth, rating: h.p.rating, marginPct }), productId: inStore.get(key) };
  }).sort((a, b) => b.score - a.score);

  return { list, scored, errors, minMargin: Number(cfg["ai.minMarginPercent"]) };
}

export async function demandRadar(opts: { keywords?: string[] } = {}) {
  const { list, scored, errors } = await scanSuppliers(opts);
  const top = scored.slice(0, 15);
  const copy = await phrase("For each high-demand product from official supplier best-seller feeds, explain in Arabic why it is an opportunity for Gulf customers (or why to feature it if already in store). Skip nothing.",
    top.map((x, i) => ({ i, title: x.h.p.title, supplier: x.h.supplier, soldReportedBySupplier: x.h.p.salesVolume ?? null, soldPerDaySinceLastScan: x.growth, rating: x.h.p.rating ?? null, costUsd: x.costUsd, suggestedSaleUsd: x.estSaleUsd, marginPct: x.marginPct, alreadyInStore: !!x.productId })));
  let created = 0;
  for (const [i, x] of top.entries()) {
    if (await alreadyPending("demand", x.key)) continue;
    const c = copy.items.find((y) => y.i === i);
    const vol = x.h.p.salesVolume;
    const reason = c?.reason || [vol != null ? `باع ${vol.toLocaleString("en")} قطعة حسب ${x.h.supplier}` : `ضمن قائمة الأكثر مبيعاً في ${x.h.supplier}`, x.growth ? `(+${x.growth} يومياً منذ آخر فحص)` : "", `هامش متوقع ${x.marginPct}%`, x.productId ? "— موجود في متجرك، يُنصح بإبرازه" : "— غير موجود في متجرك بعد"].filter(Boolean).join(" ");
    await db.aiSuggestion.create({ data: { kind: "demand", title: c?.title || x.h.p.title.slice(0, 160), reasoning: reason, payload: {
      key: x.key, supplierId: x.h.supplierId, supplier: x.h.supplier, externalId: x.h.p.externalId, image: x.h.p.images[0], sourceUrl: x.h.p.sourceUrl, isDemo: x.h.isDemo,
      volume: vol ?? null, growthPerDay: x.growth, rating: x.h.p.rating ?? null, costUsd: x.costUsd, estSaleUsd: x.estSaleUsd, estMarginPct: x.marginPct, score: x.score, inStoreProductId: x.productId ?? null,
    } } });
    created++;
  }
  const summary = copy.summary || `# رادار الطلب العالمي\n\n- منتجات تم فحصها: ${list.length}\n- اقتراحات جديدة: ${created}\n- أعلى منتج: ${top[0]?.h.p.title ?? "—"}${errors.length ? `\n- أخطاء: ${errors.length}` : ""}`;
  await writeReport("radar", summary, { scanned: list.length, created, errors });
  return { scanned: list.length, created, errors };
}

// ───────────── 2) Opportunity hunter (store signals) ─────────────
export async function opportunityHunter() {
  const since = new Date(Date.now() - 14 * DAY);
  const demo = await demoFilter();
  const rows: { kind: string; key: string; title: string; reason: string; payload: Record<string, unknown> }[] = [];

  // a) Searches with zero results — customers want something we don't sell.
  const unmet = await db.searchQuery.groupBy({ by: ["term"], where: { createdAt: { gte: since }, results: 0 }, _count: { _all: true }, orderBy: { _count: { term: "desc" } }, take: 10 });
  for (const u of unmet.filter((x) => x._count._all >= 2)) rows.push({ kind: "unmet_search", key: `q:${u.term}`, title: `عملاء يبحثون عن «${u.term}» ولا يجدونه`, reason: `${u._count._all} عملية بحث خلال 14 يوماً بدون نتائج. الاعتماد يشغّل بحثاً عن هذا المنتج لدى الموردين المتصلين.`, payload: { term: u.term, searches: u._count._all } });

  // b) Abandoned carts (older than 24h) grouped by product.
  const stale = await db.cartItem.findMany({ where: { cart: { updatedAt: { lt: new Date(Date.now() - DAY), gte: since } } }, select: { cartId: true, offerId: true } });
  const offerIds = [...new Set(stale.map((s) => s.offerId))];
  const offerProd = offerIds.length ? await db.offer.findMany({ where: { id: { in: offerIds }, product: { status: "PUBLISHED", ...demo } }, select: { id: true, productId: true, product: { select: { titleAr: true, titleEn: true } } } }) : [];
  const byProd = new Map<string, { title: string; carts: Set<string> }>();
  for (const s of stale) { const o = offerProd.find((x) => x.id === s.offerId); if (!o) continue; const e = byProd.get(o.productId) ?? { title: o.product.titleAr || o.product.titleEn, carts: new Set() }; e.carts.add(s.cartId); byProd.set(o.productId, e); }
  const abandoned = [...byProd.entries()].sort((a, b) => b[1].carts.size - a[1].carts.size).slice(0, 8);
  if (abandoned.length) {
    const carts = new Set(abandoned.flatMap(([, v]) => [...v.carts])).size;
    rows.push({ kind: "cart_recovery", key: `cart:${new Date().toISOString().slice(0, 10)}`, title: `استرجاع ${carts} سلة متروكة`, reason: `منتجات أُضيفت للسلة ولم تُشترَ: ${abandoned.slice(0, 3).map(([, v]) => v.title).join("، ")}. الاعتماد ينشئ كوبون خصم محدود المدة ومسودة حملة تذكير (بانتظار موافقتك قبل الإرسال).`, payload: { productIds: abandoned.map(([id]) => id), carts } });
  }

  // c) Supplier price dropped on products customers are watching (wishlist / price alert).
  const watched = await db.product.findMany({
    where: { status: "PUBLISHED", ...demo, OR: [{ wishlistedBy: { some: {} } }, { priceAlerts: { some: { isActive: true } } }] },
    select: { id: true, titleAr: true, titleEn: true, _count: { select: { wishlistedBy: true, priceAlerts: true } }, offers: { where: { isActive: true }, select: { id: true, supplierPrice: true, priceHistory: { where: { createdAt: { gte: since } }, orderBy: { createdAt: "asc" }, take: 1, select: { price: true } } } } },
    take: 200,
  });
  for (const p of watched) {
    const drops = p.offers.map((o) => { const old = o.priceHistory[0] ? Number(o.priceHistory[0].price) : null; return old ? (old - Number(o.supplierPrice)) / old : 0; });
    const best = Math.max(0, ...drops);
    if (best >= 0.05) rows.push({ kind: "price_drop", key: `drop:${p.id}`, title: `انخفض سعر «${p.titleAr || p.titleEn}» ${Math.round(best * 100)}%`, reason: `${p._count.wishlistedBy} في المفضلة و${p._count.priceAlerts} تنبيه سعر. فرصة لإبرازه وإرسال إشعار للمهتمين (تنبيهات السعر تُرسل تلقائياً لمن طلبها).`, payload: { productId: p.id, dropPct: Math.round(best * 100), wishlists: p._count.wishlistedBy, alerts: p._count.priceAlerts } });
  }

  // d) Products viewed a lot but never bought — copy or price problem.
  const lookers = await db.product.findMany({ where: { status: "PUBLISHED", ...demo, viewCount: { gte: 25 }, salesCount: 0 }, orderBy: { viewCount: "desc" }, take: 8, select: { id: true, titleAr: true, titleEn: true, viewCount: true, _count: { select: { clicks: true } } } });
  for (const p of lookers) rows.push({ kind: "conversion", key: `conv:${p.id}`, title: `«${p.titleAr || p.titleEn}» يُشاهَد ولا يُباع`, reason: `${p.viewCount} مشاهدة بدون أي عملية بيع${p._count.clicks ? ` (${p._count.clicks} نقرة للمتجر الأصلي)` : ""}. الاعتماد يعيد كتابة الوصف بالذكاء الاصطناعي ويراجع السعر.`, payload: { productId: p.id, views: p.viewCount, clicks: p._count.clicks } });

  const fresh = [] as typeof rows;
  for (const r of rows) if (!(await alreadyPending(r.kind, r.key))) fresh.push(r);
  const copy = await phrase("For each customer-acquisition opportunity found in the store's own data, write a sharper Arabic title, a reason, and a short ad/notification headline+text the store could use.", fresh.map((r, i) => ({ i, type: r.kind, ...r.payload, draftTitle: r.title })));
  for (const [i, r] of fresh.entries()) {
    const c = copy.items.find((y) => y.i === i);
    await db.aiSuggestion.create({ data: { kind: r.kind, title: c?.title || r.title, reasoning: c?.reason ? `${c.reason}\n${r.reason}` : r.reason, payload: { ...r.payload, key: r.key, headlineAr: c?.headlineAr, textAr: c?.textAr } as Prisma.InputJsonValue } });
  }
  const summary = copy.summary || `# صائد الفرص\n\n- بحث بلا نتائج: ${unmet.length}\n- منتجات في سلات متروكة: ${abandoned.length}\n- منتجات مراقَبة انخفض سعرها: ${fresh.filter((r) => r.kind === "price_drop").length}\n- منتجات تُشاهد ولا تُباع: ${lookers.length}`;
  await writeReport("opportunities", summary, { found: rows.length, created: fresh.length });
  return { found: rows.length, created: fresh.length };
}

// ───────────── 3) New arrivals watch ─────────────
export async function newArrivalsWatch(days = 14) {
  const since = new Date(Date.now() - days * DAY);
  const demo = await demoFilter();
  const prods = await db.product.findMany({
    where: { status: "PUBLISHED", createdAt: { gte: since }, ...demo },
    select: { id: true, titleAr: true, titleEn: true, images: true, createdAt: true, viewCount: true, salesCount: true, isFeatured: true, keywords: true,
      _count: { select: { wishlistedBy: true, clicks: true, priceAlerts: true } }, offers: { select: { id: true, supplierId: true, externalId: true } } },
  });
  if (!prods.length) { await writeReport("new_arrivals", `# متابعة المنتجات الجديدة\n\nلا توجد منتجات منشورة خلال آخر ${days} يوماً.`, { products: 0 }); return { products: 0, created: 0 }; }
  const offerIds = prods.flatMap((p) => p.offers.map((o) => o.id));
  const cartCounts = await db.cartItem.groupBy({ by: ["offerId"], where: { offerId: { in: offerIds } }, _count: { _all: true } });
  const terms = await db.searchQuery.groupBy({ by: ["term"], where: { createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { term: "desc" } }, take: 300 });
  const snaps = await db.demandSnapshot.findMany({ where: { OR: prods.flatMap((p) => p.offers.map((o) => ({ supplierId: o.supplierId, externalId: o.externalId }))) }, orderBy: { capturedAt: "desc" }, select: { supplierId: true, externalId: true, volume: true } });

  const stats = prods.map((p) => {
    const ids = new Set(p.offers.map((o) => o.id));
    const carts = cartCounts.filter((c) => ids.has(c.offerId)).reduce((a, c) => a + c._count._all, 0);
    const words = `${p.titleEn} ${p.titleAr || ""} ${p.keywords.join(" ")}`.toLowerCase();
    const searchHits = terms.filter((t) => t.term.length >= 3 && t.term.split(" ").every((w) => words.includes(w))).reduce((a, t) => a + t._count._all, 0);
    const vol = snaps.find((s) => p.offers.some((o) => o.supplierId === s.supplierId && o.externalId === s.externalId))?.volume ?? null;
    const s = { views: p.viewCount, wishlists: p._count.wishlistedBy + p._count.priceAlerts, carts, clicks: p._count.clicks, sales: p.salesCount, searchHits, volume: vol };
    const ageDays = Math.max(1, Math.round((Date.now() - p.createdAt.getTime()) / DAY));
    return { p, s, ageDays, score: newArrivalScore(s) };
  }).sort((a, b) => b.score - a.score);

  const hot = stats.filter((x) => x.score >= 10 && (x.s.carts || x.s.wishlists || x.s.sales || x.s.searchHits)).slice(0, 8);
  const cold = stats.filter((x) => x.ageDays >= 3 && x.s.views === 0 && !hot.includes(x)).slice(0, 8);
  const sig = (x: (typeof stats)[number]) => [`${x.s.views} مشاهدة`, x.s.wishlists ? `${x.s.wishlists} مهتم (مفضلة/تنبيه)` : "", x.s.carts ? `${x.s.carts} في السلات` : "", x.s.sales ? `${x.s.sales} مبيعات` : "", x.s.searchHits ? `${x.s.searchHits} بحث يطابقه` : "", x.s.volume != null ? `${x.s.volume.toLocaleString("en")} مبيعات لدى المورد` : ""].filter(Boolean).join(" · ");
  const rows = [
    ...hot.map((x) => ({ kind: "new_hot", key: `newhot:${x.p.id}`, x, title: `منتج جديد مطلوب: ${x.p.titleAr || x.p.titleEn}`, reason: `أُضيف قبل ${x.ageDays} يوم وعليه طلب واضح: ${sig(x)}. الاعتماد يبرزه في الصفحة الرئيسية ويجهز مسودة إشعار «وصل حديثاً».` })),
    ...cold.map((x) => ({ kind: "new_cold", key: `newcold:${x.p.id}`, x, title: `منتج جديد لم يره أحد: ${x.p.titleAr || x.p.titleEn}`, reason: `مضى ${x.ageDays} يوم بدون أي مشاهدة. الاعتماد يحسّن العنوان والوصف للبحث (SEO) ويبرزه في الصفحة الرئيسية.` })),
  ];
  const fresh = [] as typeof rows;
  for (const r of rows) if (!(await alreadyPending(r.kind, r.key))) fresh.push(r);
  const copy = await phrase("For each recently added product, using its real early-traction numbers, explain in Arabic whether customers urgently need it and the best next action; write a short 'new arrival' notification.", fresh.map((r, i) => ({ i, type: r.kind, title: r.x.p.titleAr || r.x.p.titleEn, ageDays: r.x.ageDays, ...r.x.s })));
  for (const [i, r] of fresh.entries()) {
    const c = copy.items.find((y) => y.i === i);
    await db.aiSuggestion.create({ data: { kind: r.kind, title: c?.title || r.title, reasoning: c?.reason ? `${c.reason}\n${r.reason}` : r.reason, payload: { key: r.key, productId: r.x.p.id, image: r.x.p.images[0], ageDays: r.x.ageDays, score: r.x.score, ...r.x.s, headlineAr: c?.headlineAr, textAr: c?.textAr } as Prisma.InputJsonValue } });
  }
  const summary = copy.summary || `# متابعة المنتجات الجديدة (آخر ${days} يوماً)\n\n- منتجات جديدة: ${prods.length}\n- عليها طلب واضح: ${hot.length}\n- بلا أي مشاهدة: ${cold.length}\n\n${stats.slice(0, 5).map((x) => `- ${x.p.titleAr || x.p.titleEn}: ${sig(x)}`).join("\n")}`;
  await writeReport("new_arrivals", summary, { products: prods.length, hot: hot.length, cold: cold.length });
  return { products: prods.length, created: fresh.length };
}

// ───────────── approving agent suggestions ─────────────
export const AGENT_KINDS = ["discovered", "demand", "unmet_search", "cart_recovery", "price_drop", "conversion", "new_hot", "new_cold"] as const;

function couponCode() { return `RAWAJ-${Math.random().toString(36).slice(2, 8).toUpperCase()}`; }

/** Applies an agent suggestion. Returns false when the kind is not an agent kind. Never launches paid ads or sends messages. */
export async function applyAgentSuggestion(kind: string, p: Record<string, unknown>, userId: string | null, importFromSupplier: () => Promise<void>) {
  const headline = (fallback: string) => ({ headlineAr: String(p.headlineAr || fallback), textAr: String(p.textAr || "") });
  switch (kind) {
    case "demand":
      if (p.inStoreProductId) await db.product.update({ where: { id: String(p.inStoreProductId) }, data: { isTrending: true, isFeatured: true } });
      else await importFromSupplier();
      return true;
    case "unmet_search": {
      const { enqueue } = await import("./queue");
      if (!(await enqueue("ai.research", { keywords: [String(p.term)], userId }))) { const { researchProducts } = await import("./ai"); await researchProducts({ keywords: [String(p.term)], byUserId: userId ?? undefined }); }
      return true;
    }
    case "cart_recovery": {
      const s = await getSettings(["ai.maxPromoPercent"]);
      const code = couponCode();
      await db.coupon.create({ data: { code, type: "percent", value: Number(s["ai.maxPromoPercent"]), maxUses: 100, startsAt: new Date(), endsAt: new Date(Date.now() + 7 * DAY), isActive: true } });
      await db.campaign.create({ data: { name: `تذكير السلة المتروكة — ${code}`, channel: "email", status: "awaiting_approval", objective: "cart_recovery", productIds: (p.productIds as string[]) || [], aiGenerated: true, creative: { ...headline("نسيت شيئاً في سلتك؟"), coupon: code } } });
      return true;
    }
    case "price_drop":
      await db.product.update({ where: { id: String(p.productId) }, data: { isFeatured: true } });
      await db.campaign.create({ data: { name: `انخفاض سعر — ${String(p.productId).slice(-6)}`, channel: "push", status: "awaiting_approval", objective: "price_drop", productIds: [String(p.productId)], aiGenerated: true, creative: headline("السعر انخفض على منتج تتابعه") } });
      return true;
    case "conversion": {
      const { rewriteProduct, suggestPrices } = await import("./ai");
      await rewriteProduct(String(p.productId));
      await suggestPrices().catch(() => 0);
      return true;
    }
    case "new_hot":
      await db.product.update({ where: { id: String(p.productId) }, data: { isFeatured: true, isTrending: true } });
      await db.campaign.create({ data: { name: `وصل حديثاً — ${String(p.productId).slice(-6)}`, channel: "push", status: "awaiting_approval", objective: "new_arrival", productIds: [String(p.productId)], aiGenerated: true, creative: headline("وصل حديثاً ومطلوب") } });
      return true;
    case "discovered":
      await db.product.update({ where: { id: String(p.productId) }, data: { status: "PUBLISHED" } });
      return true;
    case "new_cold": {
      await db.product.update({ where: { id: String(p.productId) }, data: { isFeatured: true } });
      const { rewriteProduct } = await import("./ai");
      if (aiEnabled()) await rewriteProduct(String(p.productId));
      return true;
    }
  }
  return false;
}

// ───────────── 4) Auto-discovery: import high-demand products as unpublished drafts ─────────────
/**
 * Picks the strongest candidates (best-seller feeds, keywords customers search for in the store,
 * and the admin's radar keywords), imports them with status PENDING_REVIEW (never published),
 * and records a "discovered" suggestion with the reason. Publishing stays a manual decision.
 */
export async function autoDiscover(opts: { limit?: number; keywords?: string[] } = {}) {
  const s = await getSettings(["ai.discoverPerRun", "ai.discoverMinScore"]);
  const limit = Math.max(1, Math.min(50, opts.limit ?? Number(s["ai.discoverPerRun"])));
  const { scored, errors, minMargin } = await scanSuppliers({ keywords: opts.keywords });
  const picks = scored.filter((x) => !x.productId && x.score >= Number(s["ai.discoverMinScore"]) && x.marginPct >= minMargin && x.h.p.inStock !== false).slice(0, limit * 2);
  const { importProduct } = await import("./importer");
  const imported: { productId: string; title: string }[] = [];
  const failed: string[] = [];
  for (const x of picks) {
    if (imported.length >= limit) break;
    try {
      const supplier = await db.supplier.findUniqueOrThrow({ where: { id: x.h.supplierId } });
      const a = getAdapter(supplier.adapter);
      const full = (await a.getProduct?.(contextFor(supplier), x.h.p.externalId)) ?? x.h.p;
      const res = await importProduct(supplier, { ...full, salesVolume: full.salesVolume ?? x.h.p.salesVolume }, { publish: false, source: "ai.discover" });
      if (!res.created) continue; // merged into an existing product
      await db.product.update({ where: { id: res.productId }, data: { aiGenerated: true, status: "PENDING_REVIEW" } });
      const vol = x.h.p.salesVolume;
      await db.aiSuggestion.create({ data: { kind: "discovered", title: full.title.slice(0, 160), reasoning: [vol != null ? `باع ${vol.toLocaleString("en")} قطعة حسب ${x.h.supplier}` : `ضمن قائمة الأكثر مبيعاً في ${x.h.supplier}`, x.growth ? `(+${x.growth} يومياً)` : "", x.h.keyword ? `— مصدر الاكتشاف: «${x.h.keyword}»` : "", `· هامش متوقع ${x.marginPct}%. تم استيراده كمسودة غير منشورة.`].filter(Boolean).join(" "),
        payload: { key: `disc:${x.key}`, productId: res.productId, supplier: x.h.supplier, image: full.images[0], volume: vol ?? null, growthPerDay: x.growth, estMarginPct: x.marginPct, estSaleUsd: x.estSaleUsd, score: x.score, isDemo: x.h.isDemo } } });
      imported.push({ productId: res.productId, title: full.title });
    } catch (e) { failed.push(`${x.h.p.title.slice(0, 60)}: ${(e as Error).message}`); }
  }
  const summary = `# اكتشاف المنتجات التلقائي\n\n- منتجات تم فحصها: ${scored.length}\n- مرشحة (غير موجودة، هامش ≥ ${minMargin}%): ${picks.length}\n- تم استيرادها كمسودات بانتظار اعتمادك: ${imported.length}${failed.length ? `\n- فشل: ${failed.length}` : ""}\n\n${imported.map((i) => `- ${i.title}`).join("\n")}`;
  await writeReport("discover", summary, { scanned: scored.length, imported: imported.length, failed, errors });
  return { scanned: scored.length, imported: imported.length, failed: failed.length };
}
