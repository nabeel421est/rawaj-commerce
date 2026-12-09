import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("affiliate.manage"); const { id } = await params;
  const b = await body(req, z.object({ status: z.enum(["PENDING", "CONFIRMED", "PAID", "CANCELLED"]) }));
  await db.commission.update({ where: { id }, data: b }); await audit(u.id, "commission.update", "commission", id, b);
  return ok(true);
});
