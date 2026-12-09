import { notFound, redirect } from "next/navigation";
import { storeCtx } from "@/lib/store";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { getSetting } from "@/lib/settings";
import { ReturnRequest } from "@/components/client/AccountTools";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ locale: string; number: string }> }) {
  const { locale, number } = await params; const ctx = await storeCtx(locale); const { t } = ctx;
  if (!ctx.user) redirect(`/${locale}/login`);
  const o = await db.order.findFirst({ where: { number, userId: ctx.user.id }, include: { items: true, events: { where: { isPublic: true }, orderBy: { createdAt: "desc" } }, returns: true, supplierOrders: true } });
  if (!o) notFound();
  const windowDays = await getSetting("returns.windowDays");
  const canReturn = ["DELIVERED", "SHIPPED"].includes(o.status) && Date.now() - o.createdAt.getTime() < (Number(windowDays) + 45) * 864e5 && !o.returns.some((r) => r.status !== "rejected");
  return (
    <div className="container-x grid gap-6 py-8 lg:grid-cols-3">
      <div className="card p-5 lg:col-span-2">
        <h1 className="mb-1 text-xl font-bold" dir="ltr">{o.number}</h1><p className="mb-4 text-sm text-ink-500">{o.status}</p>
        {o.items.map((i) => <div key={i.id} className="flex justify-between border-b border-ink-100 py-2 text-sm dark:border-ink-800"><span>{i.title} × {i.quantity}</span><span>{formatMoney(Number(i.unitPrice) * i.quantity, o.currency, locale)}</span></div>)}
        <div className="mt-3 flex justify-between font-bold"><span>{t.total}</span><span>{formatMoney(Number(o.total), o.currency, locale)}</span></div>
        {o.supplierOrders.filter((s) => s.trackingNumber).map((s) => <p key={s.id} className="mt-3 text-sm">🚚 {s.carrier} <span dir="ltr">{s.trackingNumber}</span></p>)}
      </div>
      <div className="space-y-4">
        <div className="card p-5"><ol className="space-y-2 text-sm">{o.events.map((e) => <li key={e.id}><b>{e.status}</b> <span className="text-ink-400">{e.createdAt.toISOString().slice(0, 10)}</span>{e.message && <div className="text-ink-500">{e.message}</div>}</li>)}</ol></div>
        {o.returns.map((r) => <div key={r.id} className="card p-4 text-sm">{t.requestReturn}: <b>{r.status}</b> — {r.reason}</div>)}
        {canReturn && <div className="card space-y-2 p-5"><div className="font-semibold">{t.requestReturn}</div><ReturnRequest orderId={o.id} locale={locale} /></div>}
      </div>
    </div>
  );
}
