import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("products.manage"); const { id } = await params;
  const b = await body(req, z.object({ isActive: z.boolean(), type: z.enum(["AFFILIATE", "DROPSHIP"]), marginType: z.enum(["percent", "fixed"]).nullable(), marginValue: z.coerce.number().nullable(), manualSalePrice: z.coerce.number().positive().nullable(), affiliateUrl: z.string().url().nullable() }).partial());
  // Price/margin changes are audit-logged (anti-tampering)
  await db.offer.update({ where: { id }, data: b });
  await audit(u.id, "offer.update", "offer", id, b);
  return ok(true);
});
