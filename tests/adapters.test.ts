import { describe, it, expect } from "vitest";
import { generateKeyPairSync, createVerify } from "node:crypto";
import { aliSign } from "@/adapters/aliexpress";
import { walmartHeaders } from "@/adapters/walmart";
import { parseCsv, mapFeedRow } from "@/adapters/feed";
import { detectFromUrl, applyDeeplinkTemplate } from "@/adapters/registry";
import { sandboxAdapter } from "@/adapters/sandbox";

describe("AliExpress signature", () => {
  it("HMAC-SHA256 over sorted key+value, uppercase hex, excluding sign", () => {
    const s = aliSign({ method: "m", app_key: "k", timestamp: "1", sign: "x" }, "secret");
    expect(s).toMatch(/^[0-9A-F]{64}$/);
    expect(s).toBe(aliSign({ timestamp: "1", app_key: "k", method: "m" }, "secret"));
  });
});

describe("Walmart signature", () => {
  it("produces a verifiable RSA-SHA256 signature", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const h = walmartHeaders("cid", privateKey.export({ type: "pkcs8", format: "pem" }).toString(), "1", "123");
    const v = createVerify("RSA-SHA256"); v.update("cid\n123\n1\n");
    expect(v.verify(publicKey, h["WM_SEC.AUTH_SIGNATURE"], "base64")).toBe(true);
  });
});

describe("feed parsing", () => {
  it("parses quoted CSV with commas/newlines and maps fields", () => {
    const rows = parseCsv('id,title,price,link,image_link,availability\n1,"Phone, 128GB",199.99 USD,https://x.com/1,https://x.com/1.jpg,in stock\n2,"Multi\nline",10,https://x.com/2,,out of stock\n');
    expect(rows).toHaveLength(2);
    const p = mapFeedRow(rows[0])!;
    expect(p.title).toBe("Phone, 128GB"); expect(p.price).toBe(199.99); expect(p.currency).toBe("USD"); expect(p.inStock).toBe(true);
    expect(mapFeedRow(rows[1])!.inStock).toBe(false);
  });
  it("supports custom field maps", () => {
    const p = mapFeedRow({ sku: "A1", name: "X", cost: "5", url: "https://a" }, JSON.stringify({ id: "sku", title: "name", price: "cost" }))!;
    expect(p.externalId).toBe("A1"); expect(p.price).toBe(5);
  });
});

describe("URL detection", () => {
  it.each([
    ["https://www.aliexpress.com/item/1005006123456789.html?spm=x", "aliexpress_ds", "1005006123456789"],
    ["https://www.amazon.ae/Some-Name/dp/B0ABCDEF12/ref=x", "amazon", "B0ABCDEF12"],
    ["https://www.ebay.com/itm/123456789012", "ebay", "v1|123456789012|0"],
    ["https://www.walmart.com/ip/Thing/123456", "walmart", "123456"],
    ["https://www.etsy.com/listing/987654/handmade", "etsy", "987654"],
  ])("%s", (url, key, id) => {
    const r = detectFromUrl(url)!;
    expect(r.adapter.key).toBe(key); expect(r.externalId).toBe(id);
  });
  it("returns null for unknown stores", () => { expect(detectFromUrl("https://www.noon.com/x")).toBeNull(); });
});

describe("affiliate deeplinks", () => {
  it("fills template variables safely", () => {
    expect(applyDeeplinkTemplate("https://n.com/c?u={url}&a={affiliateId}&s={subId}", "https://shop.com/p?id=1&b=2", "me", "abc"))
      .toBe("https://n.com/c?u=https%3A%2F%2Fshop.com%2Fp%3Fid%3D1%26b%3D2&a=me&s=abc");
  });
});

describe("sandbox supplier", () => {
  it("labels every product as demo", async () => {
    const r = await sandboxAdapter.search!({ credentials: {}, config: {} }, { keyword: "" });
    expect(r.items.length).toBeGreaterThan(0);
    for (const p of r.items) { expect(p.title.startsWith("[DEMO]")).toBe(true); expect(p.sourceUrl).toContain("sandbox.rawaj.local"); }
  });
});

import { ebayEnv } from "@/adapters/ebay";
describe("eBay environment", () => {
  it("routes SBX keys to the sandbox and honours an explicit choice", () => {
    expect(ebayEnv({ credentials: { clientId: "RAWAJ-RAWAJ-SBX-f37c716dd-b5434755" }, config: {} })).toBe("sandbox");
    expect(ebayEnv({ credentials: { clientId: "RAWAJ-RAWAJ-PRD-f37c716dd-b5434755" }, config: {} })).toBe("production");
    expect(ebayEnv({ credentials: { clientId: "RAWAJ-RAWAJ-SBX-x" }, config: { environment: "production" } })).toBe("production");
  });
});
