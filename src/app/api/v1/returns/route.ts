import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { notify } from "@/lib/sync";
export const POST = route(async (req) => {
  const u = await requireUser();
  const b = await body(req, z.object({ orderId: z.string(), reason: z.string().min(2).max(100), details: z.string().max(2000).optional() }));
  const o = await db.order.findFirst({ where: { id: b.orderId, userId: u.id } });
  if (!o) return fail("الطلب غير موجود", 404);
  if (!["SHIPPED", "DELIVERED"].includes(o.status)) return fail("لا يمكن طلب استرجاع لهذا الطلب حالياً");
  const r = await db.returnRequest.create({ data: { orderId: o.id, reason: b.reason, details: b.details } });
  await db.orderEvent.create({ data: { orderId: o.id, status: "RETURN_REQUESTED", message: b.reason } });
  await notify("order", `طلب استرجاع جديد ${o.number}`, b.reason, `/admin/orders/${o.id}`);
  return ok({ id: r.id });
});
