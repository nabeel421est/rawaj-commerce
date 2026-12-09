import { applyRounding, round } from "./money";

/** Pure pricing engine for dropship offers. All amounts in USD. Unit tested. */
export type MarginRule = { marginType: "percent" | "fixed" | string; marginValue: number; roundTo?: number | null };
export type PricingInput = {
  costUsd: number;
  shippingUsd: number;
  rule: MarginRule;
  minProfitUsd: number;
  paymentFeePercent: number;
  paymentFeeFixedUsd: number;
  includeShippingInPrice: boolean;
  manualSalePriceUsd?: number | null;
};

export type PricingResult = { salePriceUsd: number; shippingChargeUsd: number; estProfitUsd: number; estFeesUsd: number };

export function computeSalePrice(i: PricingInput): PricingResult {
  const landed = i.costUsd + (i.includeShippingInPrice ? i.shippingUsd : 0);
  let price: number;
  if (i.manualSalePriceUsd && i.manualSalePriceUsd > 0) {
    price = i.manualSalePriceUsd;
  } else {
    const margin = i.rule.marginType === "fixed" ? i.rule.marginValue : landed * (i.rule.marginValue / 100);
    // Gross-up so payment fees (including the fee charged on a separate shipping line) don't eat the margin:
    // price = (landed + margin + fixedFee + shippingCharge*pct) / (1 - pct)
    const pct = i.paymentFeePercent / 100;
    const shipFee = i.includeShippingInPrice ? 0 : i.shippingUsd * pct;
    price = (landed + Math.max(margin, i.minProfitUsd) + i.paymentFeeFixedUsd + shipFee) / (1 - pct);
    price = applyRounding(price, i.rule.roundTo ?? null);
  }
  const shippingCharge = i.includeShippingInPrice ? 0 : i.shippingUsd;
  const fees = (price + shippingCharge) * (i.paymentFeePercent / 100) + i.paymentFeeFixedUsd;
  const profit = price + shippingCharge - i.costUsd - i.shippingUsd - fees;
  return { salePriceUsd: round(price), shippingChargeUsd: round(shippingCharge), estProfitUsd: round(profit), estFeesUsd: round(fees) };
}

/** Tax: when prices include VAT, tax is extracted; otherwise added. */
export function computeTax(amount: number, vatRate: number, inclusive: boolean) {
  if (!vatRate) return { net: amount, tax: 0, gross: amount };
  if (inclusive) { const net = amount / (1 + vatRate / 100); return { net, tax: amount - net, gross: amount }; }
  const tax = amount * (vatRate / 100);
  return { net: amount, tax, gross: amount + tax };
}

/** Pick the most specific active rule. */
export function pickRule<T extends { supplierId: string | null; categoryId: string | null; minCost: number | null; maxCost: number | null; priority: number }>(
  rules: T[], ctx: { supplierId: string; categoryId?: string | null; costUsd: number },
): T | null {
  const matches = rules.filter((r) =>
    (!r.supplierId || r.supplierId === ctx.supplierId) &&
    (!r.categoryId || r.categoryId === ctx.categoryId) &&
    (r.minCost == null || ctx.costUsd >= r.minCost) &&
    (r.maxCost == null || ctx.costUsd <= r.maxCost));
  const score = (r: T) => r.priority * 10 + (r.supplierId ? 2 : 0) + (r.categoryId ? 1 : 0);
  return matches.sort((a, b) => score(b) - score(a))[0] ?? null;
}
