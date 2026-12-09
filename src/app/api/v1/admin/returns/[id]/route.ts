import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("orders.manage"); const { id } = await params;
  const b = await body(req, z.object({ status: z.enum(["approved", "rejected"]), adminNote: z.string().max(1000).optional() }));
  const r = await db.returnRequest.update({ where: { id }, data: b });
  await db.orderEvent.create({ data: { orderId: r.orderId, status: b.status === "approved" ? "RETURN_APPROVED" : "RETURN_REJECTED", message: b.adminNote } });
  await audit(u.id, "return.update", "return", id, b);
  return ok(true);
});
