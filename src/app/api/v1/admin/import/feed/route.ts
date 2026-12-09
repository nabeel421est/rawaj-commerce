import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadFeed } from "@/adapters/feed";
import { contextFor } from "@/lib/suppliers";
import { importProduct } from "@/lib/importer";

/** Import (or refresh) up to `limit` products from a feed supplier. */
export const POST = route(async (req) => {
  await requirePermission("import.run");
  const b = await body(req, z.object({ supplierId: z.string(), limit: z.number().int().min(1).max(5000).default(200), publish: z.boolean().default(false), keyword: z.string().optional() }));
  const s = await db.supplier.findUnique({ where: { id: b.supplierId } });
  if (!s || s.adapter !== "feed") return fail("المورد ليس من نوع Feed");
  let items = await loadFeed(contextFor(s));
  if (b.keyword) items = items.filter((i) => i.title.toLowerCase().includes(b.keyword!.toLowerCase()));
  let created = 0, updated = 0, failed = 0;
  for (const p of items.slice(0, b.limit)) {
    try { const r = await importProduct(s, p, { publish: b.publish }); if (r.created) created++; else updated++; } catch { failed++; }
  }
  await db.syncLog.create({ data: { supplierId: s.id, type: "import", status: failed ? "partial" : "success", message: `Feed: ${created} جديد، ${updated} محدث، ${failed} فشل`, stats: { created, updated, failed }, finishedAt: new Date() } });
  return ok({ total: items.length, created, updated, failed });
}, { limit: 5 });
