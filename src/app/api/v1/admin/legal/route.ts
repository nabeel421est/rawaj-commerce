import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { legalSchema } from "@/lib/admin-schemas";
import { audit } from "@/lib/audit";
export const PUT = route(async (req) => {
  const u = await requirePermission("settings.manage");
  const b = await body(req, legalSchema);
  await db.legalPage.upsert({ where: { slug_locale: { slug: b.slug, locale: b.locale } }, update: { title: b.title, content: b.content }, create: b });
  await audit(u.id, "legal.update", "legal", `${b.slug}:${b.locale}`); return ok(true);
});
