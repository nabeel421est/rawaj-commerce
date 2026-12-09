import { describe, it, expect } from "vitest";
import { computeSalePrice, computeTax, pickRule } from "@/lib/pricing";
import { convert, applyRounding, round } from "@/lib/money";

const base = { shippingUsd: 5, minProfitUsd: 3, paymentFeePercent: 3, paymentFeeFixedUsd: 0.3, includeShippingInPrice: false };

describe("pricing engine", () => {
  it("adds percent margin and grosses up for payment fees", () => {
    const r = computeSalePrice({ ...base, costUsd: 20, rule: { marginType: "percent", marginValue: 50 } });
    // (20 + 10 + 0.3 + 5*0.03) / 0.97 = 31.39 — fee on the shipping line is grossed up too
    expect(r.salePriceUsd).toBeCloseTo(31.39, 2);
    expect(r.shippingChargeUsd).toBe(5);
    expect(r.estProfitUsd).toBeCloseTo(10, 1); // full margin preserved after all fees
  });
  it("enforces minimum profit on cheap items", () => {
    const r = computeSalePrice({ ...base, costUsd: 2, rule: { marginType: "percent", marginValue: 10 } });
    expect(r.estProfitUsd).toBeGreaterThanOrEqual(2.99);
  });
  it("fixed margin and shipping included in price", () => {
    const r = computeSalePrice({ ...base, costUsd: 10, includeShippingInPrice: true, rule: { marginType: "fixed", marginValue: 8 } });
    expect(r.shippingChargeUsd).toBe(0);
    expect(r.salePriceUsd).toBeCloseTo((10 + 5 + 8 + 0.3) / 0.97, 2);
  });
  it("manual sale price overrides rules", () => {
    expect(computeSalePrice({ ...base, costUsd: 10, manualSalePriceUsd: 49.99, rule: { marginType: "percent", marginValue: 90 } }).salePriceUsd).toBe(49.99);
  });
  it("psychological rounding", () => {
    expect(applyRounding(12.3, 0.99)).toBe(12.99);
    expect(applyRounding(12.995, 0.99)).toBe(13.99);
    expect(applyRounding(12.3, null)).toBe(12.3);
  });
  it("VAT inclusive vs exclusive", () => {
    expect(round(computeTax(110, 10, true).tax, 2)).toBe(10);
    expect(computeTax(100, 10, false).gross).toBe(110);
    expect(computeTax(100, 0, false).tax).toBe(0);
  });
  it("picks most specific rule", () => {
    const rules = [
      { id: "a", supplierId: null, categoryId: null, minCost: null, maxCost: null, priority: 0 },
      { id: "b", supplierId: "s1", categoryId: null, minCost: null, maxCost: null, priority: 0 },
      { id: "c", supplierId: null, categoryId: null, minCost: null, maxCost: 10, priority: 1 },
    ];
    expect(pickRule(rules, { supplierId: "s1", costUsd: 50 })!.id).toBe("b");
    expect(pickRule(rules, { supplierId: "s1", costUsd: 5 })!.id).toBe("c");
    expect(pickRule(rules, { supplierId: "x", costUsd: 50 })!.id).toBe("a");
  });
});

describe("currency", () => {
  const rates = { USD: 1, BHD: 0.376, SAR: 3.75 };
  it("converts through USD", () => {
    expect(convert(100, "USD", "BHD", rates)).toBeCloseTo(37.6);
    expect(convert(37.6, "BHD", "SAR", rates)).toBeCloseTo(375);
  });
  it("throws on unknown currency", () => { expect(() => convert(1, "USD", "XXX", rates)).toThrow(); });
});
