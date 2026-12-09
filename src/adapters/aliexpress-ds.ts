import { http, num, need } from "./http";
import { aliSign, norm as normAffiliate, type AliProduct } from "./aliexpress";
import { AdapterError, type SupplierAdapter, type AdapterContext, type NormalizedProduct, type NormalizedVariant } from "./types";
import { normalizeSupplierDescription } from "@/lib/supplier-description";

/**
 * AliExpress Open Platform — Dropshipping API (app category "Drop Shipping").
 * Docs: https://openservice.aliexpress.com/doc/api.htm (cid=21038) + OAuth: https://openservice.aliexpress.com/doc/doc.htm?docId=1364
 *
 * Business calls go to /sync with the seller's `session` (access token) obtained once through OAuth
 * from the admin panel. Tokens are refreshed automatically and stored encrypted with the supplier.
 */
const SYNC = "https://api-sg.aliexpress.com/sync";
const REST = "https://api-sg.aliexpress.com/rest";
const AUTHORIZE = "https://api-sg.aliexpress.com/oauth/authorize";

type Json = Record<string, unknown>;

/** AliExpress wraps lists as {"<item_type>": [...]}. Unwrap if so. */
export function list<T = Json>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (v && typeof v === "object") {
    const vals = Object.values(v as Json);
    if (vals.length === 1 && Array.isArray(vals[0])) return vals[0] as T[];
  }
  return [];
}

function firstResponse(res: Json): Json {
  if ("error_response" in res) {
    const e = res.error_response as { msg?: string; code?: string; sub_msg?: string };
    const code = String(e.code || "");
    throw new AdapterError(`AliExpress: ${code} ${e.sub_msg || e.msg || ""}`.trim(), code === "ApiCallLimit" || code.startsWith("isp."));
  }
  const key = Object.keys(res).find((k) => k.endsWith("_response"));
  return (key ? res[key] : res) as Json;
}

function signedParams(appKey: string, appSecret: string, extra: Record<string, string | number | undefined>, apiPath?: string) {
  const p: Record<string, string> = { app_key: appKey, sign_method: "sha256", timestamp: String(Date.now()) };
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") p[k] = String(v);
  // /rest system APIs sign "<api path>" + sorted params; /sync business APIs sign the sorted params (incl. method)
  p.sign = aliSign(p, appSecret, apiPath || "");
  return p;
}

async function rest(ctx: AdapterContext, path: string, biz: Record<string, string>) {
  need(ctx, "appKey", "appSecret");
  const p = signedParams(ctx.credentials.appKey, ctx.credentials.appSecret, biz, path);
  const res = await http<Json>(`${REST}${path}?${new URLSearchParams(p).toString()}`, { method: "POST" });
  if (res.code && String(res.code) !== "0") throw new AdapterError(`AliExpress OAuth: ${res.code} ${res.message || res.msg || ""}`);
  if ("error_response" in res) firstResponse(res);
  return res;
}

function tokensFrom(r: Json): Record<string, string> {
  const now = Date.now();
  const exp = num(r.expire_time) ?? (num(r.expires_in) ? now + num(r.expires_in)! * 1000 : now + 30 * 86400_000);
  const rexp = num(r.refresh_token_valid_time) ?? (num(r.refresh_expires_in) ? now + num(r.refresh_expires_in)! * 1000 : now + 60 * 86400_000);
  if (!r.access_token) throw new AdapterError("AliExpress: لم يتم استلام access_token");
  return {
    accessToken: String(r.access_token), refreshToken: String(r.refresh_token || ""),
    accessExpiresAt: String(exp), refreshExpiresAt: String(rexp), account: String(r.account || r.user_nick || r.seller_id || r.user_id || ""),
  };
}

async function session(ctx: AdapterContext): Promise<string> {
  const c = ctx.credentials;
  if (!c.accessToken) throw new AdapterError("لم يتم تفويض حساب AliExpress بعد. اضغط «تفويض الحساب الآن» في صفحة المورد.");
  const exp = Number(c.accessExpiresAt || 0);
  if (exp && exp - Date.now() < 3 * 86400_000 && c.refreshToken && Number(c.refreshExpiresAt || 0) > Date.now()) {
    const t = tokensFrom(await rest(ctx, "/auth/token/refresh", { refresh_token: c.refreshToken }));
    if (ctx.saveCredentials) await ctx.saveCredentials(t); else Object.assign(c, t);
  } else if (exp && exp < Date.now()) {
    throw new AdapterError("انتهت صلاحية تفويض AliExpress. أعد التفويض من صفحة المورد.");
  }
  return ctx.credentials.accessToken;
}

async function call(ctx: AdapterContext, method: string, biz: Record<string, string | number | undefined>) {
  need(ctx, "appKey", "appSecret");
  const p = signedParams(ctx.credentials.appKey, ctx.credentials.appSecret, { ...biz, method, session: await session(ctx), format: "json", v: "2.0", simplify: "true" });
  const res = await http<Json>(SYNC, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" }, body: new URLSearchParams(p).toString() });
  return firstResponse(res);
}

const shipTo = (ctx: AdapterContext, c?: string) => (c || ctx.config.shipToCountry || "BH").toUpperCase();

type Sku = { id?: string | number; sku_id?: string | number; offer_sale_price?: string; sku_price?: string; sku_available_stock?: number; s_k_u_available_stock?: number; ipm_sku_stock?: number; sku_stock?: boolean; currency_code?: string;
  aeop_s_k_u_propertys?: unknown; ae_sku_property_dtos?: unknown };
type SkuProp = { sku_property_id: number | string; sku_property_name?: string; sku_property_value?: string; property_value_id?: number | string; property_value_id_long?: number | string; property_value_definition_name?: string; sku_image?: string };

/** sku_attr expected by aliexpress.ds.order.create, e.g. "14:350853#Black;5:361386" */
export function skuAttr(props: SkuProp[]) {
  return props.map((x) => `${x.sku_property_id}:${x.property_value_id_long ?? x.property_value_id}${x.property_value_definition_name ? `#${x.property_value_definition_name}` : ""}`).join(";");
}

export function normalizeDsProduct(r: Json, id: string): NormalizedProduct {
  const base = (r.ae_item_base_info_dto || {}) as Json;
  const media = (r.ae_multimedia_info_dto || {}) as Json;
  const store = (r.ae_store_info || {}) as Json;
  const logistics = (r.logistics_info_dto || {}) as Json;
  const skus = list<Sku>(r.ae_item_sku_info_dtos);
  const variants: NormalizedVariant[] = skus.map((s) => {
    const props = list<SkuProp>(s.aeop_s_k_u_propertys ?? s.ae_sku_property_dtos);
    const options = Object.fromEntries(props.map((x) => [x.sku_property_name || String(x.sku_property_id), x.property_value_definition_name || x.sku_property_value || String(x.property_value_id)]));
    const stock = s.sku_available_stock ?? s.s_k_u_available_stock ?? s.ipm_sku_stock;
    return { externalId: String(s.sku_id ?? s.id ?? skuAttr(props)), sku: skuAttr(props) || undefined, options, image: props.find((x) => x.sku_image)?.sku_image, price: num(s.offer_sale_price) ?? num(s.sku_price), stock: stock ?? (s.sku_stock === false ? 0 : undefined) };
  });
  const prices = variants.map((v) => v.price).filter((x): x is number => x != null && x > 0);
  const stock = variants.some((v) => v.stock != null) ? variants.reduce((a, v) => a + (v.stock || 0), 0) : undefined;
  const images = String(media.image_urls || "").split(";").map((s) => s.trim()).filter(Boolean);
  const videos = list<Json>(media.ae_video_dtos).map((v) => String(v.media_url || v.poster_url || "")).filter((u) => /^https?:/.test(u));
  const rating = num(base.avg_evaluation_rating);
  const specs = Object.fromEntries(list<Json>(r.ae_item_properties).slice(0, 30).map((a) => [String(a.attr_name), String(a.attr_value)]));
  const days = num(logistics.delivery_time);
  return {
    externalId: String(base.product_id || id), title: String(base.subject || ""), description: normalizeSupplierDescription(String(base.detail || base.mobile_detail || "")) || undefined,
    specs: Object.keys(specs).length ? specs : undefined, images, videos,
    price: prices.length ? Math.min(...prices) : 0, currency: String(skus[0]?.currency_code || base.currency_code || "USD"),
    stock, inStock: stock == null ? true : stock > 0, rating: rating && rating <= 5 ? rating : undefined, ratingCount: num(base.evaluation_count),
    sellerName: store.store_name ? String(store.store_name) : undefined, deliveryDaysMax: days,
    sourceUrl: `https://www.aliexpress.com/item/${base.product_id || id}.html`, variants: variants.length > 1 ? variants : variants.length === 1 && variants[0].sku ? variants : undefined, raw: r,
  };
}

type Freight = { service_name?: string; code?: string; estimated_delivery_time?: string; delivery_date_desc?: string; freight?: { amount?: string | number; cent?: string | number; currency_code?: string }; tracking_available?: string | boolean; free_shipping?: boolean; shipping_fee_cent?: string | number };

/** Cheapest shipping option with tracking (falls back to cheapest). */
export function pickFreight(opts: Freight[], preferred?: string) {
  const cost = (f: Freight) => num(f.freight?.amount) ?? ((num(f.freight?.cent) ?? num(f.shipping_fee_cent) ?? 0) / 100);
  const withName = opts.filter((o) => o.service_name || o.code);
  if (preferred) { const p = withName.find((o) => (o.service_name || o.code) === preferred); if (p) return { name: (p.service_name || p.code)!, cost: cost(p), days: num(p.estimated_delivery_time) }; }
  const tracked = withName.filter((o) => String(o.tracking_available) === "true");
  const best = (tracked.length ? tracked : withName).sort((a, b) => cost(a) - cost(b))[0];
  return best ? { name: (best.service_name || best.code)!, cost: cost(best), days: num(best.estimated_delivery_time) } : null;
}

async function freight(ctx: AdapterContext, productId: string, skuId: string | undefined, qty: number, country: string) {
  const r = await call(ctx, "aliexpress.logistics.buyer.freight.calculate", {
    param_aeop_freight_calculate_for_buyer_d_t_o: JSON.stringify({ product_id: Number(productId), product_num: qty, country_code: country, send_goods_country_code: ctx.config.shipFromCountry || "CN", ...(skuId ? { sku_id: skuId } : {}) }),
  });
  const res = (r.result || r) as Json;
  if (res.success === false || res.success === "false") throw new AdapterError(`AliExpress (الشحن): ${res.error_desc || "لا توجد طريقة شحن"}`);
  return list<Freight>(res.aeop_freight_calculate_result_for_buyer_d_t_o_list ?? res.aeop_freight_calculate_result_for_buyer_dtolist);
}

/** Official feed names available to this app (aliexpress.ds.feedname.get), cached per app key for 6h. */
const feedCache = new Map<string, { at: number; names: string[] }>();
export async function dsFeedNames(ctx: AdapterContext): Promise<string[]> {
  const key = ctx.credentials.appKey || "";
  const c = feedCache.get(key);
  if (c && Date.now() - c.at < 6 * 3600e3) return c.names;
  const r = await call(ctx, "aliexpress.ds.feedname.get", {});
  const res = (r.resp_result as Json | undefined)?.result ?? r.result ?? r;
  const promos = list<Json>((res as Json).promos ?? res);
  const names = promos.map((x) => String(x.promo_name || x.feed_name || "")).filter(Boolean);
  feedCache.set(key, { at: Date.now(), names });
  return names;
}
/** Pick the configured feed if it exists, otherwise the most "best-seller"-like one. */
export function chooseFeed(available: string[], wanted?: string) {
  if (!available.length) return wanted || "DS bestseller";
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (wanted) { const hit = available.find((n) => norm(n) === norm(wanted)); if (hit) return hit; }
  const rank = (n: string) => { const s = n.toLowerCase(); return (/best|top/.test(s) ? 3 : 0) + (/hot|popular|trend/.test(s) ? 2 : 0) + (/global|ds/.test(s) ? 1 : 0); };
  return [...available].sort((a, b) => rank(b) - rank(a))[0];
}

const PHONE_CC: Record<string, string> = { BH: "+973", SA: "+966", AE: "+971", KW: "+965", QA: "+974", OM: "+968" };

export const aliexpressDsAdapter: SupplierAdapter = {
  key: "aliexpress_ds",
  name: "AliExpress Dropshipping",
  docsUrl: "https://openservice.aliexpress.com/doc/api.htm",
  accessNote: "يتطلب تطبيقاً من نوع Drop Shipping في AliExpress Open Platform، ثم تفويض حسابك في AliExpress مرة واحدة من هذه الصفحة. ضع رابط الاستدعاء (Callback URL) في إعدادات التطبيق كما يظهر أدناه.",
  defaultMode: "DROPSHIP",
  capabilities: ["getProduct", "placeOrder", "trackOrder", "shippingQuote", "bestSellers"],
  credentialFields: [
    { key: "appKey", label: "App Key", required: true },
    { key: "appSecret", label: "App Secret", secret: true, required: true },
  ],
  configFields: [
    { key: "shipToCountry", label: "دولة الشحن الافتراضية", default: "BH" },
    { key: "shipFromCountry", label: "الشحن من (CN افتراضياً)", default: "CN" },
    { key: "logisticsService", label: "شركة الشحن المفضلة (اختياري)", help: "اتركه فارغاً لاختيار أرخص شحن مع تتبع تلقائياً" },
    { key: "feedName", label: "قائمة المنتجات الرائجة (feed)", default: "", help: "اتركه فارغاً ليختار النظام تلقائياً من القوائم المتاحة لحسابك (aliexpress.ds.feedname.get)" },
    { key: "discoverFeeds", label: "قوائم الاكتشاف التلقائي (مفصولة بفاصلة)", default: "", help: "أسماء قوائم AliExpress الرسمية التي يفحصها وكيل الاكتشاف، مثل: DS bestseller. القوائم المتاحة لحسابك تظهر في aliexpress.ds.feedname.get" },
    { key: "autoPay", label: "الدفع التلقائي للطلب في AliExpress", type: "select", options: ["false", "true"], default: "false", help: "false = يُنشأ الطلب في حسابك بانتظار دفعك له يدوياً (أكثر أماناً). true = يحاول AliExpress خصم المبلغ من وسيلة الدفع المحفوظة." },
  ],
  matchUrl(u) {
    if (!/aliexpress\.(com|us|ru)$|aliexpress\.[a-z.]+$/.test(u.hostname)) return null;
    return u.pathname.match(/\/(?:item|i)\/(\d{6,})\.html/)?.[1] ?? u.searchParams.get("productId")?.match(/^\d{6,}$/)?.[0] ?? null;
  },
  oauth: {
    authorizeUrl(ctx, redirectUri, state) {
      need(ctx, "appKey");
      return `${AUTHORIZE}?${new URLSearchParams({ response_type: "code", force_auth: "true", redirect_uri: redirectUri, state, client_id: ctx.credentials.appKey })}`;
    },
    async exchangeCode(ctx, code) { return tokensFrom(await rest(ctx, "/auth/token/create", { code })); },
    status(ctx) {
      const c = ctx.credentials;
      if (!c.accessToken) return { connected: false, message: "لم يتم التفويض بعد" };
      const exp = Number(c.accessExpiresAt || 0);
      const d = exp ? new Date(exp).toISOString().slice(0, 10) : "?";
      return exp && exp < Date.now() ? { connected: false, message: `انتهى التفويض في ${d}` } : { connected: true, message: `مفوّض${c.account ? ` (${c.account})` : ""} حتى ${d}، ويتجدد تلقائياً` };
    },
  },
  async testConnection(ctx) {
    const r = await call(ctx, "aliexpress.ds.category.get", {});
    const cats = list((r.resp_result as Json | undefined)?.result ?? r.result);
    return { ok: true, message: `تم الاتصال بـ AliExpress Dropshipping API بنجاح${cats.length ? ` (${cats.length} فئة)` : ""}` };
  },
  async getProduct(ctx, id) {
    const country = shipTo(ctx);
    const r = await call(ctx, "aliexpress.ds.product.get", { product_id: id, ship_to_country: country, target_currency: "USD", target_language: "EN" });
    if (r.rsp_code && String(r.rsp_code) !== "200" && !r.result) throw new AdapterError(`AliExpress: ${r.rsp_code} ${r.rsp_msg || ""}`);
    const result = r.result as Json | undefined;
    if (!result || !result.ae_item_base_info_dto) return null;
    const p = normalizeDsProduct(result, id);
    try {
      const f = pickFreight(await freight(ctx, p.externalId, p.variants?.[0]?.externalId, 1, country), ctx.config.logisticsService);
      if (f) { p.shippingCost = f.cost; if (f.days) p.deliveryDaysMax = f.days; }
    } catch { /* shipping quote is optional at import time; it is recomputed at order time */ }
    return p;
  },
  /** Official recommended feed (aliexpress.ds.recommend.feed.get) sorted by sales volume. No keyword search in this API: keyword filters titles client-side. */
  async bestSellers(ctx, p) {
    const country = shipTo(ctx, p.country);
    let feeds: string[] = [];
    try { feeds = await dsFeedNames(ctx); } catch { /* fall back to the configured name */ }
    const feed = chooseFeed(feeds, p.feed || ctx.config.feedName);
    const r = await call(ctx, "aliexpress.ds.recommend.feed.get", {
      feed_name: feed, category_id: p.categoryId, country, target_currency: "USD", target_language: "EN",
      page_no: p.page || 1, page_size: Math.min(p.pageSize || 50, 50), sort: p.sort === "price_asc" ? "priceAsc" : "volumeDesc",
    });
    const res = (r.result || r.resp_result || r) as Json;
    if (res.rsp_code && String(res.rsp_code) !== "200" && !res.products) throw new AdapterError(`AliExpress (${feed}): ${res.rsp_code} ${res.rsp_msg || ""}${feeds.length ? ` — القوائم المتاحة: ${feeds.slice(0, 6).join("، ")}` : ""}`);
    const rows = list<AliProduct>((res.products ?? (res.result as Json | undefined)?.products));
    let items = rows.filter((x) => x && x.product_id).map((x) => {
      const n = normAffiliate(x);
      return { ...n, affiliateUrl: undefined, sourceUrl: n.sourceUrl || `https://www.aliexpress.com/item/${x.product_id}.html` };
    });
    if (p.keyword) { const k = p.keyword.toLowerCase().split(/\s+/).filter(Boolean); items = items.filter((x) => k.some((w) => x.title.toLowerCase().includes(w))); }
    const total = num(res.total_record_count);
    return { items, total, page: p.page || 1, hasMore: total != null ? (p.page || 1) * (p.pageSize || 50) < total : rows.length >= (p.pageSize || 50) };
  },
  async categories(ctx) {
    const r = await call(ctx, "aliexpress.ds.category.get", {});
    const res = ((r.resp_result as Json | undefined)?.result ?? r.result ?? r) as Json;
    const rows = list<Json>(res.categories ?? res);
    return rows.filter((c) => c && c.category_id).map((c) => ({ id: String(c.category_id), name: String(c.category_name || ""), parentId: c.parent_category_id ? String(c.parent_category_id) : undefined }));
  },
  async getProducts(ctx, ids) {
    const out: NormalizedProduct[] = [];
    for (const id of ids) { const p = await this.getProduct!(ctx, id); if (p) out.push(p); }
    return out;
  },
  async placeOrder(ctx, o) {
    const country = (o.shipping.country || shipTo(ctx)).toUpperCase();
    const items = [];
    for (const it of o.items) {
      const f = pickFreight(await freight(ctx, it.externalProductId, it.externalVariantId, it.quantity, country), ctx.config.logisticsService);
      if (!f) throw new AdapterError(`AliExpress: لا توجد طريقة شحن إلى ${country} للمنتج ${it.externalProductId}`);
      items.push({ product_id: Number(it.externalProductId), product_count: it.quantity, ...(it.sku ? { sku_attr: it.sku } : {}), logistics_service_name: f.name, order_memo: `Rawaj ${o.orderNumber}` });
    }
    const s = o.shipping;
    const address = {
      full_name: s.fullName, contact_person: s.fullName, mobile_no: s.phone.replace(/^\+?\d{3}(?=\d{8}$)/, ""), phone_country: PHONE_CC[country] || "", country,
      province: s.province || s.city, city: s.city, address: s.line1, address2: s.line2 || "", zip: s.postalCode || "00000", locale: "en_US",
    };
    const r = await call(ctx, "aliexpress.ds.order.create", {
      param_place_order_request4_open_api_d_t_o: JSON.stringify({ out_order_id: o.orderNumber, logistics_address: address, product_items: items }),
      ds_extend_request: JSON.stringify({ payment: { pay_currency: "USD", try_to_pay: ctx.config.autoPay === "true" ? "true" : "false" }, trade_extra_param: { business_model: "retail" } }),
    });
    const res = (r.result || r) as Json;
    if (res.is_success === false || res.is_success === "false") throw new AdapterError(`AliExpress: ${res.error_code || ""} ${res.error_msg || "تعذر إنشاء الطلب"}`.trim());
    const ids = list<number | string>(res.order_list).map(String);
    if (!ids.length) throw new AdapterError("AliExpress: لم يتم استلام رقم الطلب");
    return { externalOrderId: ids.join(","), status: ctx.config.autoPay === "true" ? "submitted" : "awaiting_payment", raw: res };
  },
  async trackOrder(ctx, externalOrderId) {
    let tracking: string | undefined, carrier: string | undefined, delivered = false, status = "submitted";
    for (const id of externalOrderId.split(",")) {
      const r = await call(ctx, "aliexpress.trade.ds.order.get", { single_order_query: JSON.stringify({ order_id: Number(id) }) });
      const res = (r.result || r) as Json;
      const logi = list<Json>(res.logistics_info_list);
      if (logi[0]?.logistics_no) { tracking = String(logi[0].logistics_no); carrier = String(logi[0].logistics_service || ""); }
      status = String(res.order_status || status);
      delivered = ["FINISH", "WAIT_BUYER_ACCEPT_GOODS"].includes(status) && String(res.logistics_status || "") === "BUYER_ACCEPT_GOODS" || status === "FINISH";
    }
    return { status, trackingNumber: tracking, carrier, delivered, trackingUrl: tracking ? `https://global.cainiao.com/newDetail.htm?mailNoList=${encodeURIComponent(tracking)}` : undefined };
  },
};
