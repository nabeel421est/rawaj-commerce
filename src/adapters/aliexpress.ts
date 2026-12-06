import { createHmac } from "node:crypto";
import { http, num, need } from "./http";
import { AdapterError, type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

// AliExpress Open Platform — Affiliate API (app category "Affiliates"). For "Drop Shipping" apps see aliexpress-ds.ts. Docs: https://openservice.aliexpress.com/doc/api.htm
const GATEWAY = "https://api-sg.aliexpress.com/sync";

/** System-interface signature: HMAC-SHA256 over sorted key+value pairs, uppercase hex. Exported for tests. */
export function aliSign(params: Record<string, string>, secret: string, apiPath = "") {
  // /rest system APIs (e.g. /auth/token/create) prefix the API path to the sorted key+value string
  const base = apiPath + Object.keys(params).filter((k) => k !== "sign").sort().map((k) => k + params[k]).join("");
  return createHmac("sha256", secret).update(base, "utf8").digest("hex").toUpperCase();
}

async function call<T>(ctx: AdapterContext, method: string, biz: Record<string, string | number | undefined>) {
  need(ctx, "appKey", "appSecret");
  const params: Record<string, string> = { app_key: ctx.credentials.appKey, method, sign_method: "sha256", timestamp: String(Date.now()), format: "json", v: "2.0" };
  for (const [k, v] of Object.entries(biz)) if (v !== undefined && v !== "") params[k] = String(v);
  params.sign = aliSign(params, ctx.credentials.appSecret);
  const res = await http<Record<string, unknown>>(GATEWAY, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" }, body: new URLSearchParams(params).toString() });
  if ("error_response" in res) { const e = res.error_response as { msg?: string; code?: string }; throw new AdapterError(`AliExpress: ${e.code} ${e.msg}`); }
  const key = method.replace(/\./g, "_") + "_response";
  const r = (res[key] as { resp_result?: { resp_code: number; resp_msg: string; result: T } })?.resp_result;
  if (!r) throw new AdapterError("AliExpress: استجابة غير متوقعة");
  if (r.resp_code !== 200) throw new AdapterError(`AliExpress: ${r.resp_code} ${r.resp_msg}`, r.resp_code === 405);
  return r.result;
}

export type AliProduct = { product_id: number | string; product_title: string; product_main_image_url: string; product_small_image_urls?: { string: string[] }; product_video_url?: string;
  target_sale_price?: string; target_original_price?: string; target_sale_price_currency?: string; sale_price?: string; original_price?: string; sale_price_currency?: string;
  promotion_link?: string; product_detail_url: string; evaluate_rate?: string; lastest_volume?: number; commission_rate?: string; first_level_category_name?: string; second_level_category_name?: string; shop_name?: string };

const FIELDS = "product_id,product_title,product_main_image_url,product_small_image_urls,product_video_url,target_sale_price,target_original_price,target_sale_price_currency,promotion_link,product_detail_url,evaluate_rate,lastest_volume,commission_rate,first_level_category_name,second_level_category_name,shop_name";

export function norm(p: AliProduct): NormalizedProduct {
  const rating = num(p.evaluate_rate); // percent positive feedback, e.g. "96.5%"
  return {
    externalId: String(p.product_id), title: p.product_title,
    images: [p.product_main_image_url, ...(p.product_small_image_urls?.string || [])].filter((x, i, a) => x && a.indexOf(x) === i),
    videos: p.product_video_url ? [p.product_video_url] : [],
    price: num(p.target_sale_price) ?? num(p.sale_price) ?? 0, listPrice: num(p.target_original_price) ?? num(p.original_price),
    currency: p.target_sale_price_currency || p.sale_price_currency || "USD",
    category: [p.first_level_category_name, p.second_level_category_name].filter(Boolean).join(" > ") || undefined,
    inStock: true, rating: rating ? Math.round((rating / 20) * 10) / 10 : undefined, sellerName: p.shop_name, commissionRate: num(p.commission_rate), salesVolume: num(p.lastest_volume),
    sourceUrl: p.product_detail_url, affiliateUrl: p.promotion_link, raw: p,
  };
}

const common = (ctx: AdapterContext, country?: string) => ({ target_currency: "USD", target_language: "EN", tracking_id: ctx.affiliateId || ctx.credentials.trackingId, ship_to_country: country || ctx.config.shipToCountry || "BH" });

export const aliexpressAdapter: SupplierAdapter = {
  key: "aliexpress",
  name: "AliExpress",
  docsUrl: "https://openservice.aliexpress.com/doc/api.htm",
  accessNote: "يتطلب تسجيل تطبيق في AliExpress Open Platform والانضمام لبرنامج AliExpress Portals للحصول على App Key وTracking ID.",
  defaultMode: "AFFILIATE",
  capabilities: ["searchKeyword", "searchCategory", "getProduct", "bestSellers", "affiliateLinks"],
  credentialFields: [
    { key: "appKey", label: "App Key", required: true },
    { key: "appSecret", label: "App Secret", secret: true, required: true },
    { key: "trackingId", label: "Tracking ID (Portals)", help: "يُستخدم إن لم يتم تعبئة Affiliate ID" },
  ],
  configFields: [{ key: "shipToCountry", label: "دولة الشحن الافتراضية", default: "BH" }],
  matchUrl(u) {
    if (!/aliexpress\.(com|us|ru)$|aliexpress\.[a-z.]+$/.test(u.hostname)) return null;
    return u.pathname.match(/\/(?:item|i)\/(\d{6,})\.html/)?.[1] ?? u.searchParams.get("productId")?.match(/^\d{6,}$/)?.[0] ?? null;
  },
  async testConnection(ctx) {
    await call(ctx, "aliexpress.affiliate.product.query", { ...common(ctx), keywords: "phone", page_size: 1, fields: "product_id" });
    return { ok: true, message: "تم الاتصال بـ AliExpress Affiliate API بنجاح" };
  },
  async search(ctx, p) {
    const sort = p.sort === "price_asc" ? "SALE_PRICE_ASC" : p.sort === "price_desc" ? "SALE_PRICE_DESC" : p.sort === "orders" ? "LAST_VOLUME_DESC" : undefined;
    const r = await call<{ current_record_count: number; total_record_count: number; current_page_no: number; products?: { product: AliProduct[] } }>(ctx, "aliexpress.affiliate.product.query", {
      ...common(ctx, p.country), keywords: p.keyword, category_ids: p.categoryId, page_no: p.page || 1, page_size: Math.min(p.pageSize || 20, 50), sort, fields: FIELDS,
    });
    const items = (r.products?.product || []).map(norm);
    return { items, total: r.total_record_count, page: r.current_page_no, hasMore: (r.current_page_no || 1) * (p.pageSize || 20) < (r.total_record_count || 0) };
  },
  async bestSellers(ctx, p) {
    const r = await call<{ total_record_count: number; current_page_no: number; products?: { product: AliProduct[] } }>(ctx, "aliexpress.affiliate.hotproduct.query", {
      ...common(ctx, p.country), keywords: p.keyword, category_ids: p.categoryId, page_no: p.page || 1, page_size: Math.min(p.pageSize || 20, 50), sort: "LAST_VOLUME_DESC", fields: FIELDS,
    });
    return { items: (r.products?.product || []).map(norm), total: r.total_record_count, page: r.current_page_no, hasMore: false };
  },
  async getProduct(ctx, id) { return (await this.getProducts!(ctx, [id]))[0] ?? null; },
  async getProducts(ctx, ids) {
    const out: NormalizedProduct[] = [];
    for (let i = 0; i < ids.length; i += 50) {
      const r = await call<{ products?: { product: AliProduct[] } }>(ctx, "aliexpress.affiliate.productdetail.get", { ...common(ctx), product_ids: ids.slice(i, i + 50).join(","), fields: FIELDS });
      out.push(...(r.products?.product || []).map(norm));
    }
    return out;
  },
  async buildAffiliateUrl(ctx, url) {
    const r = await call<{ promotion_links?: { promotion_link: { promotion_link: string }[] } }>(ctx, "aliexpress.affiliate.link.generate", {
      promotion_link_type: 0, source_values: url, tracking_id: ctx.affiliateId || ctx.credentials.trackingId,
    });
    return r.promotion_links?.promotion_link?.[0]?.promotion_link || url;
  },
  async listCategories(ctx) {
    const r = await call<{ categories?: { category: { category_id: number; category_name: string }[] } }>(ctx, "aliexpress.affiliate.category.get", {});
    return (r.categories?.category || []).map((c) => ({ id: String(c.category_id), name: c.category_name }));
  },
};
