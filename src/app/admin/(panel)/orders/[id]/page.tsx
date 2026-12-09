import { notFound } from "next/navigation";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { PageHeader, Panel, StatusBadge, dt, usd } from "@/components/admin/ui";
import { ActionButton, JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await adminGuard("orders.manage");
  const { id } = await params;
  const o = await db.order.findUnique({ where: { id }, include: { items: true, events: { orderBy: { createdAt: "desc" } }, payments: true, supplierOrders: { include: { supplier: { select: { name: true } } } }, returns: true } });
  if (!o) notFound();
  const offers = await db.offer.findMany({ where: { id: { in: o.items.map((i) => i.offerId) } }, select: { id: true, sourceUrl: true, externalId: true, supplier: { select: { name: true } } } });
  const a = o.shippingAddress as Record<string, string>;
  const refunded = o.payments.filter((p) => p.status === "refunded").reduce((s, p) => s - Number(p.amount), 0);
  return (
    <div className="space-y-6">
      <PageHeader icon="orders" title={`الطلب ${o.number}`} desc={<span className="flex items-center gap-2"><StatusBadge s={o.status} /> {dt(o.createdAt)} · {o.email}</span>} actions={<>
        {["PAID", "PROCESSING"].includes(o.status) && <ActionButton url={`/api/v1/admin/orders/${o.id}/forward`} label="📤 إرسال/إعادة إرسال للمورد" className="btn-dark" />}
        {o.status !== "CANCELLED" && <ActionButton url={`/api/v1/admin/orders/${o.id}`} method="PATCH" body={{ status: "CANCELLED", message: "تم إلغاء الطلب" }} label="إلغاء الطلب" className="btn-ghost" confirm="إلغاء الطلب؟ (لا يسترد المبلغ تلقائياً)" />}
      </>} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="المنتجات" className="xl:col-span-2">
          <table className="table"><thead><tr><th>المنتج</th><th>المورد</th><th>الكمية</th><th>سعر البيع</th><th>التكلفة</th></tr></thead><tbody>
            {o.items.map((i) => { const of = offers.find((x) => x.id === i.offerId); return <tr key={i.id}><td>{i.title}{i.options ? <div className="text-xs text-ink-400">{Object.entries(i.options as Record<string, string>).map(([k, v]) => `${k}: ${v}`).join(" · ")}</div> : null}</td><td className="text-xs">{of?.supplier.name}<br /><a className="text-brand-600" target="_blank" rel="noopener" href={of?.sourceUrl}>{of?.externalId} ↗</a></td><td>{i.quantity}</td><td>{Number(i.unitPrice)} {o.currency}</td><td>{usd(Number(i.unitCostUsd))}</td></tr>; })}
          </tbody></table>
          <dl className="mt-4 grid max-w-sm grid-cols-2 gap-1 text-sm">
            <dt>المجموع الفرعي</dt><dd>{Number(o.subtotal)} {o.currency}</dd><dt>الشحن</dt><dd>{Number(o.shippingTotal)}</dd><dt>الخصم</dt><dd>{Number(o.discountTotal)} {o.couponCode && `(${o.couponCode})`}</dd><dt>الضريبة</dt><dd>{Number(o.taxTotal)}</dd>
            <dt className="font-bold">الإجمالي</dt><dd className="font-bold">{Number(o.total)} {o.currency}</dd><dt>التكلفة</dt><dd>{usd(Number(o.costTotalUsd))}</dd><dt>الربح التقديري</dt><dd>{usd(Number(o.profitUsd))}</dd><dt>المسترد</dt><dd>{refunded} {o.currency}</dd>
          </dl>
        </Panel>
        <Panel title="عنوان الشحن"><div className="space-y-1 text-sm"><div className="font-semibold">{a.fullName}</div><div dir="ltr" className="text-end">{a.phone}</div><div>{a.line1} {a.line2}</div><div>{a.city} {a.province} {a.postalCode}</div><div>{a.country}</div></div>
          <div className="mt-4 space-y-1 text-xs">{o.payments.map((p) => <div key={p.id}>💳 {p.provider} {p.method} · {Number(p.amount)} {p.currency} · <StatusBadge s={p.status} />{p.status !== "succeeded" && p.raw ? <details className="mt-1"><summary className="cursor-pointer text-ink-400">تفاصيل رد البوابة</summary><pre dir="ltr" className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-ink-50 p-2 text-[11px]">{JSON.stringify(p.raw, null, 2)}</pre></details> : null}</div>)}</div></Panel>
      </div>
      <Panel title="طلبات الموردين والشحن">
        {o.supplierOrders.length ? o.supplierOrders.map((so) => (
          <div key={so.id} className="mb-4 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><b>{so.supplier.name}</b><StatusBadge s={so.status} /> <span dir="ltr">{so.externalOrderId}</span> {so.error && <span className="text-xs text-red-600">{so.error}</span>}</div>
            <JsonForm url={`/api/v1/admin/orders/${o.id}`} method="PATCH" submitLabel="تحديث الشحنة" initial={so} wrapId="orderShipment" wrapCtx={{ supplierOrderId: so.id }}
              fields={[{ name: "externalOrderId", label: "رقم الطلب لدى المورد", dir: "ltr" }, { name: "carrier", label: "شركة الشحن" }, { name: "trackingNumber", label: "رقم التتبع", dir: "ltr" }, { name: "trackingUrl", label: "رابط التتبع", dir: "ltr" }, { name: "status", label: "الحالة", type: "select", options: ["pending", "manual_required", "submitted", "shipped", "delivered", "failed"] }]} />
          </div>)) : <p className="text-sm text-ink-400">لم يُرسل للموردين بعد.</p>}
      </Panel>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="↩️ الاسترجاع والاسترداد">
          {o.returns.map((r) => (
            <div key={r.id} className="mb-3 rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-800">
              <div className="flex items-center gap-2"><StatusBadge s={r.status} /> <b>{r.reason}</b> <span className="text-xs text-ink-400">{dt(r.createdAt)}</span></div>
              {r.details && <p className="mt-1 text-xs">{r.details}</p>}
              {r.status === "requested" && <div className="mt-2 flex gap-2"><ActionButton url={`/api/v1/admin/returns/${r.id}`} method="PATCH" body={{ status: "approved" }} label="موافقة" className="btn-primary btn-sm" /><ActionButton url={`/api/v1/admin/returns/${r.id}`} method="PATCH" body={{ status: "rejected" }} label="رفض" /></div>}
              {r.status === "approved" && <div className="mt-2"><JsonForm url={`/api/v1/admin/orders/${o.id}/refund`} submitLabel="استرداد المبلغ" initial={{ amount: Number(o.total) - refunded }} wrapId="refund" wrapCtx={{ returnId: r.id }} fields={[{ name: "amount", label: `المبلغ (${o.currency})`, type: "number" }, { name: "note", label: "ملاحظة" }]} /></div>}
            </div>))}
          {["PAID", "PROCESSING", "SENT_TO_SUPPLIER", "SHIPPED", "DELIVERED", "PARTIALLY_REFUNDED"].includes(o.status) && <details className="text-sm"><summary className="cursor-pointer font-semibold">استرداد مباشر</summary><div className="mt-2"><JsonForm url={`/api/v1/admin/orders/${o.id}/refund`} submitLabel="استرداد" initial={{ amount: Number(o.total) - refunded }} fields={[{ name: "amount", label: `المبلغ (${o.currency})`, type: "number" }, { name: "note", label: "ملاحظة" }]} /></div></details>}
        </Panel>
        <Panel title="سجل الطلب">
          <JsonForm url={`/api/v1/admin/orders/${o.id}`} method="PATCH" submitLabel="إضافة تحديث" resetOnDone fields={[{ name: "status", label: "تغيير الحالة", type: "select", options: [["", "بدون تغيير"], "PROCESSING", "SENT_TO_SUPPLIER", "SHIPPED", "DELIVERED"] }, { name: "message", label: "رسالة" }, { name: "isPublic", label: "مرئي للعميل + إرسال بريد", type: "checkbox" }]} wrapId="orderEvent" />
          <ol className="mt-4 space-y-2 text-sm">{o.events.map((e) => <li key={e.id}><b>{e.status}</b> <span className="text-xs text-ink-400">{dt(e.createdAt)} {!e.isPublic && "(داخلي)"}</span>{e.message && <div className="text-xs text-ink-500">{e.message}</div>}</li>)}</ol>
        </Panel>
      </div>
    </div>
  );
}
