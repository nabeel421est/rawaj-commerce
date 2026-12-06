import { http, num, need, cachedToken } from "./http";
import { AdapterError, type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

/**
 * Amazon Associates — Creators API (successor of PA-API 5, which now returns 403).
 * Docs: https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction
 * Auth: OAuth2 client_credentials, scope "creatorsapi::default". The token endpoint is regional
 * and shown in your Creators API console — paste it in the credentials form.
 */
const BASE = "https://creatorsapi.amazon/catalog/v1";
const RESOURCES = ["itemInfo.title", "itemInfo.features", "itemInfo.byLineInfo", "images.primary.large", "images.variants.large", "offersV2.listings.price", "offersV2.listings.availability", "offersV2.listings.merchantInfo", "browseNodeInfo.browseNodes"];

async function token(ctx: AdapterContext) {
  need(ctx, "credentialId", "credentialSecret", "tokenEndpoint");
  return cachedToken(`amz:${ctx.credentials.credentialId}`, async () => {
    const r = await http<{ access_token: string; expires_in: number }>(ctx.credentials.tokenEndpoint, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: ctx.credentials.credentialId, client_secret: ctx.credentials.credentialSecret, scope: "creatorsapi::default" }).toString(),
    });
    return { token: r.access_token, expiresIn: r.expires_in || 3600 };
  });
}

async function api<T>(ctx: AdapterContext, op: string, body: Record<string, unknown>) {
  const marketplace = ctx.config.marketplace || "www.amazon.com";
  const headers: Record<string, string> = { Authorization: `Bearer ${await token(ctx)}`, "Content-Type": "application/json", "x-marketplace": marketplace };
  if (ctx.credentials.version) headers["x-version"] = ctx.credentials.version;
  return http<T>(`${BASE}/${op}`, { method: "POST", headers, body: JSON.stringify({ ...body, marketplace, partnerTag: ctx.affiliateId, resources: RESOURCES }) });
}

type AmzItem = { asin: string; detailPageURL: string; itemInfo?: { title?: { displayValue: string }; features?: { displayValues: string[] }; byLineInfo?: { brand?: { displayValue: string } } };
  images?: { primary?: { large?: { url: string } }; variants?: { large?: { url: string } }[] };
  offersV2?: { listings?: { price?: { money?: { amount: number; currency: string }; savingBasis?: { money?: { amount: number } } }; availability?: { type?: string; maxOrderQuantity?: number }; merchantInfo?: { name?: string } }[] };
  browseNodeInfo?: { browseNodes?: { displayName: string }[] } };

function norm(i: AmzItem): NormalizedProduct {
  const l = i.offersV2?.listings?.[0];
  const avail = l?.availability?.type;
  return {
    externalId: i.asin, title: i.itemInfo?.title?.displayValue || i.asin,
    description: i.itemInfo?.features?.displayValues?.map((f) => `<li>${f}</li>`).join(""),
    images: [i.images?.primary?.large?.url, ...(i.images?.variants || []).map((v) => v.large?.url)].filter((x): x is string => !!x),
    brand: i.itemInfo?.byLineInfo?.brand?.displayValue, category: i.browseNodeInfo?.browseNodes?.[0]?.displayName,
    price: num(l?.price?.money?.amount) ?? 0, listPrice: num(l?.price?.savingBasis?.money?.amount), currency: l?.price?.money?.currency || "USD",
    inStock: !avail || /IN_?STOCK|AVAILABLE/i.test(avail), sellerName: l?.merchantInfo?.name || "Amazon",
    sourceUrl: `https://${"www.amazon.com"}/dp/${i.asin}`, affiliateUrl: i.detailPageURL, raw: i,
  };
}

export const amazonAdapter: SupplierAdapter = {
  key: "amazon",
  name: "Amazon (Creators API)",
  docsUrl: "https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction",
  accessNote: "يتطلب حساب Amazon Associates مقبول ومبيعات مؤهلة لتفعيل Creators API. PA-API 5 متوقفة. أمازون لا تسمح بالدروب شيبنج من متجرها، لذا يعمل كتسويق بالعمولة فقط.",
  defaultMode: "AFFILIATE",
  capabilities: ["searchKeyword", "getProduct", "affiliateLinks"],
  credentialFields: [
    { key: "credentialId", label: "Credential ID", required: true },
    { key: "credentialSecret", label: "Credential Secret", secret: true, required: true },
    { key: "version", label: "Credential Version", help: "يظهر في لوحة Creators API" },
    { key: "tokenEndpoint", label: "Token Endpoint URL", required: true, help: "رابط إصدار التوكن الخاص بمنطقتك من لوحة Creators API" },
  ],
  configFields: [{ key: "marketplace", label: "Marketplace", type: "select", options: ["www.amazon.com", "www.amazon.ae", "www.amazon.sa", "www.amazon.co.uk", "www.amazon.de"], default: "www.amazon.com" }],
  matchUrl(u) {
    if (!/(^|\.)amazon\.[a-z.]+$/.test(u.hostname)) return null;
    return u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/)?.[1] ?? null;
  },
  async testConnection(ctx) {
    if (!ctx.affiliateId) throw new AdapterError("أدخل Partner Tag في حقل Affiliate ID");
    await api(ctx, "searchItems", { keywords: "book", itemCount: 1 });
    return { ok: true, message: "تم الاتصال بـ Amazon Creators API بنجاح" };
  },
  async search(ctx, p) {
    const r = await api<{ searchResult?: { items?: AmzItem[]; totalResultCount?: number } }>(ctx, "searchItems", {
      keywords: p.keyword, browseNodeId: p.categoryId, itemCount: Math.min(p.pageSize || 10, 10), itemPage: p.page || 1,
      sortBy: p.sort === "price_asc" ? "Price:LowToHigh" : p.sort === "price_desc" ? "Price:HighToLow" : undefined,
    });
    const items = (r.searchResult?.items || []).map(norm);
    return { items, total: r.searchResult?.totalResultCount, page: p.page || 1, hasMore: items.length === 10 && (p.page || 1) < 10 };
  },
  async getProduct(ctx, id) { return (await this.getProducts!(ctx, [id]))[0] ?? null; },
  async getProducts(ctx, ids) {
    const out: NormalizedProduct[] = [];
    for (let i = 0; i < ids.length; i += 10) {
      const r = await api<{ itemResults?: { items?: AmzItem[] } }>(ctx, "getItems", { itemIds: ids.slice(i, i + 10), itemIdType: "ASIN" });
      out.push(...(r.itemResults?.items || []).map(norm));
    }
    return out;
  },
  buildAffiliateUrl(ctx, url) {
    const u = new URL(url);
    if (ctx.affiliateId) u.searchParams.set("tag", ctx.affiliateId);
    return u.toString();
  },
};
