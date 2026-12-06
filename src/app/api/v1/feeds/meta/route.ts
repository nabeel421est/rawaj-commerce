import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { pricingContext, priceOffer } from "@/lib/catalog";
import { toCsv } from "@/lib/exporter";

/** Meta (Facebook/Instagram) & TikTok & Snapchat catalog feed — CSV format accepted by all three. */
export async function GET(req: NextRequest) {
  const currency = (req.nextUrl.searchParams.get("currency") || "BHD").toUpperCase();
  const base = process.env.APP_URL || "";
  const pc = await pricingContext();
  const products = await db.product.findMany({ where: { status: "PUBLISHED", isDemo: false, offers: { some: { isActive: true, inStock: true } } }, include: { offers: { where: { isActive: true, inStock: true }, include: { supplier: { select: { name: true, isDemo: true } } } } }, take: 5000 });
  const rows = products.flatMap((p) => {
    const best = p.offers.map((o) => priceOffer(o, p.categoryId, currency, pc)).sort((a, b) => a.total - b.total)[0];
    return best ? [{ id: p.id, title: (p.titleAr || p.titleEn).slice(0, 150), description: (p.descriptionAr || p.descriptionEn || p.titleEn).replace(/<[^>]+>/g, " ").slice(0, 5000), availability: "in stock", condition: "new",
      price: `${best.price} ${currency}`, link: `${base}/ar/p/${p.slug}`, image_link: p.images[0] || "", brand: p.brand || "Rawaj" }] : [];
  });
  const cols = ["id", "title", "description", "availability", "condition", "price", "link", "image_link", "brand"].map((k) => ({ key: k, header: k }));
  return new Response(toCsv({ name: "feed", columns: cols, rows }), { headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
