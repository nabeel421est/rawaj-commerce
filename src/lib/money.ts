/** Pure money/currency helpers (no DB) — unit tested. */
export type Rates = Record<string, number>; // 1 USD = rate units

export function round(n: number, decimals = 2) {
  const f = 10 ** decimals;
  return Math.round((n + Number.EPSILON) * f) / f;
}

export function convert(amount: number, from: string, to: string, rates: Rates) {
  if (from === to) return amount;
  const rf = rates[from], rt = rates[to];
  if (!rf || !rt) throw new Error(`Missing FX rate for ${!rf ? from : to}`);
  return (amount / rf) * rt;
}

export const CURRENCY_DECIMALS: Record<string, number> = { BHD: 3, KWD: 3, OMR: 3, SAR: 2, AED: 2, QAR: 2, USD: 2, EUR: 2 };

/** Short English currency labels used across the store (also in Arabic UI), e.g. "BD 6.223". */
export const CURRENCY_LABEL: Record<string, string> = { BHD: "BD", SAR: "SR", AED: "AED", KWD: "KD", QAR: "QR", OMR: "OMR", USD: "$", EUR: "€", GBP: "£" };

export function formatMoney(amount: number, currency: string, _locale = "ar") {
  const d = CURRENCY_DECIMALS[currency] ?? 2;
  const n = Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const label = CURRENCY_LABEL[currency] ?? currency;
  const body = label.length === 1 ? `${label}${n}` : `${label} ${n}`;
  // LTR isolate keeps "BD 6.223" in order inside right-to-left Arabic text.
  return `\u2066${amount < 0 ? "-" : ""}${body}\u2069`;
}

/** Apply psychological rounding, e.g. roundTo=0.99 → 12.99 */
export function applyRounding(price: number, roundTo?: number | null) {
  if (!roundTo || roundTo <= 0 || roundTo >= 1) return price;
  const base = Math.floor(price);
  const candidate = base + roundTo;
  return candidate >= price ? candidate : base + 1 + roundTo;
}
