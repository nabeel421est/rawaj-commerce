import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { enqueue } from "@/lib/queue";
import { runJob } from "@/lib/jobs";
import { importByUrl } from "@/lib/import-url";
import { audit } from "@/lib/audit";

/** Bulk import: by supplier + external ids (queued) or by a list of URLs (inline, max 50). */
export const POST = route(async (req) => {
  const u = await requirePermission("import.run");
  const b = await body(req, z.object({ supplierId: z.string().optional(), externalIds: z.array(z.string()).max(500).optional(), urls: z.array(z.string().trim().min(8).max(2000)).max(50).optional(), publish: z.boolean().default(false), categoryId: z.string().nullable().optional() }));
  if (b.supplierId && b.externalIds?.length) {
    const data = { supplierId: b.supplierId, externalIds: b.externalIds, publish: b.publish, categoryId: b.categoryId };
    await audit(u.id, "product.import_bulk", "supplier", b.supplierId, { count: b.externalIds.length });
    if (await enqueue("import.bulk", data)) return ok({ queued: true, count: b.externalIds.length });
    return ok({ queued: false, ...(await runJob("import.bulk", data) as object) });
  }
  const results = [];
  for (const url of b.urls || []) {
    try { results.push({ url, ok: true, ...(await importByUrl(url, { publish: b.publish, categoryId: b.categoryId, rewrite: false })) }); }
    catch (e) { results.push({ url, ok: false, error: (e as Error).message }); }
  }
  await audit(u.id, "product.import_urls", undefined, undefined, { count: results.length });
  return ok({ results });
}, { limit: 10 });
