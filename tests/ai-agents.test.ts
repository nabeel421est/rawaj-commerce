import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/db", () => ({ db: {} }));
import { growthPerDay, demandScore, newArrivalScore, gulfSuitable } from "@/lib/ai-agents";
import { normalizeTerm } from "@/lib/text";

describe("ai agents helpers", () => {
  it("normalizes search terms", () => {
    expect(normalizeTerm("  Smart-Watch!!  ")).toBe("smart watch");
    expect(normalizeTerm("عطر  عود؟")).toBe("عطر عود");
  });
  it("computes growth per day only when measurable", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    expect(growthPerDay(undefined, { volume: 10, at: now })).toBeNull();
    expect(growthPerDay({ volume: null, at: new Date("2026-12-05T12:00:00Z") }, { volume: 10, at: now })).toBeNull();
    expect(growthPerDay({ volume: 100, at: new Date("2026-12-06T11:00:00Z") }, { volume: 120, at: now })).toBeNull();
    expect(growthPerDay({ volume: 100, at: new Date("2026-12-04T12:00:00Z") }, { volume: 160, at: now })).toBe(30);
  });
  it("scores demand higher for volume, growth and margin", () => {
    const base = demandScore({ volume: 100, rating: 4.5, marginPct: 25 });
    expect(demandScore({ volume: 10000, rating: 4.5, marginPct: 25 })).toBeGreaterThan(base);
    expect(demandScore({ volume: 100, growth: 50, rating: 4.5, marginPct: 25 })).toBeGreaterThan(base);
    expect(demandScore({})).toBe(0);
  });
  it("weights carts and sales above views for new arrivals", () => {
    const z = { views: 0, wishlists: 0, carts: 0, clicks: 0, sales: 0, searchHits: 0 };
    expect(newArrivalScore({ ...z, carts: 1 })).toBeGreaterThan(newArrivalScore({ ...z, views: 5 }));
    expect(newArrivalScore({ ...z, sales: 1 })).toBeGreaterThan(newArrivalScore({ ...z, carts: 1 }));
  });
  it("filters products unsuitable for the Gulf", () => {
    expect(gulfSuitable("Stainless Wine Glass Set")).toBe(false);
    expect(gulfSuitable("Oud Perfume Burner")).toBe(true);
  });
});
