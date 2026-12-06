import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { refund } from "@/lib/payments";
import { audit } from "@/lib/audit";
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("orders.refund"); const { id } = await params;
  const b = await body(req, z.object({ amount: z.number().positive(), returnId: z.string().optional(), note: z.string().max(500).optional() }));
  const o = await db.order.findUniqueOrThrow({ where: { id } });
  const refunded = (await db.payment.findMany({ where: { orderId: id, status: "refunded" } })).reduce((s, p) => s - Number(p.amount), 0);
  if (b.amount + refunded > Number(o.total) + 0.001) return fail("المبلغ يتجاوز إجمالي الطلب");
  await refund(id, b.amount);
  const full = b.amount + refunded >= Number(o.total) - 0.001;
  await db.order.update({ where: { id }, data: { status: full ? "REFUNDED" : "PARTIALLY_REFUNDED", profitUsd: { decrement: b.amount / Number(o.fxRateToUsd) }, events: { create: { status: full ? "REFUNDED" : "PARTIALLY_REFUNDED", message: `تم استرداد ${b.amount} ${o.currency}` } } } });
  if (b.returnId) await db.returnRequest.update({ where: { id: b.returnId }, data: { status: "refunded", refundAmount: b.amount, adminNote: b.note } });
  await audit(u.id, "order.refund", "order", id, { amount: b.amount });
  return ok(true);
});
