import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { encryptJson, decryptJson, mask } from "@/lib/crypto";
import { getAdapter } from "@/adapters/registry";
import { audit } from "@/lib/audit";
import type { Prisma } from "@prisma/client";
type C = { params: Promise<{ id: string }> };

export const GET = route<C>(async (_r, { params }) => {
  await requirePermission("suppliers.manage");
  const s = await db.supplier.findUnique({ where: { id: (await params).id } });
  if (!s) return fail("غير موجود", 404);
  const a = getAdapter(s.adapter);
  const creds = decryptJson<Record<string, string>>(s.credentialsEnc) ?? {};
  // Secrets are never returned in clear text
  const masked = Object.fromEntries(a.credentialFields.map((f) => [f.key, f.secret ? mask(creds[f.key]) : creds[f.key] || ""]));
  const { credentialsEnc: _c, ...rest } = s; void _c;
  return ok({ ...rest, credentials: masked });
});

const patch = z.object({
  name: z.string().min(1).max(80).optional(), websiteUrl: z.string().nullable().optional(), mode: z.enum(["AFFILIATE", "DROPSHIP", "BOTH"]).optional(), isActive: z.boolean().optional(),
  affiliateId: z.string().max(200).nullable().optional(), commissionRate: z.coerce.number().min(0).max(100).optional(), countries: z.array(z.string().length(2)).optional(), shippingMethods: z.array(z.string()).optional(),
  deliveryDaysMin: z.coerce.number().int().nullable().optional(), deliveryDaysMax: z.coerce.number().int().nullable().optional(), syncIntervalMin: z.coerce.number().int().min(15).max(10080).optional(),
  rateLimitPerMin: z.coerce.number().int().min(1).max(600).optional(), allowedCategories: z.array(z.string()).optional(), blockedKeywords: z.array(z.string()).optional(),
  config: z.record(z.string(), z.string()).optional(), credentials: z.record(z.string(), z.string()).optional(),
});

export const PATCH = route<C>(async (req, { params }) => {
  const u = await requirePermission("suppliers.manage");
  const { id } = await params;
  const s = await db.supplier.findUnique({ where: { id } });
  if (!s) return fail("غير موجود", 404);
  const b = await body(req, patch);
  const { credentials, config, ...data } = b;
  const update: Prisma.SupplierUpdateInput = { ...data };
  if (config) update.config = { ...(s.config as object), ...config };
  if (credentials) {
    const prev = decryptJson<Record<string, string>>(s.credentialsEnc) ?? {};
    const next = { ...prev };
    for (const [k, v] of Object.entries(credentials)) if (v && !v.includes("****")) next[k] = v.trim(); // masked values = unchanged
    update.credentialsEnc = encryptJson(next);
    update.status = "NOT_CONFIGURED"; update.statusMessage = "تم تحديث بيانات الاعتماد — اختبر الاتصال";
  }
  const r = await db.supplier.update({ where: { id }, data: update });
  await audit(u.id, "supplier.update", "supplier", id, { fields: Object.keys(b), credentialsChanged: !!credentials });
  return ok({ id: r.id });
});

export const DELETE = route<C>(async (_r, { params }) => {
  const u = await requirePermission("suppliers.manage");
  const { id } = await params;
  const orders = await db.supplierOrder.count({ where: { supplierId: id } });
  if (orders) return fail("لا يمكن حذف مورد له طلبات — قم بإيقافه بدلاً من ذلك", 409);
  await db.supplier.delete({ where: { id } });
  await audit(u.id, "supplier.delete", "supplier", id);
  return ok(true);
});
