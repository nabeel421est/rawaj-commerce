import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { dashboardMetrics, dailySeries } from "@/lib/analytics";
import { db } from "@/lib/db";
import { Stat } from "@/components/ui";
import { PageHeader, Panel, usd, dt } from "@/components/admin/ui";
import { ActionButton } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";

function Bars({ data }: { data: { date: string; sales: number; clicks: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.sales));
  const maxC = Math.max(1, ...data.map((d) => d.clicks));
  return (
    <div className="flex h-48 items-end gap-1" dir="ltr">
      {data.map((d) => (
        <div key={d.date} className="group relative flex flex-1 items-end gap-px" title={`${d.date}: ${usd(d.sales)} · ${d.clicks} clicks`}>
          <div className="w-1/2 rounded-t bg-brand-500" style={{ height: `${(d.sales / max) * 100}%`, minHeight: d.sales ? 2 : 0 }} />
          <div className="w-1/2 rounded-t bg-sky-400/70" style={{ height: `${(d.clicks / maxC) * 100}%`, minHeight: d.clicks ? 2 : 0 }} />
        </div>
      ))}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ days?: string; denied?: string }> }) {
  await adminGuard();
  const sp = await searchParams;
  const days = [7, 30, 90, 365].includes(+(sp.days || 30)) ? +(sp.days || 30) : 30;
  const [m, series, notes, pendingReview, pendingAi] = await Promise.all([
    dashboardMetrics(days), dailySeries(Math.min(days, 90)),
    db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 15 }),
    db.product.count({ where: { status: "PENDING_REVIEW" } }), db.aiSuggestion.count({ where: { status: "pending" } }),
  ]);
  const pct = (n: number) => `${n.toFixed(2)}%`;
  return (
    <div className="space-y-6">
      {sp.denied && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">ليست لديك صلاحية للوصول إلى تلك الصفحة.</div>}
      <PageHeader title="لوحة المعلومات" desc="جميع الأرقام محسوبة من بيانات المتجر الفعلية (بالدولار الأمريكي)."
        actions={[7, 30, 90, 365].map((d) => <Link key={d} href={`/admin?days=${d}`} className={d === days ? "btn-dark btn-sm" : "btn-ghost btn-sm"}>{d} يوم</Link>)} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Stat label="إجمالي المبيعات" value={usd(m.sales)} />
        <Stat label="إجمالي العمولات" value={usd(m.commissions)} hint={`معلقة: ${usd(m.commissionsPending)}`} />
        <Stat label="صافي الأرباح" value={usd(m.netProfit)} tone={m.netProfit >= 0 ? "up" : "down"} hint="ربح الطلبات + العمولات المؤكدة − الإعلانات" />
        <Stat label="عدد الطلبات" value={m.orders} />
        <Stat label="المنتجات المنشورة" value={m.products} hint={pendingReview ? `${pendingReview} بانتظار المراجعة` : undefined} />
        <Stat label="الموردون النشطون" value={m.suppliers} />
        <Stat label="الزوار" value={m.visitors} />
        <Stat label="معدل التحويل" value={pct(m.conversionRate)} />
        <Stat label="نقرات روابط العمولة" value={m.affiliateClicks} hint={`${pct(m.affiliateCtr)} من الزوار`} />
        <Stat label="تكاليف الحملات" value={usd(m.adSpend)} />
        <Stat label="العائد على الاستثمار ROI" value={m.roi == null ? "—" : pct(m.roi)} tone={m.roi != null && m.roi >= 0 ? "up" : "down"} />
        <Stat label="العائد على الإنفاق ROAS" value={m.roas == null ? "—" : `${m.roas.toFixed(2)}x`} />
        <Stat label="الطلبات المرتجعة" value={m.returns} />
        <Stat label="العمولات المستحقة" value={usd(m.commissionsDue)} />
        <Stat label="العمولات المحصّلة" value={usd(m.commissionsCollected)} />
        <Stat label="اقتراحات AI" value={pendingAi} hint={<Link href="/admin/ai" className="underline">مراجعة</Link>} />
      </div>
      <Panel title="المبيعات (برتقالي) ونقرات العمولة (أزرق) يومياً"><Bars data={series} /></Panel>
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="المنتجات الأكثر ربحية">
          <table className="table"><tbody>{m.topProducts.length ? m.topProducts.map((p) => <tr key={p.id}><td><Link className="hover:underline" href={`/admin/products/${p.id}`}>{p.title}</Link></td><td className="text-end font-semibold">{usd(p.profit)}</td></tr>) : <tr><td className="text-ink-400">لا توجد بيانات بعد</td></tr>}</tbody></table>
        </Panel>
        <Panel title="الموردون الأكثر مبيعاً">
          <table className="table"><tbody>{m.topSuppliers.length ? m.topSuppliers.map((s) => <tr key={s.id}><td>{s.name}</td><td className="text-end font-semibold">{usd(s.revenue)}</td></tr>) : <tr><td className="text-ink-400">لا توجد بيانات بعد</td></tr>}</tbody></table>
        </Panel>
        <Panel title="المبيعات حسب الدولة">
          <table className="table"><tbody>{m.salesByCountry.length ? m.salesByCountry.map((c) => <tr key={c.country}><td>{c.country}</td><td>{c.orders} طلب</td><td className="text-end font-semibold">{usd(c.revenue)}</td></tr>) : <tr><td className="text-ink-400">لا توجد بيانات بعد</td></tr>}</tbody></table>
        </Panel>
      </div>
      <Panel title="التنبيهات" actions={<ActionButton url="/api/v1/admin/notifications" body={{ all: true }} label="تعليم الكل كمقروء" />}>
        <div id="notifications" className="divide-y divide-ink-100 dark:divide-ink-800">
          {notes.length ? notes.map((n) => <div key={n.id} className={`flex items-start justify-between gap-3 py-2 text-sm ${n.isRead ? "opacity-60" : ""}`}><div><div className="font-medium">{n.title}</div>{n.body && <div className="text-xs text-ink-500">{n.body}</div>}</div><div className="shrink-0 text-xs text-ink-400">{dt(n.createdAt)} {n.link && <Link className="text-brand-600" href={n.link}>فتح</Link>}</div></div>) : <p className="text-sm text-ink-400">لا توجد تنبيهات</p>}
        </div>
      </Panel>
    </div>
  );
}
