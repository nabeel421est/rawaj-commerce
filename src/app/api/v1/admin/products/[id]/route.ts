import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can } from "@/lib/rbac";
import { AuthError } from "@/lib/auth";
import { syncTranslations, BILINGUAL_PAIRS } from "@/lib/ai";
import { translationEnabled } from "@/lib/translate";
type C = { params: Promise<{ id: string }> };
const schema = z.object({
  titleAr: z.string().max(300).nullable(), titleEn: z.string().min(1).max(300), descriptionAr: z.string().max(50000).nullable(), descriptionEn: z.string().max(50000).nullable(),
  seoTitleAr: z.string().max(120).nullable(), seoTitleEn: z.string().max(120).nullable(), seoDescAr: z.string().max(300).nullable(), seoDescEn: z.string().max(300).nullable(),
  keywords: z.array(z.string()), images: z.array(z.string().url()), brand: z.string().nullable(), categoryId: z.string().nullable(),
  status: z.enum(["DRAFT", "PENDING_REVIEW", "PUBLISHED", "HIDDEN", "ARCHIVED"]), isFeatured: z.boolean(), isTrending: z.boolean(), countries: z.array(z.string().length(2)),
}).partial();
export const PATCH = route<C>(async (req, { params }) => {
  const u = await requirePermission("products.manage"); const { id } = await params;
  const b = await body(req, schema);
  if (b.status === "PUBLISHED" && !can(u.role, "products.publish")) throw new AuthError(403, "لا تملك صلاحية النشر");
  const before = await db.product.findUniqueOrThrow({ where: { id } });
  const norm = (v: unknown) => (v == null ? "" : String(v).trim());
  const changed = new Set(BILINGUAL_PAIRS.flat().filter((k) => k in b && norm(b[k]) !== norm(before[k])));
  await db.product.update({ where: { id }, data: b });
  if (b.status === "PUBLISHED" || b.status === "ARCHIVED") await db.aiSuggestion.updateMany({ where: { kind: "discovered", status: "pending", payload: { path: ["productId"], equals: id } }, data: { status: b.status === "PUBLISHED" ? "applied" : "rejected", decidedById: u.id, decidedAt: new Date() } });
  await audit(u.id, "product.update", "product", id, { fields: Object.keys(b) });
  if (!translationEnabled() || !BILINGUAL_PAIRS.flat().some((k) => k in b)) return ok({ translated: {} });
  try {
    const translated = await syncTranslations(id, changed);
    return ok({ translated });
  } catch (e) {
    return ok({ translated: {}, translateError: `تم الحفظ، لكن الترجمة التلقائية فشلت: ${(e as Error).message}` });
  }
});
export const DELETE = route<C>(async (_r, { params }) => {
  const u = await requirePermission("products.manage"); const { id } = await params;
  const used = await db.orderItem.count({ where: { productId: id } });
  if (used) await db.product.update({ where: { id }, data: { status: "ARCHIVED" } }); else await db.product.delete({ where: { id } });
  await audit(u.id, used ? "product.archive" : "product.delete", "product", id);
  return ok({ archived: !!used });
});
