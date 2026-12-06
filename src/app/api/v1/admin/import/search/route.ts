import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadSupplier, assertUsable } from "@/lib/suppliers";

/** Search a supplier (keyword / category / image / best-sellers) and flag already-imported items. */
export const POST = route(async (req) => {
  await requirePermission("import.run");
  const b = await body(req, z.object({ supplierId: z.string(), keyword: z.string().max(200).optional(), categoryId: z.string().optional(), imageUrl: z.string().url().optional(), mode: z.enum(["search", "best"]).default("search"), page: z.number().int().min(1).default(1), sort: z.enum(["relevance", "price_asc", "price_desc", "orders"]).optional() }));
  const { supplier, adapter, ctx } = await loadSupplier(b.supplierId);
  assertUsable(supplier);
  if (b.imageUrl && !adapter.capabilities.includes("searchImage")) return fail("هذا المورد لا يدعم البحث بالصورة عبر API");
  const fn = b.mode === "best" && adapter.bestSellers ? adapter.bestSellers : adapter.search;
  if (!fn) return fail("هذا المورد لا يدعم البحث");
  const r = await fn.call(adapter, ctx, { keyword: b.keyword, categoryId: b.categoryId, imageUrl: b.imageUrl, page: b.page, pageSize: 20, sort: b.sort });
  const existing = new Set((await db.offer.findMany({ where: { supplierId: supplier.id, externalId: { in: r.items.map((i) => i.externalId) } }, select: { externalId: true } })).map((o) => o.externalId));
  return ok({ ...r, items: r.items.map(({ raw: _raw, ...i }) => ({ ...i, imported: existing.has(i.externalId) })) });
}, { limit: 30 });
