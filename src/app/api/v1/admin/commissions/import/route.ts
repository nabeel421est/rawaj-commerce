import { route, ok, fail } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseCsv } from "@/adapters/feed";
import { audit } from "@/lib/audit";
import type { CommissionStatus } from "@prisma/client";

/** Import a commission report CSV exported from any affiliate network.
 * Required columns (case-insensitive): transaction_id, amount ; optional: sub_id, status, sale_amount, currency, date, country */
export const POST = route(async (req) => {
  const u = await requirePermission("affiliate.manage");
  const form = await req.formData();
  const file = form.get("file"); const network = String(form.get("network") || "").trim().toLowerCase();
  if (!(file instanceof File) || !network) return fail("أرفق الملف واسم الشبكة");
  const rows = parseCsv(await file.text()).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase().replace(/\s+/g, "_"), v])));
  const S: Record<string, CommissionStatus> = { pending: "PENDING", approved: "CONFIRMED", confirmed: "CONFIRMED", paid: "PAID", declined: "CANCELLED", rejected: "CANCELLED", cancelled: "CANCELLED" };
  let n = 0, skipped = 0;
  for (const r of rows) {
    const tx = r.transaction_id || r.order_id || r.id; const amount = parseFloat(r.amount || r.commission || r.payout || "");
    if (!tx || !Number.isFinite(amount)) { skipped++; continue; }
    const sub = r.sub_id || r.subid || r.clickref || null;
    const click = sub ? await db.affiliateClick.findUnique({ where: { clickId: sub } }) : null;
    const status = S[(r.status || "pending").toLowerCase()] ?? "PENDING";
    await db.commission.upsert({ where: { network_externalId: { network, externalId: tx } },
      update: { status, amount },
      create: { network, externalId: tx, clickId: sub, supplierId: click?.supplierId, productId: click?.productId, country: click?.country || r.country || null, amount, orderAmount: parseFloat(r.sale_amount || r.order_amount || "0") || 0, currency: (r.currency || "USD").toUpperCase().slice(0, 3), status, occurredAt: r.date ? new Date(r.date) : new Date(), raw: r } });
    n++;
  }
  await audit(u.id, "commission.import", "commission", undefined, { network, rows: n, skipped });
  return ok({ imported: n, skipped });
});
