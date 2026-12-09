import { route, ok, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { pricingContext, priceOffer, publicOffer, visibilityFilter, productInclude } from "@/lib/catalog";
export const GET = route<{ params: Promise<{ slug: string }> }>(async (req, { params }) => {
  const { slug } = await params;
  const currency = (req.nextUrl.searchParams.get("currency") || "USD").toUpperCase();
  const p = await db.product.findFirst({ where: { slug, ...(await visibilityFilter()) }, include: { ...productInclude, variants: { where: { isActive: true } } } });
  if (!p) return fail("غير موجود", 404);
  const pc = await pricingContext();
  return ok({
    id: p.id, slug: p.slug, titleAr: p.titleAr, titleEn: p.titleEn, descriptionAr: p.descriptionAr, descriptionEn: p.descriptionEn, images: p.images, videos: p.videos, brand: p.brand, specs: p.specs,
    rating: p.ratingAvg ? Number(p.ratingAvg) : null, ratingCount: p.ratingCount, isDemo: p.isDemo, category: p.category ? { slug: p.category.slug, nameAr: p.category.nameAr, nameEn: p.category.nameEn } : null,
    offers: p.offers.map((o) => ({ ...publicOffer(priceOffer(o, p.categoryId, currency, pc)), buyUrl: o.type === "AFFILIATE" ? `${process.env.APP_URL}/go/${o.id}?p=${p.id}` : null })),
    variants: p.variants.map((v) => ({ id: v.id, offerId: v.offerId, options: v.options, stock: v.stock, image: v.image })),
  });
}, { limit: 120 });
