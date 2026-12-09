import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission, AuthError } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { enqueue } from "@/lib/queue";
import { rewriteProduct, syncTranslations } from "@/lib/ai";
export const POST = route(async (req) => {
  const u = await requirePermission("products.manage");
  const b = await body(req, z.object({ ids: z.array(z.string()).min(1).max(500), action: z.enum(["publish", "hide", "archive", "review", "rewrite", "translate", "feature", "trending"]) }));
  if (b.action === "publish" && !can(u.role, "products.publish")) throw new AuthError(403, "لا تملك صلاحية النشر");
  const map = { publish: "PUBLISHED", hide: "HIDDEN", archive: "ARCHIVED", review: "PENDING_REVIEW" } as const;
  let n = 0;
  if (b.action in map) n = (await db.product.updateMany({ where: { id: { in: b.ids } }, data: { status: map[b.action as keyof typeof map] } })).count;
  else if (b.action === "feature") n = (await db.product.updateMany({ where: { id: { in: b.ids } }, data: { isFeatured: true } })).count;
  else if (b.action === "trending") n = (await db.product.updateMany({ where: { id: { in: b.ids } }, data: { isTrending: true } })).count;
  else if (b.action === "rewrite") {
    for (const id of b.ids.slice(0, 50)) { if (!(await enqueue("ai.rewrite", { productId: id }))) await rewriteProduct(id).catch(() => null); n++; }
  }
  else if (b.action === "translate") {
    for (const id of b.ids.slice(0, 100)) { if (!(await enqueue("ai.translate", { productId: id }))) await syncTranslations(id).catch(() => null); n++; }
  }
  await audit(u.id, `product.bulk_${b.action}`, "product", undefined, { count: b.ids.length });
  return ok({ affected: n });
});
