import { XMLParser } from "fast-xml-parser";
import { num } from "./http";
import { AdapterError, type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

/**
 * Generic product-feed adapter: imports CSV / JSON / XML (Google Shopping RSS) feeds that affiliate
 * networks (Admitad, Awin, Impact, CJ Affiliate, Rakuten...) provide for merchants such as Noon, SHEIN,
 * Temu, Banggood, Alibaba. Field mapping is configured in the admin — new suppliers need no code.
 */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", q = false;
  const delim = (text.split("\n")[0].match(/\t/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0) ? "\t" : (text.split("\n")[0].includes(";") && !text.split("\n")[0].includes(",") ? ";" : ",");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(field); field = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...data] = rows;
  if (!head) return [];
  const keys = head.map((h) => h.trim().replace(/^﻿/, ""));
  return data.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

const DEFAULT_MAP = { id: "id", title: "title", description: "description", price: "sale_price|price", listPrice: "price", currency: "currency", image: "image_link|image_url|image", images: "additional_image_link",
  url: "link|url|product_url", affiliateUrl: "aw_deep_link|deeplink|affiliate_link|tracking_link", brand: "brand", category: "product_type|google_product_category|category", availability: "availability|in_stock", shipping: "shipping|shipping_cost", seller: "merchant_name|seller" };

function pick(row: Record<string, unknown>, spec: string) {
  for (const k of spec.split("|")) { const v = row[k] ?? row[`g:${k}`]; if (v !== undefined && v !== "") return typeof v === "object" ? JSON.stringify(v) : String(v); }
  return undefined;
}

export function mapFeedRow(row: Record<string, unknown>, mapJson?: string, defaultCurrency = "USD"): NormalizedProduct | null {
  const m = { ...DEFAULT_MAP, ...(mapJson ? (JSON.parse(mapJson) as Partial<typeof DEFAULT_MAP>) : {}) };
  const id = pick(row, m.id), title = pick(row, m.title), url = pick(row, m.url);
  if (!id || !title || !url) return null;
  const priceStr = pick(row, m.price) || "";
  const cur = pick(row, m.currency) || priceStr.match(/[A-Z]{3}/)?.[0] || defaultCurrency;
  const avail = (pick(row, m.availability) || "in stock").toLowerCase();
  return {
    externalId: id, title, description: pick(row, m.description), brand: pick(row, m.brand), category: pick(row, m.category),
    images: [pick(row, m.image), ...(pick(row, m.images) || "").split(/[,|]/)].map((x) => x?.trim()).filter((x): x is string => !!x && /^https?:/.test(x)),
    price: num(priceStr) ?? 0, listPrice: num(pick(row, m.listPrice)), currency: cur, shippingCost: num(pick(row, m.shipping)),
    inStock: !/out|false|0|unavailable/.test(avail), sellerName: pick(row, m.seller), sourceUrl: url, affiliateUrl: pick(row, m.affiliateUrl), raw: row,
  };
}

export async function loadFeed(ctx: AdapterContext): Promise<NormalizedProduct[]> {
  const url = ctx.config.feedUrl;
  if (!url) throw new AdapterError("رابط ملف المنتجات (Feed URL) غير محدد");
  const headers: Record<string, string> = {};
  if (ctx.credentials.feedToken) headers.Authorization = `Bearer ${ctx.credentials.feedToken}`;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new AdapterError(`تعذر تحميل الملف: HTTP ${res.status}`, res.status >= 500);
  const text = await res.text();
  const format = ctx.config.format || (text.trimStart().startsWith("<") ? "xml" : text.trimStart().startsWith("[") || text.trimStart().startsWith("{") ? "json" : "csv");
  let rows: Record<string, unknown>[];
  if (format === "json") { const j = JSON.parse(text); rows = Array.isArray(j) ? j : j.products || j.items || j.data || []; }
  else if (format === "xml") {
    const x = new XMLParser({ ignoreAttributes: true, removeNSPrefix: true }).parse(text);
    const items = x?.rss?.channel?.item || x?.feed?.entry || x?.products?.product || [];
    rows = Array.isArray(items) ? items : [items];
  } else rows = parseCsv(text);
  return rows.map((r) => mapFeedRow(r, ctx.config.fieldMap, ctx.config.currency)).filter((x): x is NormalizedProduct => !!x);
}

export const feedAdapter: SupplierAdapter = {
  key: "feed",
  name: "Product Feed / Affiliate Network",
  docsUrl: "https://support.google.com/merchants/answer/7052112",
  accessNote: "لموردين بدون API مفتوح (Noon, SHEIN, Temu, Banggood, Alibaba ...): انضم لبرنامجهم عبر شبكة عمولة (Admitad/Awin/Impact/Rakuten)، ثم ضع رابط ملف المنتجات وقالب الرابط العميق.",
  defaultMode: "AFFILIATE",
  capabilities: ["feedImport", "searchKeyword", "getProduct", "affiliateLinks"],
  credentialFields: [{ key: "feedToken", label: "Feed token (اختياري)", secret: true }],
  configFields: [
    { key: "feedUrl", label: "رابط ملف المنتجات (CSV/JSON/XML)" },
    { key: "format", label: "الصيغة", type: "select", options: ["", "csv", "json", "xml"] },
    { key: "currency", label: "العملة الافتراضية", default: "USD" },
    { key: "fieldMap", label: "ربط الحقول (JSON)", type: "textarea", help: `مثال: {"id":"sku","title":"name","price":"sale_price"}` },
    { key: "deeplinkTemplate", label: "قالب الرابط العميق", help: "المتغيرات: {url} {affiliateId} {subId}" },
    { key: "domains", label: "نطاقات المتجر لاستيراد الروابط (مفصولة بفاصلة)", help: "مثال: noon.com,shein.com" },
  ],
  async testConnection(ctx) {
    const items = await loadFeed(ctx);
    if (!items.length) throw new AdapterError("تم تحميل الملف لكن لم يتم التعرف على أي منتج — راجع ربط الحقول");
    return { ok: true, message: `تم قراءة ${items.length} منتج من الملف` };
  },
  async search(ctx, p) {
    const all = await loadFeed(ctx);
    const kw = (p.keyword || "").toLowerCase();
    const filtered = kw ? all.filter((i) => i.title.toLowerCase().includes(kw) || i.category?.toLowerCase().includes(kw)) : all;
    const size = p.pageSize || 20, page = p.page || 1;
    return { items: filtered.slice((page - 1) * size, page * size), total: filtered.length, page, hasMore: page * size < filtered.length };
  },
  async getProduct(ctx, id) { return (await loadFeed(ctx)).find((i) => i.externalId === id || i.sourceUrl === id) ?? null; },
  async getProducts(ctx, ids) { const set = new Set(ids); return (await loadFeed(ctx)).filter((i) => set.has(i.externalId)); },
};
