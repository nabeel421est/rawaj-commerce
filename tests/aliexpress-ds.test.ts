import { describe, it, expect, vi, afterEach } from "vitest";
import { createHmac } from "node:crypto";
import { aliSign } from "@/adapters/aliexpress";
import { aliexpressDsAdapter, skuAttr, normalizeDsProduct, pickFreight, list } from "@/adapters/aliexpress-ds";
import { detectAllFromUrl } from "@/adapters/registry";
import type { AdapterContext } from "@/adapters/types";

process.env.AUTH_SECRET ||= "x".repeat(40);

const ctx = (extra: Record<string, string> = {}, config: Record<string, string> = {}): AdapterContext => ({
  credentials: { appKey: "564060", appSecret: "sec", accessToken: "tok", refreshToken: "ref", accessExpiresAt: String(Date.now() + 20 * 86400_000), refreshExpiresAt: String(Date.now() + 50 * 86400_000), ...extra },
  config,
});

const product = {
  ae_item_base_info_dto: { product_id: 1005006123456789, subject: "Phone holder", currency_code: "USD", avg_evaluation_rating: "4.8", evaluation_count: "120", mobile_detail: "<p>desc</p>" },
  ae_multimedia_info_dto: { image_urls: "https://ae01.alicdn.com/a.jpg;https://ae01.alicdn.com/b.jpg" },
  ae_store_info: { store_name: "Good Store" },
  logistics_info_dto: { delivery_time: 12, ship_to_country: "BH" },
  ae_item_properties: { ae_item_property: [{ attr_name: "Material", attr_value: "ABS" }] },
  ae_item_sku_info_dtos: { ae_item_sku_info_d_t_o: [
    { sku_id: "12000036", offer_sale_price: "3.50", sku_available_stock: 40, currency_code: "USD",
      ae_sku_property_dtos: { ae_sku_property_d_t_o: [{ sku_property_id: 14, sku_property_name: "Color", sku_property_value: "black", property_value_id: 193, property_value_definition_name: "Black" }] } },
    { sku_id: "12000037", offer_sale_price: "3.20", sku_available_stock: 0, currency_code: "USD",
      ae_sku_property_dtos: { ae_sku_property_d_t_o: [{ sku_property_id: 14, sku_property_name: "Color", sku_property_value: "white", property_value_id: 29 }] } },
  ] },
};

describe("AliExpress Dropshipping adapter", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("signs /rest system calls with the API path prefix", () => {
    const p = { app_key: "k", code: "c", sign_method: "sha256", timestamp: "1" };
    const expected = createHmac("sha256", "s").update("/auth/token/create" + "app_keykcodecsign_methodsha256timestamp1").digest("hex").toUpperCase();
    expect(aliSign(p, "s", "/auth/token/create")).toBe(expected);
  });

  it("unwraps AliExpress list envelopes", () => {
    expect(list({ number: [1, 2] })).toEqual([1, 2]);
    expect(list([3])).toEqual([3]);
    expect(list(undefined)).toEqual([]);
  });

  it("builds sku_attr in the format the order API expects", () => {
    expect(skuAttr([{ sku_property_id: 14, property_value_id: 350853, property_value_definition_name: "Black" }, { sku_property_id: 5, property_value_id: 361386 }])).toBe("14:350853#Black;5:361386");
  });

  it("normalizes a ds.product.get result (variants, stock, images, price)", () => {
    const p = normalizeDsProduct(product, "1005006123456789");
    expect(p.title).toBe("Phone holder");
    expect(p.images).toHaveLength(2);
    expect(p.price).toBe(3.2);
    expect(p.stock).toBe(40);
    expect(p.variants?.[0]).toMatchObject({ externalId: "12000036", sku: "14:193#Black", options: { Color: "Black" }, price: 3.5, stock: 40 });
    expect(p.specs).toEqual({ Material: "ABS" });
    expect(p.sourceUrl).toBe("https://www.aliexpress.com/item/1005006123456789.html");
  });

  it("picks the cheapest tracked shipping (or the preferred one)", () => {
    const opts = [
      { service_name: "CAINIAO_SUPER_ECONOMY", freight: { amount: "0.5" }, tracking_available: "false" },
      { service_name: "CAINIAO_STANDARD", freight: { amount: "2.1" }, tracking_available: "true", estimated_delivery_time: "15" },
      { service_name: "AE_EXPRESS", freight: { amount: "1.9" }, tracking_available: "true" },
    ];
    expect(pickFreight(opts)?.name).toBe("AE_EXPRESS");
    expect(pickFreight(opts, "CAINIAO_STANDARD")).toEqual({ name: "CAINIAO_STANDARD", cost: 2.1, days: 15 });
  });

  it("matches AliExpress links for both the Dropshipping and Affiliate adapters (Dropshipping first)", () => {
    expect(detectAllFromUrl("https://www.aliexpress.com/item/1005006123456789.html").map((h) => h.adapter.key)).toEqual(["aliexpress_ds", "aliexpress"]);
  });

  it("refuses to call the API before the account is authorized", async () => {
    await expect(aliexpressDsAdapter.testConnection(ctx({ accessToken: "" }))).rejects.toThrow(/تفويض/);
  });

  it("builds the authorize URL with the app key and state", () => {
    const u = new URL(aliexpressDsAdapter.oauth!.authorizeUrl(ctx(), "https://shop.example/api/v1/oauth/callback", "st"));
    expect(u.origin + u.pathname).toBe("https://api-sg.aliexpress.com/oauth/authorize");
    expect(u.searchParams.get("client_id")).toBe("564060");
    expect(u.searchParams.get("state")).toBe("st");
  });

  it("places an order: quotes shipping, sends address + sku_attr, does not auto-pay by default", async () => {
    const calls: Record<string, string>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const p = Object.fromEntries(new URLSearchParams(String(init.body)));
      calls.push(p);
      const body = p.method === "aliexpress.logistics.buyer.freight.calculate"
        ? { aliexpress_logistics_buyer_freight_calculate_response: { result: { success: true, aeop_freight_calculate_result_for_buyer_d_t_o_list: { aeop_freight_calculate_result_for_buyer_dto: [{ service_name: "AE_EXPRESS", freight: { amount: "1.9" }, tracking_available: "true" }] } } } }
        : { aliexpress_ds_order_create_response: { result: { is_success: true, order_list: { number: [8190000000001] } } } };
      return new Response(JSON.stringify(body), { status: 200 });
    }));
    const r = await aliexpressDsAdapter.placeOrder!(ctx(), {
      orderNumber: "RW-1001", shipping: { fullName: "Ali Hasan", phone: "+97333334444", country: "BH", city: "Manama", line1: "Road 123, Block 456" },
      items: [{ externalProductId: "1005006123456789", externalVariantId: "12000036", sku: "14:193#Black", quantity: 2 }],
    });
    expect(r).toMatchObject({ externalOrderId: "8190000000001", status: "awaiting_payment" });
    const order = calls.find((c) => c.method === "aliexpress.ds.order.create")!;
    expect(order.session).toBe("tok");
    expect(order.sign).toBe(aliSign(Object.fromEntries(Object.entries(order).filter(([k]) => k !== "sign")), "sec"));
    const dto = JSON.parse(order.param_place_order_request4_open_api_d_t_o);
    expect(dto.product_items[0]).toMatchObject({ product_id: 1005006123456789, product_count: 2, sku_attr: "14:193#Black", logistics_service_name: "AE_EXPRESS" });
    expect(dto.logistics_address).toMatchObject({ country: "BH", phone_country: "+973", mobile_no: "33334444", city: "Manama" });
    expect(JSON.parse(order.ds_extend_request).payment.try_to_pay).toBe("false");
  });

  it("refreshes the token when it is about to expire and saves it", async () => {
    const saved: Record<string, string>[] = [];
    const c = ctx({ accessExpiresAt: String(Date.now() + 86400_000) });
    c.saveCredentials = async (p) => { saved.push(p); Object.assign(c.credentials, p); };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (String(url).includes("/rest/auth/token/refresh")) return new Response(JSON.stringify({ code: "0", access_token: "new", refresh_token: "ref2", expire_time: Date.now() + 30 * 86400_000, refresh_token_valid_time: Date.now() + 60 * 86400_000 }), { status: 200 });
      return new Response(JSON.stringify({ aliexpress_ds_category_get_response: { resp_result: { result: { categories: { category: [{ category_id: 1 }] } } } } }), { status: 200 });
    }));
    const r = await aliexpressDsAdapter.testConnection(c);
    expect(r.ok).toBe(true);
    expect(saved[0].accessToken).toBe("new");
  });
});

describe("OAuth state", () => {
  it("round-trips and rejects tampering", async () => {
    const { makeState, readState } = await import("@/lib/oauth-state");
    const s = makeState("sup1", "user1");
    expect(readState(s)).toEqual({ supplierId: "sup1", userId: "user1" });
    expect(readState(s.replace(/.$/, (c) => (c === "A" ? "B" : "A")))).toBeNull();
    expect(readState("garbage")).toBeNull();
  });
});

describe("AliExpress DS feeds and categories", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("reads the best-seller feed with category and sales volume, and the category tree", async () => {
    const calls: Record<string, string>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const p = Object.fromEntries(new URLSearchParams(String(init.body)));
      calls.push(p);
      const body = p.method === "aliexpress.ds.feedname.get"
        ? { aliexpress_ds_feedname_get_response: { resp_result: { result: { promos: { promo: [{ promo_name: "DS_NewArrivals" }, { promo_name: "DS_Global_Topsellers" }] } } } } }
        : p.method === "aliexpress.ds.category.get"
        ? { aliexpress_ds_category_get_response: { resp_result: { result: { categories: { category: [{ category_id: 44, category_name: "Consumer Electronics" }, { category_id: 100006664, category_name: "Pet Products", parent_category_id: 15 }] } } } } }
        : { aliexpress_ds_recommend_feed_get_response: { result: { total_record_count: 2, products: { traffic_product_d_t_o: [
            { product_id: 1, product_title: "USB Cable", product_main_image_url: "https://a/1.jpg", target_sale_price: "1.99", target_sale_price_currency: "USD", lastest_volume: 5000, product_detail_url: "https://www.aliexpress.com/item/1.html" },
            { product_id: 2, product_title: "Earbuds", product_main_image_url: "https://a/2.jpg", target_sale_price: "7.50", target_sale_price_currency: "USD", lastest_volume: 900, product_detail_url: "https://www.aliexpress.com/item/2.html" },
          ] } } } };
      return new Response(JSON.stringify(body), { status: 200 });
    }));
    const r = await aliexpressDsAdapter.bestSellers!(ctx(), { categoryId: "44", pageSize: 50 });
    const feedCall = calls.find((c) => c.method === "aliexpress.ds.recommend.feed.get")!;
    expect(feedCall.feed_name).toBe("DS_Global_Topsellers");
    expect(feedCall.category_id).toBe("44");
    expect(feedCall.sort).toBe("volumeDesc");
    expect(r.items.map((i) => [i.title, i.price, i.salesVolume])).toEqual([["USB Cable", 1.99, 5000], ["Earbuds", 7.5, 900]]);
    const cats = await aliexpressDsAdapter.categories!(ctx());
    expect(cats.find((c) => c.name === "Pet Products")?.id).toBe("100006664");
  });
});
