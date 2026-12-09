import { route, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Prisma, ProductStatus } from "@prisma/client";
export const GET = route(async (req) => {
  await requirePermission("products.manage");
  const s = req.nextUrl.searchParams;
  const where: Prisma.ProductWhereInput = {};
  if (s.get("status")) where.status = s.get("status") as ProductStatus;
  if (s.get("q")) where.OR = [{ titleEn: { contains: s.get("q")!, mode: "insensitive" } }, { titleAr: { contains: s.get("q")!, mode: "insensitive" } }];
  if (s.get("supplierId")) where.offers = { some: { supplierId: s.get("supplierId")! } };
  const page = +(s.get("page") || 1);
  const [items, total] = await Promise.all([db.product.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * 50, take: 50, include: { offers: { select: { supplierPrice: true, currency: true, type: true, inStock: true, supplier: { select: { name: true } } } }, category: { select: { nameAr: true } } } }), db.product.count({ where })]);
  return ok({ items, total, page });
});
