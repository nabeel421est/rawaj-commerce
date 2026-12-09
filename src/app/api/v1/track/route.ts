import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { db } from "@/lib/db";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ number: z.string().max(30), email: z.string().email() }));
  const o = await db.order.findFirst({ where: { number: b.number.trim().toUpperCase(), email: b.email.toLowerCase().trim() }, include: { events: { where: { isPublic: true }, orderBy: { createdAt: "desc" } }, supplierOrders: true } });
  if (!o) return fail("لم يتم العثور على الطلب. تأكد من الرقم والبريد", 404);
  return ok({ number: o.number, status: o.status, createdAt: o.createdAt, total: Number(o.total), currency: o.currency,
    events: o.events.map((e) => ({ status: e.status, message: e.message, createdAt: e.createdAt })),
    shipments: o.supplierOrders.map((s) => ({ carrier: s.carrier, trackingNumber: s.trackingNumber, trackingUrl: s.trackingUrl, status: s.status })) });
}, { limit: 20 });
