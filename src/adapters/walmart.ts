import { createSign } from "node:crypto";
import { http, num, need } from "./http";
import { type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

// Walmart Affiliate Marketing API (Impact). Docs: https://walmart.io/docs/affiliates/v1/introduction
const BASE = "https://developer.api.walmart.com/api-proxy/service/affil/product/v2";

/** RSA-SHA256 signature over "consumerId\ntimestamp\nkeyVersion\n" (exported for tests). */
export function walmartHeaders(consumerId: string, privateKeyPem: string, keyVersion: string, ts = Date.now().toString()) {
  const s = createSign("RSA-SHA256");
  s.update(`${consumerId}\n${ts}\n${keyVersion}\n`);
  return { "WM_CONSUMER.ID": consumerId, "WM_CONSUMER.INTIMESTAMP": ts, "WM_SEC.KEY_VERSION": keyVersion, "WM_SEC.AUTH_SIGNATURE": s.sign(privateKeyPem, "base64") };
}

async function get<T>(ctx: AdapterContext, path: string, q: Record<string, string | undefined>) {
  need(ctx, "consumerId", "privateKey");
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) params.set(k, v);
  if (ctx.affiliateId) params.set("publisherId", ctx.affiliateId);
  const pem = ctx.credentials.privateKey.includes("BEGIN") ? ctx.credentials.privateKey : `-----BEGIN PRIVATE KEY-----\n${ctx.credentials.privateKey}\n-----END PRIVATE KEY-----`;
  return http<T>(`${BASE}${path}?${params}`, { headers: walmartHeaders(ctx.credentials.consumerId, pem, ctx.credentials.keyVersion || "1") });
}

type WItem = { itemId: number; name: string; salePrice?: number; msrp?: number; shortDescription?: string; longDescription?: string; brandName?: string; largeImage?: string; imageEntities?: { largeImage: string }[];
  categoryPath?: string; productUrl?: string; productTrackingUrl?: string; affiliateAddToCartUrl?: string; stock?: string; standardShipRate?: number; customerRating?: string; numReviews?: number; sellerInfo?: string };

function norm(i: WItem): NormalizedProduct {
  return {
    externalId: String(i.itemId), title: i.name, description: i.longDescription || i.shortDescription, brand: i.brandName, category: i.categoryPath,
    images: [i.largeImage, ...(i.imageEntities || []).map((x) => x.largeImage)].filter((x, idx, a): x is string => !!x && a.indexOf(x) === idx),
    price: i.salePrice ?? 0, listPrice: i.msrp, currency: "USD", shippingCost: i.standardShipRate, inStock: i.stock !== "Not available",
    rating: num(i.customerRating), ratingCount: i.numReviews, sellerName: i.sellerInfo || "Walmart",
    sourceUrl: `https://www.walmart.com/ip/${i.itemId}`, affiliateUrl: i.productTrackingUrl || i.productUrl, raw: i,
  };
}

export const walmartAdapter: SupplierAdapter = {
  key: "walmart",
  name: "Walmart",
  docsUrl: "https://walmart.io/docs/affiliates/v1/introduction",
  accessNote: "يتطلب تسجيل تطبيق في walmart.io وإنشاء مفتاح RSA، والانضمام لبرنامج Walmart Affiliates عبر Impact للحصول على Publisher ID.",
  defaultMode: "AFFILIATE",
  capabilities: ["searchKeyword", "getProduct", "bestSellers", "affiliateLinks"],
  credentialFields: [
    { key: "consumerId", label: "Consumer ID", required: true },
    { key: "privateKey", label: "Private Key (PEM)", secret: true, required: true },
    { key: "keyVersion", label: "Key Version", help: "الافتراضي 1" },
  ],
  matchUrl(u) { return /(^|\.)walmart\.com$/.test(u.hostname) ? u.pathname.match(/\/ip\/(?:[^/]+\/)?(\d+)/)?.[1] ?? null : null; },
  async testConnection(ctx) {
    await get(ctx, "/search", { query: "tv", numItems: "1" });
    return { ok: true, message: "تم الاتصال بـ Walmart Affiliate API بنجاح" };
  },
  async search(ctx, p) {
    const size = Math.min(p.pageSize || 20, 25);
    const r = await get<{ totalResults: number; items?: WItem[] }>(ctx, "/search", { query: p.keyword, categoryId: p.categoryId, numItems: String(size), start: String(((p.page || 1) - 1) * size + 1),
      sort: p.sort === "price_asc" ? "price" : p.sort === "orders" ? "bestseller" : undefined, order: p.sort === "price_desc" ? "desc" : p.sort === "price_asc" ? "asc" : undefined });
    return { items: (r.items || []).map(norm), total: r.totalResults, page: p.page || 1, hasMore: (p.page || 1) * size < (r.totalResults || 0) };
  },
  async bestSellers(ctx, p) { return this.search!(ctx, { ...p, sort: "orders" }); },
  async getProduct(ctx, id) { return (await this.getProducts!(ctx, [id]))[0] ?? null; },
  async getProducts(ctx, ids) {
    const out: NormalizedProduct[] = [];
    for (let i = 0; i < ids.length; i += 20) {
      const r = await get<{ items?: WItem[] }>(ctx, "/items", { ids: ids.slice(i, i + 20).join(",") });
      out.push(...(r.items || []).map(norm));
    }
    return out;
  },
};
