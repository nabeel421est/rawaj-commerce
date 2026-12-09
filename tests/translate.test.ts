import { describe, it, expect, vi, beforeEach } from "vitest";
const store: Record<string, unknown> = { "translate.usage": { month: "", chars: 0 }, "translate.monthlyCharLimit": 1000, "translate.provider": "auto" };
vi.mock("@/lib/settings", () => ({
  getSettings: async (keys: string[]) => Object.fromEntries(keys.map((k) => [k, store[k]])),
  setSetting: async (k: string, v: unknown) => { store[k] = v; },
}));
import { pickProvider, protectImages, translateWithProvider } from "@/lib/translate";

describe("translation providers", () => {
  beforeEach(() => { store["translate.usage"] = { month: "", chars: 0 }; process.env.GOOGLE_TRANSLATE_API_KEY = "k"; });
  it("prefers free providers in auto mode and honours an explicit choice", () => {
    expect(pickProvider("auto", ["openai", "azure", "google"])).toBe("google");
    expect(pickProvider("auto", ["openai", "azure"])).toBe("azure");
    expect(pickProvider("openai", ["openai", "google"])).toBe("openai");
    expect(pickProvider("google", ["openai"])).toBe("openai");
    expect(pickProvider("auto", [])).toBeNull();
  });
  it("keeps image tags out of the request and restores them", () => {
    const p = protectImages('<p>Hi</p><p><img src="https://x/a.jpg" alt=""></p>');
    expect(p.text).not.toContain("https://x/a.jpg");
    expect(p.restore(p.text.replace("Hi", "مرحبا"))).toBe('<p>مرحبا</p><p><img src="https://x/a.jpg" alt=""></p>');
  });
  it("translates via Google and counts characters against the monthly cap", async () => {
    const fetchMock = vi.fn(async (_u: string, init: { body: string }) => {
      const b = JSON.parse(init.body) as { q: string[] };
      return new Response(JSON.stringify({ data: { translations: b.q.map((t) => ({ translatedText: `AR:${t}` })) } }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const out = await translateWithProvider("google", { titleAr: "Phone holder", descriptionAr: '<p>Strong</p><img src="https://i/1.jpg">' }, "ar");
    expect(out.titleAr).toBe("AR:Phone holder");
    expect(out.descriptionAr).toContain('<img src="https://i/1.jpg">');
    expect((store["translate.usage"] as { chars: number }).chars).toBeGreaterThan(0);
    await expect(translateWithProvider("google", { titleAr: "x".repeat(2000) }, "ar")).rejects.toThrow(/حد الترجمة/);
  });
});
