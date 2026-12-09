import type { NextRequest } from "next/server";
import { verifyPayment } from "@/lib/payments";
import { markPaid } from "@/lib/orders";

/** Tap posts the charge object; we re-fetch it from Tap's API (source of truth) before marking paid. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { id?: string; object?: string };
  if (!b.id || !b.id.startsWith("chg_")) return Response.json({ ignored: true });
  const v = await verifyPayment("tap", b.id);
  if (v.paid && v.orderId) await markPaid(v.orderId, "tap", b.id, v.amount!, v.currency!, v.raw, v.method).catch((e) => console.error("[tap]", e));
  return Response.json({ received: true });
}
