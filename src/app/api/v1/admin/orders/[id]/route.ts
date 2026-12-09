import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { sendMail } from "@/lib/mail";
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("orders.manage"); const { id } = await params;
  const b = await body(req, z.object({ status: z.enum(["PROCESSING", "SENT_TO_SUPPLIER", "SHIPPED", "DELIVERED", "CANCELLED"]).optional(), message: z.string().max(500).optional(), isPublic: z.boolean().default(true),
    supplierOrder: z.object({ id: z.string(), externalOrderId: z.string().optional(), trackingNumber: z.string().optional(), trackingUrl: z.string().optional(), carrier: z.string().optional(), status: z.string().optional() }).optional() }));
  const o = await db.order.findUniqueOrThrow({ where: { id } });
  if (b.supplierOrder) { const { id: soId, ...d } = b.supplierOrder; await db.supplierOrder.update({ where: { id: soId }, data: d }); }
  if (b.status || b.message) await db.order.update({ where: { id }, data: { ...(b.status ? { status: b.status } : {}), events: { create: { status: b.status || o.status, message: b.message, isPublic: b.isPublic } } } });
  if (b.status && b.isPublic) await sendMail(o.email, `تحديث الطلب ${o.number}`, `<p>حالة طلبك: ${b.status}</p>${b.message ? `<p>${b.message}</p>` : ""}`);
  await audit(u.id, "order.update", "order", id, b as never);
  return ok(true);
});
