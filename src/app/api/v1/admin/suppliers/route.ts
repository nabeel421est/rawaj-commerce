import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { ADAPTERS } from "@/adapters/registry";
import { audit } from "@/lib/audit";
import { slugify } from "@/lib/text";

export const GET = route(async () => {
  await requirePermission("suppliers.manage");
  const rows = await db.supplier.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { offers: true } } } });
  return ok(rows.map(({ credentialsEnc, ...s }) => ({ ...s, hasCredentials: !!credentialsEnc })));
});

export const POST = route(async (req) => {
  const u = await requirePermission("suppliers.manage");
  const b = await body(req, z.object({ name: z.string().min(1).max(80), adapter: z.string(), websiteUrl: z.string().url().optional().or(z.literal("")) }));
  const a = ADAPTERS[b.adapter];
  if (!a) return fail("نوع التكامل غير معروف");
  let slug = slugify(b.name);
  if (await db.supplier.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const s = await db.supplier.create({ data: { name: b.name, slug, adapter: b.adapter, websiteUrl: b.websiteUrl || null, mode: a.defaultMode, isDemo: b.adapter === "sandbox",
    status: a.credentialFields.length === 0 && b.adapter === "sandbox" ? "CONNECTED" : "NOT_CONFIGURED", config: Object.fromEntries((a.configFields || []).filter((f) => f.default).map((f) => [f.key, f.default!])) } });
  await audit(u.id, "supplier.create", "supplier", s.id, { adapter: b.adapter });
  return ok(s);
});
