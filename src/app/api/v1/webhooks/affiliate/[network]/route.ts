import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { safeEqual } from "@/lib/crypto";
import type { CommissionStatus } from "@prisma/client";

/**
 * Generic S2S postback for affiliate networks (Admitad, Awin, Impact, CJ, AliExpress Portals...).
 * Configure the network to call:
 *   {APP_URL}/api/v1/webhooks/affiliate/{network}?secret=XXX&tx={transaction_id}&sub={subid}&amount={payout}&sale={order_amount}&currency={currency}&status={status}
 * `sub` must be the clickId we passed as sub-id; status is mapped to pending/confirmed/cancelled/paid.
 */
const MAP: Record<string, CommissionStatus> = { pending: "PENDING", open: "PENDING", approved: "CONFIRMED", confirmed: "CONFIRMED", locked: "CONFIRMED", paid: "PAID", declined: "CANCELLED", rejected: "CANCELLED", cancelled: "CANCELLED", reversed: "CANCELLED" };

async function handle(req: NextRequest, network: string) {
  const s = req.nextUrl.searchParams;
  const form = req.method === "POST" ? Object.fromEntries(new URLSearchParams(await req.text().catch(() => ""))) : {};
  const get = (k: string) => s.get(k) ?? (form as Record<string, string>)[k] ?? null;
  const secret = process.env.AFFILIATE_POSTBACK_SECRET;
  if (!secret || !safeEqual(get("secret") || "", secret)) return new Response("forbidden", { status: 403 });
  const tx = get("tx") || get("transaction_id") || get("order_id");
  if (!tx) return new Response("missing tx", { status: 400 });
  const clickId = get("sub") || get("subid") || get("clickref") || null;
  const click = clickId ? await db.affiliateClick.findUnique({ where: { clickId } }) : null;
  const status = MAP[(get("status") || "pending").toLowerCase()] ?? "PENDING";
  const data = {
    supplierId: click?.supplierId ?? null, clickId, productId: click?.productId ?? null, country: click?.country ?? get("country"),
    orderAmount: parseFloat(get("sale") || "0") || 0, amount: parseFloat(get("amount") || "0") || 0, currency: (get("currency") || "USD").toUpperCase().slice(0, 3),
    status, occurredAt: new Date(), raw: Object.fromEntries([...s.entries(), ...Object.entries(form)].filter(([k]) => k !== "secret")),
  };
  await db.commission.upsert({ where: { network_externalId: { network, externalId: tx } }, update: { status, amount: data.amount, orderAmount: data.orderAmount, raw: data.raw }, create: { network, externalId: tx, ...data } });
  return new Response("ok");
}
export async function GET(req: NextRequest, { params }: { params: Promise<{ network: string }> }) { return handle(req, (await params).network.slice(0, 40)); }
export async function POST(req: NextRequest, { params }: { params: Promise<{ network: string }> }) { return handle(req, (await params).network.slice(0, 40)); }
