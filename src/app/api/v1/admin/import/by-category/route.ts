import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { enqueue } from "@/lib/queue";
import { audit } from "@/lib/audit";

/** Import N products per store category under a USD price ceiling (background job; inline without Redis). */
export const POST = route(async (req) => {
  const u = await requirePermission("import.run");
  const b = await body(req, z.object({ supplierId: z.string().optional(), categoryIds: z.array(z.string()).min(1).max(30), maxPriceUsd: z.number().positive().max(10000), perCategory: z.number().int().min(1).max(20), publish: z.boolean().default(false) }));
  await audit(u.id, "import.by_category", "supplier", b.supplierId, { categories: b.categoryIds.length, maxPriceUsd: b.maxPriceUsd, perCategory: b.perCategory });
  const data = { ...b, userId: u.id };
  if (await enqueue("import.byCategory", data)) return ok({ queued: true, message: `بدأ الاستيراد في الخلفية (${b.perCategory} × ${b.categoryIds.length} تصنيف). ستصلك نتيجة في التنبيهات 🔔 خلال دقائق.` });
  const { importByCategory } = await import("@/lib/category-import");
  const r = await importByCategory(data);
  return ok({ ...r, message: `تم استيراد ${r.total} منتج` });
}, { limit: 5 });
