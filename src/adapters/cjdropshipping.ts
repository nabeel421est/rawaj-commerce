import { http, num, need, cachedToken } from "./http";
import { AdapterError, type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

// Docs: https://developers.cjdropshipping.com/en/api/api2/api/auth.html
const BASE = "https://developers.cjdropshipping.com/api2.0/v1";
type CjResp<T> = { code: number; result: boolean; message: string; data: T; success?: boolean };

async function token(ctx: AdapterContext) {
  need(ctx, "apiKey");
  return cachedToken(`cj:${ctx.credentials.apiKey.slice(-8)}`, async () => {
    const r = await http<CjResp<{ accessToken: string; accessTokenExpiryDate: string }>>(`${BASE}/authentication/getAccessToken`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey: ctx.credentials.apiKey }),
    });
    if (!r.result || !r.data?.accessToken) throw new AdapterError(`CJ auth: ${r.message}`);
    const exp = Math.max(3600, (new Date(r.data.accessTokenExpiryDate).getTime() - Date.now()) / 1000);
    return { token: r.data.accessToken, expiresIn: exp };
  });
}

async function cj<T>(ctx: AdapterContext, path: string, init: RequestInit = {}) {
  const r = await http<CjResp<T>>(`${BASE}${path}`, {
    ...init, headers: { "Content-Type": "application/json", "CJ-Access-Token": await token(ctx), ...(init.headers || {}) },
  });
  if (r.code !== 200 || r.result === false) throw new AdapterError(`CJ: ${r.message}`, r.code === 429 || r.code >= 1600000);
  return r.data;
}

type CjListItem = { id: string; nameEn: string; sku?: string; bigImage: string; sellPrice: string | number; nowPrice?: string | number; discountPrice?: string | number; listedNum?: number; threeCategoryName?: string; warehouseInventoryNum?: number; totalVerifiedInventory?: number; deliveryCycle?: string; supplierName?: string };
type CjDetail = { pid: string; productNameEn: string; productSku: string; bigImage: string; productImageSet?: string[] | string; description?: string; sellPrice: string | number; categoryName?: string; supplierName?: string; productWeight?: number; productKeyEn?: string;
  variants?: { vid: string; variantNameEn?: string; variantSku?: string; variantKey?: string; variantImage?: string; variantSellPrice?: number | string; inventories?: { countryCode: string; totalInventory: number }[] }[] };

function fromList(p: CjListItem): NormalizedProduct {
  const price = num(p.nowPrice) ?? num(p.sellPrice) ?? 0;
  const stock = p.totalVerifiedInventory ?? p.warehouseInventoryNum;
  return {
    externalId: p.id, title: p.nameEn, images: [p.bigImage].filter(Boolean), price, listPrice: num(p.sellPrice), currency: "USD",
    category: p.threeCategoryName, stock, inStock: stock == null ? true : stock > 0, sellerName: p.supplierName || "CJdropshipping",
    sourceUrl: `https://cjdropshipping.com/product/-p-${p.id}.html`, raw: p,
  };
}

function fromDetail(p: CjDetail): NormalizedProduct {
  const imgs = Array.isArray(p.productImageSet) ? p.productImageSet : typeof p.productImageSet === "string" ? safeParse(p.productImageSet) : [];
  const variants = (p.variants || []).map((v) => {
    const stock = (v.inventories || []).reduce((s, i) => s + (i.totalInventory || 0), 0);
    const keys = (p.productKeyEn || "").split("-").map((s) => s.trim()).filter(Boolean);
    const vals = (v.variantKey || "").split("-").map((s) => s.trim());
    const options: Record<string, string> = {};
    if (keys.length && keys.length === vals.length) keys.forEach((k, i) => (options[k] = vals[i]));
    else if (v.variantKey) options["Option"] = v.variantKey;
    return { externalId: v.vid, sku: v.variantSku, options, image: v.variantImage, price: num(v.variantSellPrice), stock };
  });
  const stock = variants.length ? variants.reduce((s, v) => s + (v.stock || 0), 0) : undefined;
  const prices = variants.map((v) => v.price).filter((x): x is number => !!x);
  return {
    externalId: p.pid, title: p.productNameEn, description: p.description, images: [p.bigImage, ...imgs].filter((x, i, a) => x && a.indexOf(x) === i),
    price: prices.length ? Math.min(...prices) : num(p.sellPrice) ?? 0, currency: "USD", category: p.categoryName, stock, inStock: stock == null ? true : stock > 0,
    sellerName: p.supplierName || "CJdropshipping", sourceUrl: `https://cjdropshipping.com/product/-p-${p.pid}.html`, variants,
    specs: p.productWeight ? { "Weight (g)": String(p.productWeight) } : undefined, raw: p,
  };
}
function safeParse(s: string): string[] { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return s.split(",").filter(Boolean); } }

export const cjAdapter: SupplierAdapter = {
  key: "cjdropshipping",
  name: "CJdropshipping",
  docsUrl: "https://developers.cjdropshipping.com/",
  accessNote: "يتطلب حساب CJ وإنشاء API Key من لوحة المطور. يدعم البحث والاستيراد وإرسال الطلبات وتتبعها.",
  defaultMode: "DROPSHIP",
  capabilities: ["searchKeyword", "searchCategory", "getProduct", "placeOrder", "trackOrder", "bestSellers"],
  credentialFields: [{ key: "apiKey", label: "CJ API Key", secret: true, required: true }],
  configFields: [{ key: "logisticName", label: "شركة الشحن الافتراضية (logisticName)", default: "CJPacket Ordinary" }, { key: "fromCountryCode", label: "دولة الشحن (fromCountryCode)", default: "CN" }],
  matchUrl(u) {
    if (!/cjdropshipping\.com$/.test(u.hostname)) return null;
    return u.pathname.match(/-p-([A-Za-z0-9-]+)\.html/)?.[1] ?? u.searchParams.get("pid");
  },
  async testConnection(ctx) {
    await token(ctx);
    await cj(ctx, "/product/listV2?page=1&size=1");
    return { ok: true, message: "تم الاتصال بـ CJdropshipping بنجاح" };
  },
  async search(ctx, p) {
    const q = new URLSearchParams({ page: String(p.page || 1), size: String(Math.min(p.pageSize || 20, 100)), features: "enable_category" });
    if (p.keyword) q.set("keyWord", p.keyword);
    if (p.categoryId) q.set("categoryId", p.categoryId);
    if (p.country) q.set("countryCode", p.country);
    if (p.sort === "orders") { q.set("orderBy", "1"); q.set("sort", "desc"); }
    const d = await cj<{ totalRecords: number; pageNumber: number; totalPages: number; content: { productList: CjListItem[] }[] }>(ctx, `/product/listV2?${q}`);
    const items = (d.content || []).flatMap((c) => c.productList || []).map(fromList);
    return { items, total: d.totalRecords, page: d.pageNumber, hasMore: d.pageNumber < d.totalPages };
  },
  bestSellers(ctx, p) { return this.search!(ctx, { ...p, sort: "orders" }); },
  async getProduct(ctx, id) {
    const d = await cj<CjDetail | null>(ctx, `/product/query?pid=${encodeURIComponent(id)}`);
    return d ? fromDetail(d) : null;
  },
  async listCategories(ctx) {
    const d = await cj<{ categoryFirstName: string; categoryFirstList: { categorySecondName: string; categorySecondList: { categoryId: string; categoryName: string }[] }[] }[]>(ctx, "/product/getCategory");
    return d.flatMap((a) => a.categoryFirstList.flatMap((b) => b.categorySecondList.map((c) => ({ id: c.categoryId, name: `${a.categoryFirstName} > ${b.categorySecondName} > ${c.categoryName}` }))));
  },
  async placeOrder(ctx, o) {
    const d = await cj<{ orderId: string; orderNum?: string; orderAmount?: number; productAmount?: number; postageAmount?: number }>(ctx, "/shopping/order/createOrderV2", {
      method: "POST",
      body: JSON.stringify({
        orderNumber: o.orderNumber, shippingCountryCode: o.shipping.country, shippingCountry: o.shipping.country, shippingProvince: o.shipping.province || o.shipping.city,
        shippingCity: o.shipping.city, shippingAddress: o.shipping.line1, shippingAddress2: o.shipping.line2, shippingZip: o.shipping.postalCode,
        shippingCustomerName: o.shipping.fullName, shippingPhone: o.shipping.phone, email: o.shipping.email,
        logisticName: o.shippingMethod || ctx.config.logisticName || "CJPacket Ordinary", fromCountryCode: ctx.config.fromCountryCode || "CN",
        products: o.items.map((i) => ({ vid: i.externalVariantId, sku: i.sku, quantity: i.quantity })),
      }),
    });
    return { externalOrderId: d.orderId, status: "submitted", costUsd: d.orderAmount, raw: d };
  },
  async trackOrder(ctx, id) {
    const d = await cj<{ orderStatus: string; trackNumber?: string; logisticName?: string }>(ctx, `/shopping/order/getOrderDetail?orderId=${encodeURIComponent(id)}`);
    return { status: d.orderStatus, trackingNumber: d.trackNumber, carrier: d.logisticName, delivered: /DELIVERED|FINISHED/i.test(d.orderStatus),
      trackingUrl: d.trackNumber ? `https://cjpacket.com/?trackingNumber=${encodeURIComponent(d.trackNumber)}` : undefined };
  },
};
