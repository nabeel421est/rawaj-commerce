import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import type { OrderStatus, Prisma } from "@prisma/client";
import { PageHeader, StatusBadge, dt, usd } from "@/components/admin/ui";
export const dynamic = "force-dynamic";
const ST = ["", "PENDING_PAYMENT", "PAID", "PROCESSING", "SENT_TO_SUPPLIER", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await adminGuard("orders.manage");
  const sp = await searchParams;
  const where: Prisma.OrderWhereInput = {};
  if (sp.status) where.status = sp.status as OrderStatus;
  if (sp.q) where.OR = [{ number: { contains: sp.q.toUpperCase() } }, { email: { contains: sp.q.toLowerCase() } }];
  if (sp.manual) where.supplierOrders = { some: { status: { in: ["manual_required", "failed"] } } };
  if (sp.returns) where.returns = { some: { status: "requested" } };
  const [orders, manual, returns] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { _count: { select: { items: true } }, returns: { select: { status: true } } } }),
    db.order.count({ where: { supplierOrders: { some: { status: { in: ["manual_required", "failed"] } } } } }),
    db.returnRequest.count({ where: { status: "requested" } }),
  ]);
  return (
    <div>
      <PageHeader icon="orders" title="الطلبات والمرتجعات" actions={<>
        <Link className={sp.manual ? "btn-dark" : "btn-ghost"} href="?manual=1">⚠️ تحتاج تنفيذاً يدوياً ({manual})</Link>
        <Link className={sp.returns ? "btn-dark" : "btn-ghost"} href="?returns=1">↩️ طلبات استرجاع ({returns})</Link></>} />
      <form className="card mb-4 flex flex-wrap gap-2 p-3"><input name="q" defaultValue={sp.q} placeholder="رقم الطلب أو البريد" className="input max-w-xs" /><select name="status" defaultValue={sp.status || ""} className="input max-w-xs">{ST.map((s) => <option key={s} value={s}>{s || "كل الحالات"}</option>)}</select><button className="btn-dark">بحث</button></form>
      <div className="card overflow-x-auto"><table className="table">
        <thead><tr><th>الطلب</th><th>التاريخ</th><th>العميل</th><th>الدولة</th><th>الحالة</th><th>الإجمالي</th><th>الربح التقديري</th></tr></thead>
        <tbody>{orders.map((o) => <tr key={o.id}><td><Link className="font-semibold text-brand-600" dir="ltr" href={`/admin/orders/${o.id}`}>{o.number}</Link>{o.returns.some((r) => r.status === "requested") && <span className="badge ms-1 bg-red-100 text-red-700">استرجاع</span>}</td><td className="text-xs">{dt(o.createdAt)}</td><td className="text-xs">{o.email}</td><td>{o.country}</td><td><StatusBadge s={o.status} /></td><td>{Number(o.total)} {o.currency}</td><td>{usd(Number(o.profitUsd))}</td></tr>)}
          {!orders.length && <tr><td colSpan={7} className="py-8 text-center text-ink-400">لا توجد طلبات</td></tr>}</tbody></table></div>
    </div>
  );
}
