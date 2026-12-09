import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { productInclude, pricingContext, summarize, visibilityFilter } from "./catalog";

export type ListingParams = { q?: string; category?: string; preset?: "deals" | "best" | "trending" | "new" | "compare"; sort?: string; page?: number; pageSize?: number; min?: number; max?: number; ids?: string[] };

export async function listProducts(p: ListingParams, currency: string, locale: string, country?: string) {
  const vis = await visibilityFilter();
  const and: Prisma.ProductWhereInput[] = [vis];
  if (country) and.push({ OR: [{ countries: { isEmpty: true } }, { countries: { has: country } }] });
  if (p.ids) and.push({ id: { in: p.ids } });
  if (p.q) {
    const terms = p.q.trim().split(/\s+/).slice(0, 6);
    and.push({ AND: terms.map((t) => ({ OR: [{ titleEn: { contains: t, mode: "insensitive" as const } }, { titleAr: { contains: t, mode: "insensitive" as const } }, { brand: { contains: t, mode: "insensitive" as const } }, { keywords: { has: t.toLowerCase() } }] })) });
  }
  if (p.category) {
    const cat = await db.category.findUnique({ where: { slug: p.category }, include: { children: { select: { id: true } } } });
    if (cat) and.push({ categoryId: { in: [cat.id, ...cat.children.map((c) => c.id)] } });
  }
  if (p.preset === "deals") and.push({ offers: { some: { supplierListPrice: { not: null }, isActive: true, inStock: true } } });
  if (p.preset === "trending") and.push({ OR: [{ isTrending: true }, { viewCount: { gt: 0 } }] });
  if (p.preset === "compare") and.push({ offers: { some: { isActive: true } } });
  const where: Prisma.ProductWhereInput = { AND: and };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    p.preset === "best" || p.sort === "sales" ? [{ salesCount: "desc" }, { ratingCount: "desc" }] :
    p.preset === "trending" ? [{ isTrending: "desc" }, { viewCount: "desc" }] :
    p.sort === "rating" ? [{ ratingAvg: { sort: "desc", nulls: "last" } }] :
    p.sort === "new" || p.preset === "new" ? [{ createdAt: "desc" }] : [{ isFeatured: "desc" }, { salesCount: "desc" }, { createdAt: "desc" }];

  const pageSize = p.pageSize ?? 30, page = Math.max(1, p.page ?? 1);
  const priceSort = p.sort === "price_asc" || p.sort === "price_desc" || p.min != null || p.max != null || p.preset === "deals" || p.preset === "compare";
  const pc = await pricingContext();
  if (!priceSort) {
    const [rows, total] = await Promise.all([db.product.findMany({ where, orderBy, include: productInclude, skip: (page - 1) * pageSize, take: pageSize }), db.product.count({ where })]);
    return { items: rows.map((r) => summarize(r, currency, locale, pc)), total, page, pageSize };
  }
  // Price-based sorting/filtering needs computed prices — evaluate a bounded candidate set in memory.
  const rows = await db.product.findMany({ where, orderBy, include: productInclude, take: 600 });
  let items = rows.map((r) => summarize(r, currency, locale, pc)).filter((x) => x.price != null);
  if (p.preset === "compare") items = items.filter((x) => x.offersCount > 1);
  if (p.min != null) items = items.filter((x) => x.price! >= p.min!);
  if (p.max != null) items = items.filter((x) => x.price! <= p.max!);
  if (p.preset === "deals") items = items.filter((x) => x.listPrice).sort((a, b) => b.listPrice! / b.price! - a.listPrice! / a.price!);
  if (p.sort === "price_asc") items.sort((a, b) => a.price! - b.price!);
  if (p.sort === "price_desc") items.sort((a, b) => b.price! - a.price!);
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize };
}
