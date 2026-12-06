import { describe, it, expect } from "vitest";
import { planTranslations } from "@/lib/ai";

describe("planTranslations", () => {
  it("fills empty Arabic fields from English", () => {
    const r = planTranslations({ titleEn: "Smart watch", titleAr: "", descriptionEn: "<p>GPS</p>", descriptionAr: null }, new Set());
    expect(r.toAr).toEqual({ titleAr: "Smart watch", descriptionAr: "<p>GPS</p>" });
    expect(r.toEn).toEqual({});
  });
  it("fills empty English fields from Arabic", () => {
    const r = planTranslations({ titleEn: "x", titleAr: "ساعة", descriptionEn: "", descriptionAr: "<p>وصف</p>" }, new Set(["descriptionAr"]));
    expect(r.toEn).toEqual({ descriptionEn: "<p>وصف</p>" });
    expect(r.toAr).toEqual({});
  });
  it("re-translates the partner of the side that was edited", () => {
    const cur = { titleEn: "New title", titleAr: "عنوان قديم", descriptionEn: "<p>a</p>", descriptionAr: "<p>ب</p>" };
    expect(planTranslations(cur, new Set(["titleEn"])).toAr).toEqual({ titleAr: "New title" });
    expect(planTranslations(cur, new Set(["descriptionAr"])).toEn).toEqual({ descriptionEn: "<p>ب</p>" });
  });
  it("does nothing when both sides were edited or both are filled and unchanged", () => {
    const cur = { titleEn: "A", titleAr: "أ" };
    expect(planTranslations(cur, new Set(["titleEn", "titleAr"]))).toEqual({ toAr: {}, toEn: {} });
    expect(planTranslations(cur, new Set())).toEqual({ toAr: {}, toEn: {} });
  });
  it("ignores image-only descriptions", () => {
    expect(planTranslations({ descriptionEn: '<p><img src="https://x/a.jpg" /></p>', descriptionAr: "" }, new Set()).toAr).toEqual({});
  });
});

import { openAiErrorMessage } from "@/lib/ai";
describe("openAiErrorMessage", () => {
  it("explains common OpenAI failures in Arabic", () => {
    expect(openAiErrorMessage({ status: 401, message: "Incorrect API key" })).toContain("مفتاح OpenAI غير صحيح");
    expect(openAiErrorMessage({ status: 429, code: "insufficient_quota", message: "You exceeded your current quota" })).toContain("رصيد");
    expect(openAiErrorMessage({ status: 404, code: "model_not_found" })).toContain("OPENAI_MODEL");
  });
});

import { vi } from "vitest";
describe("chatJson model fallback", () => {
  it("retries with gpt-4.1-mini when the org isn't verified for gpt-5", async () => {
    vi.resetModules();
    const calls: string[] = [];
    vi.doMock("openai", () => ({ default: class { chat = { completions: { create: async (o: { model: string }) => {
      calls.push(o.model);
      if (o.model.startsWith("gpt-5")) throw Object.assign(new Error("Your organization must be verified to use the model `gpt-5-mini`"), { status: 404 });
      return { choices: [{ message: { content: '{"ok":true}' } }] };
    } } }; } }));
    process.env.OPENAI_API_KEY = "sk-test"; delete process.env.OPENAI_MODEL;
    const { chatJson } = await import("@/lib/ai");
    expect(await chatJson("s", "u")).toEqual({ ok: true });
    expect(await chatJson("s", "u")).toEqual({ ok: true });
    expect(calls).toEqual(["gpt-5-mini", "gpt-4.1-mini", "gpt-4.1-mini"]);
    delete process.env.OPENAI_API_KEY; vi.doUnmock("openai");
  });
});
