import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { contextFor } from "@/lib/suppliers";
import { getAdapter, affiliateUrlFor } from "@/adapters/registry";
import { getCurrentUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { rateLimit } from "@/lib/ratelimit";

/**
 * Affiliate redirect: logs the click (with a unique clickId sent to the network as sub-id so
 * conversions can be matched back), then 302s to the merchant with our affiliate tag.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ offerId: string }> }) {
  const { offerId } = await params;
  const offer = await db.offer.findUnique({ where: { id: offerId }, include: { supplier: true } });
  if (!offer || !offer.isActive) return NextResponse.redirect(new URL("/", req.url));
  const clickId = randomToken(9);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  const ua = req.headers.get("user-agent") || "";
  const isBot = /bot|crawl|spider|preview|headless|facebookexternalhit/i.test(ua);
  const rl = await rateLimit(`go:${ip}`, 60, 60);
  if (!isBot && rl.ok) {
    const user = await getCurrentUser().catch(() => null);
    await db.affiliateClick.create({ data: {
      clickId, productId: offer.productId, offerId: offer.id, supplierId: offer.supplierId, visitorId: req.cookies.get("rw_vid")?.value, userId: user?.id,
      country: (req.headers.get("cf-ipcountry") || req.cookies.get("rw_country")?.value || null)?.slice(0, 2), referrer: req.headers.get("referer")?.slice(0, 300), userAgent: ua.slice(0, 300),
      utmSource: req.nextUrl.searchParams.get("utm_source"), utmCampaign: req.nextUrl.searchParams.get("utm_campaign"),
    } });
  }
  let url = offer.affiliateUrl || offer.sourceUrl;
  try { url = await affiliateUrlFor(getAdapter(offer.supplier.adapter), contextFor(offer.supplier), offer.sourceUrl, offer.affiliateUrl, clickId); } catch (e) { console.error("[go]", (e as Error).message); }
  if (!/^https?:\/\//.test(url)) return NextResponse.redirect(new URL("/", req.url));
  const res = NextResponse.redirect(url, 302);
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Referrer-Policy", "no-referrer-when-downgrade");
  return res;
}
