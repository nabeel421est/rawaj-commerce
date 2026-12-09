import { http, need } from "./http";
import { type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

// Etsy Open API v3. Docs: https://developers.etsy.com/documentation/
const BASE = "https://openapi.etsy.com/v3/application";

type EtsyListing = { listing_id: number; title: string; description: string; url: string; quantity: number; state: string; tags?: string[];
  price: { amount: number; divisor: number; currency_code: string }; shop_id: number; images?: { url_fullxfull: string }[]; shipping_profile?: { min_processing_days?: number; max_processing_days?: number } };

async function get<T>(ctx: AdapterContext, path: string) {
  need(ctx, "apiKey");
  // Etsy requires "keystring:shared_secret" in x-api-key for newer apps; we send exactly what is stored.
  const key = ctx.credentials.sharedSecret ? `${ctx.credentials.apiKey}:${ctx.credentials.sharedSecret}` : ctx.credentials.apiKey;
  return http<T>(`${BASE}${path}`, { headers: { "x-api-key": key } });
}

function norm(l: EtsyListing): NormalizedProduct {
  return {
    externalId: String(l.listing_id), title: l.title, description: l.description?.replace(/\n/g, "<br>"),
    images: (l.images || []).map((i) => i.url_fullxfull), price: l.price.amount / l.price.divisor, currency: l.price.currency_code,
    stock: l.quantity, inStock: l.state === "active" && l.quantity > 0, sellerName: `Etsy shop ${l.shop_id}`,
    deliveryDaysMin: l.shipping_profile?.min_processing_days, deliveryDaysMax: l.shipping_profile?.max_processing_days,
    sourceUrl: l.url.split("?")[0], raw: l,
  };
}

export const etsyAdapter: SupplierAdapter = {
  key: "etsy",
  name: "Etsy",
  docsUrl: "https://developers.etsy.com/documentation/",
  accessNote: "يتطلب تطبيق Etsy Open API (Keystring + Shared Secret). روابط العمولة تتم عبر برنامج Etsy Affiliate على Awin — أدخل قالب الرابط العميق في الإعدادات.",
  defaultMode: "AFFILIATE",
  capabilities: ["searchKeyword", "getProduct", "affiliateLinks"],
  credentialFields: [{ key: "apiKey", label: "Keystring", required: true }, { key: "sharedSecret", label: "Shared Secret", secret: true }],
  configFields: [{ key: "deeplinkTemplate", label: "قالب رابط العمولة (Awin)", help: "مثال: https://www.awin1.com/cread.php?awinmid=6220&awinaffid={affiliateId}&clickref={subId}&ued={url}" }],
  matchUrl(u) { return /(^|\.)etsy\.com$/.test(u.hostname) ? u.pathname.match(/\/listing\/(\d+)/)?.[1] ?? null : null; },
  async testConnection(ctx) { await get(ctx, "/openapi-ping"); return { ok: true, message: "تم الاتصال بـ Etsy Open API بنجاح" }; },
  async search(ctx, p) {
    const size = Math.min(p.pageSize || 20, 100);
    const q = new URLSearchParams({ limit: String(size), offset: String(((p.page || 1) - 1) * size) });
    if (p.keyword) q.set("keywords", p.keyword);
    if (p.sort === "price_asc") { q.set("sort_on", "price"); q.set("sort_order", "asc"); } else if (p.sort === "price_desc") { q.set("sort_on", "price"); q.set("sort_order", "desc"); }
    const r = await get<{ count: number; results: EtsyListing[] }>(ctx, `/listings/active?${q}`);
    const ids = r.results.map((l) => l.listing_id);
    const full = ids.length ? await get<{ results: EtsyListing[] }>(ctx, `/listings/batch?listing_ids=${ids.join(",")}&includes=Images,Shipping`) : { results: [] };
    return { items: full.results.map(norm), total: r.count, page: p.page || 1, hasMore: (p.page || 1) * size < r.count };
  },
  async getProduct(ctx, id) {
    const r = await get<{ results: EtsyListing[] }>(ctx, `/listings/batch?listing_ids=${encodeURIComponent(id)}&includes=Images,Shipping`);
    return r.results[0] ? norm(r.results[0]) : null;
  },
};
