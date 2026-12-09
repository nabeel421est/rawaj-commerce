import { route, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { BILINGUAL_PAIRS, translateFields } from "@/lib/ai";
import { stripHtml } from "@/lib/text";
import { normalizeSupplierDescription } from "@/lib/supplier-description";
import type { Prisma } from "@prisma/client";

/** Translate now with the configured provider (Google/Azure free tier first): English → Arabic for every field that has English text, otherwise Arabic → English. */
export const POST = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  const u = await requirePermission("products.manage"); const { id } = await params;
  const p = await db.product.findUniqueOrThrow({ where: { id } });
  const cur: Record<string, string> = { titleEn: p.titleEn, titleAr: p.titleAr || "", descriptionEn: normalizeSupplierDescription(p.descriptionEn) || "", descriptionAr: normalizeSupplierDescription(p.descriptionAr) || "", seoTitleEn: p.seoTitleEn || "", seoTitleAr: p.seoTitleAr || "", seoDescEn: p.seoDescEn || "", seoDescAr: p.seoDescAr || "" };
  const toAr: Record<string, string> = {}, toEn: Record<string, string> = {};
  for (const [en, ar] of BILINGUAL_PAIRS) {
    if (stripHtml(cur[en]).trim()) toAr[ar] = cur[en];
    else if (stripHtml(cur[ar]).trim()) toEn[en] = cur[ar];
  }
  const [a, e] = await Promise.all([translateFields(toAr, "ar"), translateFields(toEn, "en")]);
  const data = { ...a, ...e };
  if (Object.keys(data).length) await db.product.update({ where: { id }, data: data as Prisma.ProductUpdateInput });
  await audit(u.id, "product.translate", "product", id, { fields: Object.keys(data) });
  return ok({ message: `تمت ترجمة ${Object.keys(data).length} حقل`, translated: data });
}, { limit: 30 });
