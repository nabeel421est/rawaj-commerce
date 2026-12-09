/**
 * Helpers for links that people paste from mobile apps:
 *  - share text such as "AliExpress: I just found this ... https://a.aliexpress.com/_xxx" → the URL inside it
 *  - short links (a.aliexpress.com, amzn.to, ebay.us ...) → the full product URL
 *
 * Only redirects of known retailer hosts are followed (no arbitrary fetches → no SSRF),
 * and nothing is scraped: the final URL is only used to read the product id, which is
 * then looked up through the supplier's official API.
 */

const RETAIL_HOST = /(^|\.)(aliexpress\.(com|us|ru)|aliexpress\.[a-z.]+|amazon\.[a-z.]+|amzn\.(to|eu|asia)|a\.co|ebay\.[a-z.]+|ebay\.us|etsy\.(com|me)|walmart\.com|walmrt\.us|cjdropshipping\.com)$/i;
const SHORT_HOST = /^(a\.aliexpress\.com|s\.click\.aliexpress\.com|click\.aliexpress\.com|star\.aliexpress\.com|amzn\.(to|eu|asia)|a\.co|ebay\.us|etsy\.me|walmrt\.us)$/i;

/** Returns the first http(s) URL found in free text (share messages), or null. */
export function extractUrl(text: string): string | null {
  const m = String(text || "").match(/https?:\/\/[^\s<>"'،]+/i);
  if (!m) return null;
  const url = m[0].replace(/[).,;!?…»]+$/u, "");
  try { return new URL(url).toString(); } catch { return null; }
}

export const isShortLink = (u: URL) => SHORT_HOST.test(u.hostname);

/** Pulls a product URL out of a redirect target / page (AliExpress share pages carry it in a query param or the HTML). */
function productUrlFrom(text: string): string | null {
  const s = (() => { try { return decodeURIComponent(text); } catch { return text; } })();
  const ali = s.match(/aliexpress\.[a-z.]+\/(?:item|i)\/(\d{6,})\.html/i)?.[1] || s.match(/[?&](?:productIds?|itemId|item_id)=(\d{6,})/i)?.[1];
  if (ali) return `https://www.aliexpress.com/item/${ali}.html`;
  const amz = s.match(/https?:\/\/(?:www\.)?amazon\.[a-z.]+\/(?:[^\s"']*?\/)?(?:dp|gp\/product|gp\/aw\/d)\/[A-Z0-9]{10}/i)?.[0];
  if (amz) return amz;
  const ebay = s.match(/https?:\/\/(?:www\.)?ebay\.[a-z.]+\/itm\/(?:[^/\s"']+\/)?\d{9,}/i)?.[0];
  if (ebay) return ebay;
  return null;
}

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

/** Follows up to 6 redirects of a retailer short link and returns the product URL it points to. */
export async function resolveShortLink(raw: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  let current = raw;
  for (let hop = 0; hop < 6; hop++) {
    const u = new URL(current);
    if (u.protocol !== "https:" && u.protocol !== "http:") break;
    if (!RETAIL_HOST.test(u.hostname)) break;
    const found = hop > 0 || !isShortLink(u) ? productUrlFrom(current) : null;
    if (found) return found;
    const res = await fetchImpl(current, { redirect: "manual", headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(8000) });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) { current = new URL(loc, current).toString(); continue; }
    if (res.ok && (res.headers.get("content-type") || "").includes("html")) {
      const html = (await res.text()).slice(0, 300_000);
      const fromHtml = productUrlFrom(html);
      if (fromHtml) return fromHtml;
    }
    break;
  }
  return productUrlFrom(current) || current;
}
