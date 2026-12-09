import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { pricingContext, priceOffer } from "@/lib/catalog";

/** Google Merchant Center product feed (RSS 2.0). Only real (non-demo), published, in-stock products. */
export async function GET(req: NextRequest) {
  const currency = (req.nextUrl.searchParams.get("currency") || "BHD").toUpperCase();
  const locale = req.nextUrl.searchParams.get("locale") === "en" ? "en" : "ar";
  const base = process.env.APP_URL || "";
  const pc = await pricingContext();
  const products = await db.product.findMany({ where: { status: "PUBLISHED", isDemo: false, offers: { some: { isActive: true, inStock: true } } }, include: { offers: { where: { isActive: true, inStock: true }, include: { supplier: { select: { name: true, isDemo: true } } } }, category: true }, take: 5000 });
  const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
  const items = products.map((p) => {
    const best = p.offers.map((o) => priceOffer(o, p.categoryId, currency, pc)).sort((a, b) => a.total - b.total)[0];
    if (!best) return "";
    const title = (locale === "ar" ? p.titleAr : p.titleEn) || p.titleEn;
    const desc = ((locale === "ar" ? p.descriptionAr : p.descriptionEn) || title).replace(/<[^>]+>/g, " ").slice(0, 4900);
    return `<item><g:id>${p.id}</g:id><g:title>${esc(title.slice(0, 150))}</g:title><g:description>${esc(desc)}</g:description><g:link>${base}/${locale}/p/${p.slug}</g:link>
${p.images[0] ? `<g:image_link>${esc(p.images[0])}</g:image_link>` : ""}${p.images.slice(1, 10).map((i) => `<g:additional_image_link>${esc(i)}</g:additional_image_link>`).join("")}
<g:availability>in_stock</g:availability><g:price>${best.price} ${currency}</g:price>${best.listPrice ? `<g:sale_price>${best.price} ${currency}</g:sale_price>` : ""}<g:condition>new</g:condition>
${p.brand ? `<g:brand>${esc(p.brand)}</g:brand>` : "<g:identifier_exists>no</g:identifier_exists>"}${p.category ? `<g:product_type>${esc(p.category.nameEn)}</g:product_type>` : ""}
${best.shipping != null ? `<g:shipping><g:price>${best.shipping} ${currency}</g:price></g:shipping>` : ""}</item>`;
  }).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Products</title><link>${base}</link><description>Product feed</description>\n${items}\n</channel></rss>`, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
