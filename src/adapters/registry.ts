import type { SupplierAdapter, AdapterContext } from "./types";
import { cjAdapter } from "./cjdropshipping";
import { aliexpressAdapter } from "./aliexpress";
import { aliexpressDsAdapter } from "./aliexpress-ds";
import { amazonAdapter } from "./amazon";
import { ebayAdapter } from "./ebay";
import { walmartAdapter } from "./walmart";
import { etsyAdapter } from "./etsy";
import { shopifyAdapter } from "./shopify";
import { feedAdapter } from "./feed";
import { sandboxAdapter } from "./sandbox";

/** Register new adapters here. */
export const ADAPTERS: Record<string, SupplierAdapter> = Object.fromEntries(
  [cjAdapter, aliexpressDsAdapter, aliexpressAdapter, amazonAdapter, ebayAdapter, walmartAdapter, etsyAdapter, shopifyAdapter, feedAdapter, sandboxAdapter].map((a) => [a.key, a]),
);

export function getAdapter(key: string): SupplierAdapter {
  const a = ADAPTERS[key];
  if (!a) throw new Error(`Unknown adapter: ${key}`);
  return a;
}

/** Apply a deeplink template: {url} (encoded), {rawUrl}, {affiliateId}, {subId} */
export function applyDeeplinkTemplate(tpl: string, url: string, affiliateId?: string | null, subId?: string) {
  return tpl.replace(/\{url\}/g, encodeURIComponent(url)).replace(/\{rawUrl\}/g, url)
    .replace(/\{affiliateId\}/g, encodeURIComponent(affiliateId || "")).replace(/\{subId\}/g, encodeURIComponent(subId || ""));
}

/** Build the outbound affiliate URL for an offer; subId lets networks report the click back to us. */
export async function affiliateUrlFor(adapter: SupplierAdapter, ctx: AdapterContext, sourceUrl: string, storedAffiliateUrl?: string | null, subId?: string) {
  if (ctx.config.deeplinkTemplate) return applyDeeplinkTemplate(ctx.config.deeplinkTemplate, sourceUrl, ctx.affiliateId, subId);
  let url = storedAffiliateUrl || (adapter.buildAffiliateUrl ? await adapter.buildAffiliateUrl(ctx, sourceUrl, subId) : sourceUrl);
  if (subId) {
    try {
      const u = new URL(url);
      // Common sub-id parameter names per network
      const param = ctx.config.subIdParam || (adapter.key === "aliexpress" ? "aff_trace_key" : adapter.key === "ebay" ? "customid" : adapter.key === "amazon" ? "ascsubtag" : "subid");
      if (adapter.key !== "aliexpress") u.searchParams.set(param, subId);
      url = u.toString();
    } catch { /* keep url */ }
  }
  return url;
}

/** Find which adapter recognizes a product URL. */
export function detectFromUrl(raw: string): { adapter: SupplierAdapter; externalId: string } | null {
  return detectAllFromUrl(raw)[0] ?? null;
}

/** Every adapter that recognizes the URL (e.g. AliExpress links match both the Dropshipping and Affiliate adapters). */
export function detectAllFromUrl(raw: string): { adapter: SupplierAdapter; externalId: string }[] {
  let u: URL;
  try { u = new URL(raw); } catch { return []; }
  const out: { adapter: SupplierAdapter; externalId: string }[] = [];
  for (const a of Object.values(ADAPTERS)) {
    const id = a.matchUrl?.(u);
    if (id) out.push({ adapter: a, externalId: id });
  }
  return out;
}

/** Platforms without an open product API — handled through the feed adapter + affiliate networks. */
export const FEED_ONLY_PLATFORMS = [
  { name: "Noon", domains: ["noon.com"], network: "Admitad / Arabclicks / noon affiliate" },
  { name: "SHEIN", domains: ["shein.com"], network: "Awin / Admitad / Partnerize" },
  { name: "Temu", domains: ["temu.com"], network: "Temu Affiliate Program" },
  { name: "Banggood", domains: ["banggood.com"], network: "Banggood Affiliate / Admitad (and Banggood Dropshipping API for approved partners)" },
  { name: "Alibaba", domains: ["alibaba.com"], network: "Alibaba.com Affiliate (via Awin/Admitad)" },
];
