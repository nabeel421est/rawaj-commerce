import { route, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { forwardToSuppliers } from "@/lib/orders";
import { audit } from "@/lib/audit";
export const POST = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  const u = await requirePermission("orders.manage"); const { id } = await params;
  await db.supplierOrder.deleteMany({ where: { orderId: id, status: "failed" } }); // retry failed parts only
  const o = await db.order.findUniqueOrThrow({ where: { id } });
  if (o.status === "PENDING_PAYMENT") return ok({ skipped: "unpaid" });
  if (!["PAID", "PROCESSING"].includes(o.status)) await db.order.update({ where: { id }, data: { status: "PROCESSING" } });
  await forwardToSuppliers(id); await audit(u.id, "order.forward", "order", id);
  return ok(true);
});
