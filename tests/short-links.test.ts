import { describe, it, expect } from "vitest";
import { extractUrl, resolveShortLink } from "@/lib/short-links";
import { detectFromUrl } from "@/adapters/registry";

const res = (status: number, headers: Record<string, string> = {}, body = "") => new Response(body, { status, headers });

describe("share text + short links", () => {
  it("extracts the URL from an AliExpress share message", () => {
    expect(extractUrl("AliExpress: لقد وجدت هذا للتو في AliExpress: €2.53 | سماعة https://a.aliexpress.com/_c3FU0k1T")).toBe("https://a.aliexpress.com/_c3FU0k1T");
    expect(extractUrl("no link here")).toBeNull();
  });
  it("follows redirects to the item page", async () => {
    const hops: Record<string, Response> = {
      "https://a.aliexpress.com/_c3NQWlvr": res(302, { location: "https://star.aliexpress.com/share/share.htm?redirectUrl=https%3A%2F%2Fwww.aliexpress.com%2Fitem%2F1005006123456789.html%3Fsrc%3Dios" }),
    };
    const f = (async (u: string) => hops[u] ?? res(404)) as unknown as typeof fetch;
    const out = await resolveShortLink("https://a.aliexpress.com/_c3NQWlvr", f);
    expect(out).toBe("https://www.aliexpress.com/item/1005006123456789.html");
    expect(detectFromUrl(out)?.externalId).toBe("1005006123456789");
  });
  it("reads the product id from an HTML landing page", async () => {
    const f = (async () => res(200, { "content-type": "text/html" }, `<script>location.href="https://m.aliexpress.com/item/1005001111111111.html"</script>`)) as unknown as typeof fetch;
    expect(await resolveShortLink("https://a.aliexpress.com/_x", f)).toBe("https://www.aliexpress.com/item/1005001111111111.html");
  });
  it("never follows redirects to non-retailer hosts", async () => {
    let calls = 0;
    const f = (async () => { calls++; return res(302, { location: "http://169.254.169.254/latest/meta-data" }); }) as unknown as typeof fetch;
    await resolveShortLink("https://amzn.to/abc", f);
    expect(calls).toBe(1);
  });
  it("matches productId query on AliExpress", () => {
    expect(detectFromUrl("https://m.aliexpress.com/p/detail.html?productId=1005009999999999")?.externalId).toBe("1005009999999999");
  });
});
