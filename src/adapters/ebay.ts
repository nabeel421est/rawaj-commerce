import { http, num, need, cachedToken } from "./http";
import { type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

// eBay Buy > Browse API. Docs: https://developer.ebay.com/api-docs/buy/browse/overview.html
// Sandbox keys (Client ID contains "-SBX-") only work against api.sandbox.ebay.com and return eBay's test listings.
export function ebayEnv(ctx: AdapterContext): "sandbox" | "production" {
  const e = (ctx.config.environment || "auto").toLowerCase();
  if (e === "sandbox" || e === "production") return e;
  return /-SBX-/i.test(ctx.credentials.clientId || "") ? "sandbox" : "production";
}
const apiBase = (ctx: AdapterContext) => (ebayEnv(ctx) === "sandbox" ? "https://api.sandbox.ebay.com" : "https://api.ebay.com");

async function token(ctx: AdapterContext) {
  need(ctx, "clientId", "clientSecret");
  return cachedToken(`ebay:${ebayEnv(ctx)}:${ctx.credentials.clientId}`, async () => {
    const r = await http<{ access_token: string; expires_in: number }>(`${apiBase(ctx)}/identity/v1/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + Buffer.from(`${ctx.credentials.clientId}:${ctx.credentials.clientSecret}`).toString("base64") },
      body: new URLSearchParams({ grant_type: "client_credentials", scope: "https://api.ebay.com/oauth/api_scope" }).toString(),
    });
    return { token: r.access_token, expiresIn: r.expires_in };
  });
}

async function get<T>(ctx: AdapterContext, path: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${await token(ctx)}`, "X-EBAY-C-MARKETPLACE-ID": ctx.config.marketplaceId || "EBAY_US" };
  if (ctx.affiliateId) headers["X-EBAY-C-ENDUSERCTX"] = `affiliateCampaignId=${ctx.affiliateId}${ctx.config.affiliateReferenceId ? `,affiliateReferenceId=${ctx.config.affiliateReferenceId}` : ""}`;
  return http<T>(`${apiBase(ctx)}${path}`, { headers });
}

type EbayItem = { itemId: string; legacyItemId?: string; title: string; shortDescription?: string; description?: string; image?: { imageUrl: string }; additionalImages?: { imageUrl: string }[];
  price?: { value: string; currency: string }; marketingPrice?: { originalPrice?: { value: string } }; itemWebUrl: string; itemAffiliateWebUrl?: string;
  seller?: { username: string; feedbackPercentage?: string }; categoryPath?: string; categories?: { categoryName: string }[]; brand?: string;
  shippingOptions?: { shippingCost?: { value: string }; minEstimatedDeliveryDate?: string; maxEstimatedDeliveryDate?: string }[];
  estimatedAvailabilities?: { estimatedAvailabilityStatus?: string; estimatedAvailableQuantity?: number }[]; localizedAspects?: { name: string; value: string }[] };

const days = (d?: string) => (d ? Math.max(1, Math.round((new Date(d).getTime() - Date.now()) / 864e5)) : undefined);

function norm(i: EbayItem): NormalizedProduct {
  const ship = i.shippingOptions?.[0];
  const av = i.estimatedAvailabilities?.[0];
  return {
    externalId: i.itemId, title: i.title, description: i.description || i.shortDescription,
    specs: i.localizedAspects ? Object.fromEntries(i.localizedAspects.map((a) => [a.name, a.value])) : undefined,
    images: [i.image?.imageUrl, ...(i.additionalImages || []).map((x) => x.imageUrl)].filter((x): x is string => !!x),
    brand: i.brand, category: i.categoryPath || i.categories?.[0]?.categoryName,
    price: num(i.price?.value) ?? 0, listPrice: num(i.marketingPrice?.originalPrice?.value), currency: i.price?.currency || "USD",
    shippingCost: num(ship?.shippingCost?.value), deliveryDaysMin: days(ship?.minEstimatedDeliveryDate), deliveryDaysMax: days(ship?.maxEstimatedDeliveryDate),
    stock: av?.estimatedAvailableQuantity, inStock: av?.estimatedAvailabilityStatus !== "OUT_OF_STOCK",
    sellerName: i.seller?.username, sellerRating: num(i.seller?.feedbackPercentage) ? num(i.seller?.feedbackPercentage)! / 20 : undefined,
    sourceUrl: i.itemWebUrl, affiliateUrl: i.itemAffiliateWebUrl, raw: i,
  };
}

export const ebayAdapter: SupplierAdapter = {
  key: "ebay",
  name: "eBay",
  docsUrl: "https://developer.ebay.com/api-docs/buy/browse/overview.html",
  accessNote: "يتطلب حساب eBay Developers (Client ID/Secret) وحساب eBay Partner Network للحصول على Campaign ID.",
  defaultMode: "AFFILIATE",
  capabilities: ["searchKeyword", "searchCategory", "searchImage", "getProduct", "affiliateLinks"],
  credentialFields: [{ key: "clientId", label: "Client ID (App ID)", required: true }, { key: "clientSecret", label: "Client Secret (Cert ID)", secret: true, required: true }],
  configFields: [{ key: "marketplaceId", label: "Marketplace", type: "select", options: ["EBAY_US", "EBAY_GB", "EBAY_DE", "EBAY_AU"], default: "EBAY_US" }, { key: "affiliateReferenceId", label: "Affiliate Reference ID (اختياري)" }, { key: "environment", label: "البيئة", type: "select", options: ["auto", "production", "sandbox"], default: "auto", help: "auto: مفاتيح SBX تعمل على بيئة الاختبار، وغيرها على الإنتاج" }],
  matchUrl(u) {
    if (!/(^|\.)ebay\.[a-z.]+$/.test(u.hostname)) return null;
    const legacy = u.pathname.match(/\/itm\/(?:[^/]+\/)?(\d{9,})/)?.[1];
    return legacy ? `v1|${legacy}|0` : null;
  },
  async testConnection(ctx) {
    await get(ctx, "/buy/browse/v1/item_summary/search?q=phone&limit=1");
    return ebayEnv(ctx) === "sandbox"
      ? { ok: true, testEnvironment: true, message: "تم الاتصال ببيئة اختبار eBay (Sandbox). منتجاتها بيانات تجريبية من eBay وليست حقيقية — استخدم مفاتيح Production للمنتجات الحقيقية." }
      : { ok: true, testEnvironment: false, message: "تم الاتصال بـ eBay Browse API بنجاح" };
  },
  async search(ctx, p) {
    const size = Math.min(p.pageSize || 20, 200);
    const q = new URLSearchParams({ limit: String(size), offset: String(((p.page || 1) - 1) * size) });
    if (p.keyword) q.set("q", p.keyword);
    if (p.categoryId) q.set("category_ids", p.categoryId);
    if (p.sort === "price_asc") q.set("sort", "price"); else if (p.sort === "price_desc") q.set("sort", "-price");
    if (p.country) q.set("filter", `deliveryCountry:${p.country}`);
    if (p.imageUrl) {
      // Search by image: eBay expects base64 image bytes
      const img = Buffer.from(await (await fetch(p.imageUrl, { signal: AbortSignal.timeout(15000) })).arrayBuffer()).toString("base64");
      const headers: Record<string, string> = { Authorization: `Bearer ${await token(ctx)}`, "X-EBAY-C-MARKETPLACE-ID": ctx.config.marketplaceId || "EBAY_US", "Content-Type": "application/json" };
      if (ctx.affiliateId) headers["X-EBAY-C-ENDUSERCTX"] = `affiliateCampaignId=${ctx.affiliateId}`;
      const r = await http<{ total: number; itemSummaries?: EbayItem[] }>(`${apiBase(ctx)}/buy/browse/v1/item_summary/search_by_image?${q}`, { method: "POST", headers, body: JSON.stringify({ image: img }) });
      return { items: (r.itemSummaries || []).map(norm), total: r.total, page: p.page || 1, hasMore: (p.page || 1) * size < r.total };
    }
    const r = await get<{ total: number; itemSummaries?: EbayItem[] }>(ctx, `/buy/browse/v1/item_summary/search?${q}`);
    return { items: (r.itemSummaries || []).map(norm), total: r.total, page: p.page || 1, hasMore: (p.page || 1) * size < r.total };
  },
  async getProduct(ctx, id) {
    return norm(await get<EbayItem>(ctx, `/buy/browse/v1/item/${encodeURIComponent(id)}`));
  },
};
