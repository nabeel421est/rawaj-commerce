import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import type { OrderStatus, Prisma } from "@prisma/client";
import { PageHeader, StatusBadge, dt, usd, KpiStrip, G } from "@/components/admin/ui";
import { ShoppingBag, CircleDollarSign, Hourglass, Hand, Undo2, Search } from "lucide-react";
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
  const [orders, manual, returns, byStatus, paidAgg] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { _count: { select: { items: true } }, returns: { select: { status: true } } } }),
    db.order.count({ where: { supplierOrders: { some: { status: { in: ["manual_required", "failed"] } } } } }),
    db.returnRequest.count({ where: { status: "requested" } }),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
    db.order.aggregate({ where: { status: { in: ["PAID", "PROCESSING", "SENT_TO_SUPPLIER", "SHIPPED", "DELIVERED"] } }, _sum: { profitUsd: true }, _count: { _all: true } }),
  ]);
  const cnt: Record<string, number> = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all]));
  const allOrders = Object.values(cnt).reduce((a, b) => a + b, 0);
  const AR: Record<string, string> = { "": "كل الحالات", PENDING_PAYMENT: "بانتظار الدفع", PAID: "مدفوع", PROCESSING: "قيد التجهيز", SENT_TO_SUPPLIER: "أُرسل للمورد", SHIPPED: "تم الشحن", DELIVERED: "تم التسليم", CANCELLED: "ملغي", REFUNDED: "مسترد" };
  return (
    <div>
      <PageHeader icon="orders" title="الطلبات والمرتجعات" actions={<>
        <Link className={sp.manual ? "btn-dark" : "btn-ghost"} href="?manual=1"><Hand className="h-4 w-4 text-rose-500" /> تنفيذ يدوي ({manual})</Link>
        <Link className={sp.returns ? "btn-dark" : "btn-ghost"} href="?returns=1"><Undo2 className="h-4 w-4 text-sky-500" /> استرجاع ({returns})</Link></>} />
      <KpiStrip items={[
        { label: "كل الطلبات", value: allOrders, icon: ShoppingBag, grad: G.violet, href: "?" },
        { label: "طلبات مدفوعة", value: paidAgg._count._all, icon: CircleDollarSign, grad: G.green, hint: `ربح تقديري ${usd(Number(paidAgg._sum.profitUsd || 0))}` },
        { label: "بانتظار الدفع", value: cnt.PENDING_PAYMENT || 0, icon: Hourglass, grad: G.orange, href: "?status=PENDING_PAYMENT" },
        { label: "تحتاج تنفيذاً يدوياً", value: manual, icon: Hand, grad: G.pink, href: "?manual=1" },
        { label: "طلبات استرجاع", value: returns, icon: Undo2, grad: G.blue, href: "?returns=1" },
      ]} />
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">{ST.map((s) => <Link key={s} href={s ? `?status=${s}` : "?"} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${(sp.status || "") === s ? "bg-gradient-to-l from-violet-500 to-fuchsia-500 text-white shadow-md shadow-fuchsia-500/25" : "bg-white/80 text-ink-600 ring-1 ring-ink-200 hover:ring-fuchsia-300 dark:bg-white/5 dark:text-ink-300 dark:ring-white/10"}`}>{AR[s]}{s && cnt[s] ? <span className="ms-1 opacity-70">({cnt[s]})</span> : null}</Link>)}</div>
      <form className="card mb-4 flex flex-wrap gap-2 p-3"><div className="relative min-w-[14rem] flex-1"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-400" /><input name="q" defaultValue={sp.q} placeholder="رقم الطلب أو البريد" className="input ps-9" /></div>{sp.status && <input type="hidden" name="status" value={sp.status} />}<button className="btn-dark"><Search className="h-4 w-4" /> بحث</button></form>
      <div className="card overflow-x-auto"><table className="table">
        <thead><tr><th>الطلب</th><th>التاريخ</th><th>العميل</th><th>الدولة</th><th>الحالة</th><th>الإجمالي</th><th>الربح التقديري</th></tr></thead>
        <tbody>{orders.map((o) => <tr key={o.id}><td><Link className="font-semibold text-brand-600" dir="ltr" href={`/admin/orders/${o.id}`}>{o.number}</Link>{o.returns.some((r) => r.status === "requested") && <span className="badge ms-1 bg-red-100 text-red-700">استرجاع</span>}</td><td className="text-xs">{dt(o.createdAt)}</td><td className="text-xs">{o.email}</td><td>{o.country}</td><td><StatusBadge s={o.status} /></td><td className="font-bold tabular-nums" dir="ltr">{Number(o.total)} {o.currency}</td><td>{usd(Number(o.profitUsd))}</td></tr>)}
          {!orders.length && <tr><td colSpan={7} className="py-8 text-center text-ink-400">لا توجد طلبات</td></tr>}</tbody></table></div>
    </div>
  );
}
