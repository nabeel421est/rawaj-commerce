import { db } from "./db";
import { convert, type Rates } from "./money";

let cache: { at: number; rates: Rates } | null = null;

export async function getRates(): Promise<Rates> {
  if (cache && Date.now() - cache.at < 60_000) return cache.rates;
  const rows = await db.currency.findMany();
  const rates: Rates = { USD: 1 };
  for (const r of rows) rates[r.code] = Number(r.rateToUsd);
  cache = { at: Date.now(), rates };
  return rates;
}

export async function toCurrency(amount: number, from: string, to: string) {
  return convert(amount, from, to, await getRates());
}

/**
 * Refresh FX rates from a public source. GCC currencies are pegged to USD,
 * so we only overwrite rates when the provider returns a value.
 */
export async function refreshRates() {
  const url = process.env.FX_API_URL || "https://open.er-api.com/v6/latest/USD";
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`FX provider HTTP ${res.status}`);
  const json = (await res.json()) as { rates?: Record<string, number> };
  if (!json.rates) throw new Error("FX provider returned no rates");
  const rows = await db.currency.findMany();
  let updated = 0;
  for (const r of rows) {
    const v = json.rates[r.code];
    if (v && v > 0) { await db.currency.update({ where: { code: r.code }, data: { rateToUsd: v } }); updated++; }
  }
  cache = null;
  return updated;
}
