import "server-only";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import { getSettings } from "./settings";

export async function visitorId() {
  return (await cookies()).get("rw_vid")?.value || (await headers()).get("x-rw-vid") || "anon";
}

/** Customer preferences: country + currency from cookie, else geo header (CDN), else store default. */
export async function prefs() {
  const c = await cookies();
  const h = await headers();
  const s = await getSettings(["store.defaultCountry", "store.defaultCurrency"]);
  const geo = (h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || h.get("cloudfront-viewer-country") || "").toUpperCase();
  let country = c.get("rw_country")?.value || geo || s["store.defaultCountry"];
  const countryRow = await db.country.findUnique({ where: { code: country } });
  if (!countryRow?.isActive) country = s["store.defaultCountry"];
  let currency = c.get("rw_currency")?.value || countryRow?.currency || s["store.defaultCurrency"];
  const cur = await db.currency.findUnique({ where: { code: currency } });
  if (!cur?.isActive) currency = s["store.defaultCurrency"];
  return { country, currency };
}
