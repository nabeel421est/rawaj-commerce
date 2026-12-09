import { describe, it, expect } from "vitest";
import { normalizeSupplierDescription as n } from "@/lib/supplier-description";

describe("normalizeSupplierDescription", () => {
  it("converts AliExpress moduleList JSON to HTML", () => {
    const raw = JSON.stringify({ version: "2.0.0", moduleList: [
      { type: "text", data: { content: "Features:", style: {} } },
      { type: "text", data: { content: "1. <b>Fast</b> & safe" } },
      { type: "image", data: { url: "https://ae-pic-a1.aliexpress-media.com/kf/a.jpg", style: { width: 980 } } },
      { type: "image", data: { url: "javascript:alert(1)" } },
    ] });
    const html = n(raw);
    expect(html).toContain("<p>Features:</p>");
    expect(html).toContain("<p>1. &lt;b&gt;Fast&lt;/b&gt; &amp; safe</p>");
    expect(html).toContain('<img src="https://ae-pic-a1.aliexpress-media.com/kf/a.jpg"');
    expect(html).not.toContain("javascript");
    expect(html).not.toContain("moduleList");
  });
  it("leaves normal HTML and broken JSON untouched", () => {
    expect(n("<p>Hello</p>")).toBe("<p>Hello</p>");
    expect(n('{"moduleList": [')).toBe('{"moduleList": [');
    expect(n(undefined)).toBe("");
  });
});
