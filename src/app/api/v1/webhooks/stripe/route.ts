import type { NextRequest } from "next/server";
import { getStripe } from "@/lib/payments";
import { markPaid } from "@/lib/orders";
import { CURRENCY_DECIMALS } from "@/lib/money";
import { db } from "@/lib/db";

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("not configured", { status: 503 });
  const raw = await req.text();
  let event;
  try { event = getStripe().webhooks.constructEvent(raw, req.headers.get("stripe-signature") || "", secret); } catch { return new Response("bad signature", { status: 400 }); }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object;
    if (s.payment_status === "paid" && s.metadata?.orderId) {
      const cur = (s.currency || "").toUpperCase();
      await markPaid(s.metadata.orderId, "stripe", s.id, (s.amount_total || 0) / 10 ** (CURRENCY_DECIMALS[cur] ?? 2), cur, { id: s.id, payment_intent: s.payment_intent }, "card").catch((e) => console.error("[stripe]", e));
    }
  }
  if (event.type === "charge.refunded") {
    const ch = event.data.object;
    const pay = await db.payment.findFirst({ where: { provider: "stripe", raw: { path: ["payment_intent"], equals: ch.payment_intent as string } } });
    if (pay) await db.order.update({ where: { id: pay.orderId }, data: { status: ch.amount_refunded >= ch.amount ? "REFUNDED" : "PARTIALLY_REFUNDED", events: { create: { status: "REFUNDED", message: "تم الاسترداد" } } } });
  }
  return Response.json({ received: true });
}
