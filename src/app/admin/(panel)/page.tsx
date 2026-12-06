import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { dashboardMetrics, dailySeries } from "@/lib/analytics";
import { db } from "@/lib/db";
import { Stat } from "@/components/ui";
import { PageHeader, Panel, usd, dt } from "@/components/admin/ui";
import { ActionButton } from "@/components/admin/Actions";
import { Icon } from "@/components/admin/icons";
export const dynamic = "force-dynamic";

function Bars({ data }: { data: { date: string; sales: number; clicks: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.sales));
  const maxC = Math.max(1, ...data.map((d) => d.clicks));
  return (
    <div className="flex h-48 items-end gap-1" dir="ltr">
      {data.map((d) => (
        <div key={d.date} className="group relative flex flex-1 items-end gap-px" title={`${d.date}: ${usd(d.sales)} · ${d.clicks} clicks`}>
          <div className="w-1/2 rounded-t-md bg-gradient-to-t from-orange-600 via-amber-500 to-amber-300 shadow-[0_-4px_12px_-4px_rgba(234,88,12,.5)]" style={{ height: `${(d.sales / max) * 100}%`, minHeight: d.sales ? 2 : 0 }} />
          <div className="w-1/2 rounded-t-md bg-gradient-to-t from-violet-700 via-violet-500 to-fuchsia-300 opacity-80" style={{ height: `${(d.clicks / maxC) * 100}%`, minHeight: d.clicks ? 2 : 0 }} />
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
      <PageHeader icon="dashboard" title="لوحة المعلومات" desc="جميع الأرقام محسوبة من بيانات المتجر الفعلية (بالدولار الأمريكي)."
        actions={[7, 30, 90, 365].map((d) => <Link key={d} href={`/admin?days=${d}`} className={d === days ? "btn-dark btn-sm" : "btn-ghost btn-sm"}>{d} يوم</Link>)} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Stat accent={0} icon={<Icon name="sales" className="h-[18px] w-[18px]" />} solid label="إجمالي المبيعات" value={usd(m.sales)} />
        <Stat accent={1} icon={<Icon name="commissions" className="h-[18px] w-[18px]" />} solid label="إجمالي العمولات" value={usd(m.commissions)} hint={`معلقة: ${usd(m.commissionsPending)}`} />
        <Stat accent={2} icon={<Icon name="profit" className="h-[18px] w-[18px]" />} solid label="صافي الأرباح" value={usd(m.netProfit)} tone={m.netProfit >= 0 ? "up" : "down"} hint="ربح الطلبات + العمولات المؤكدة − الإعلانات" />
        <Stat accent={3} icon={<Icon name="ordersCount" className="h-[18px] w-[18px]" />} solid label="عدد الطلبات" value={m.orders} />
        <Stat accent={4} icon={<Icon name="published" className="h-[18px] w-[18px]" />} solid label="المنتجات المنشورة" value={m.products} hint={pendingReview ? `${pendingReview} بانتظار المراجعة` : undefined} />
        <Stat accent={5} icon={<Icon name="activeSuppliers" className="h-[18px] w-[18px]" />} solid label="الموردون النشطون" value={m.suppliers} />
        <Stat accent={4} icon={<Icon name="visitors" className="h-[18px] w-[18px]" />} label="الزوار" value={m.visitors} />
        <Stat accent={0} icon={<Icon name="conversion" className="h-[18px] w-[18px]" />} label="معدل التحويل" value={pct(m.conversionRate)} />
        <Stat accent={1} icon={<Icon name="clicks" className="h-[18px] w-[18px]" />} label="نقرات روابط العمولة" value={m.affiliateClicks} hint={`${pct(m.affiliateCtr)} من الزوار`} />
        <Stat accent={3} icon={<Icon name="adSpend" className="h-[18px] w-[18px]" />} label="تكاليف الحملات" value={usd(m.adSpend)} />
        <Stat accent={2} icon={<Icon name="roi" className="h-[18px] w-[18px]" />} label="العائد على الاستثمار ROI" value={m.roi == null ? "—" : pct(m.roi)} tone={m.roi != null && m.roi >= 0 ? "up" : "down"} />
        <Stat accent={0} icon={<Icon name="roas" className="h-[18px] w-[18px]" />} label="العائد على الإنفاق ROAS" value={m.roas == null ? "—" : `${m.roas.toFixed(2)}x`} />
        <Stat accent={3} icon={<Icon name="returns" className="h-[18px] w-[18px]" />} label="الطلبات المرتجعة" value={m.returns} />
        <Stat accent={1} icon={<Icon name="due" className="h-[18px] w-[18px]" />} label="العمولات المستحقة" value={usd(m.commissionsDue)} />
        <Stat accent={2} icon={<Icon name="collected" className="h-[18px] w-[18px]" />} label="العمولات المحصّلة" value={usd(m.commissionsCollected)} />
        <Stat accent={5} icon={<Icon name="aiSuggest" className="h-[18px] w-[18px]" />} label="اقتراحات AI" value={pendingAi} hint={<Link href="/admin/ai" className="underline">مراجعة</Link>} />
      </div>
      <Panel title="المبيعات (ذهبي) ونقرات العمولة (بنفسجي) يومياً"><Bars data={series} /></Panel>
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
