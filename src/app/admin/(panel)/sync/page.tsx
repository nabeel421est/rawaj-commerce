import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getQueue } from "@/lib/queue";
import { PageHeader, Panel, StatusBadge, dt, KpiStrip, G } from "@/components/admin/ui";
import { CircleCheckBig, CircleX, Activity, Timer, ListChecks, CalendarClock, ScrollText } from "lucide-react";
import { ActionButton, JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await adminGuard("suppliers.manage");
  const sp = await searchParams;
  const [logs, s, suppliers] = await Promise.all([
    db.syncLog.findMany({ where: sp.status ? { status: sp.status } : {}, orderBy: { startedAt: "desc" }, take: 100, include: { supplier: { select: { name: true } } } }),
    getSettings(["sync.priceChangeAlertPercent", "sync.autoHideOutOfStock", "sync.autoRepriceDropship", "sync.linkCheckEnabled"]),
    db.supplier.findMany({ where: { isActive: true }, select: { id: true, name: true, syncIntervalMin: true, lastSyncAt: true, status: true } }),
  ]);
  const since = new Date(Date.now() - 864e5);
  const [ok24, err24] = await Promise.all([db.syncLog.count({ where: { startedAt: { gte: since }, status: "success" } }), db.syncLog.count({ where: { startedAt: { gte: since }, status: { in: ["error", "partial"] } } })]);
  const q = getQueue(); const counts = q ? await q.getJobCounts("waiting", "active", "failed", "delayed").catch(() => null) : null;
  return (
    <div className="space-y-6">
      <PageHeader icon="sync" title="المزامنة والسجلات" desc={counts ? `العامل الخلفي: ${counts.active} نشط · ${counts.waiting} بالانتظار · ${counts.failed} فشل` : "⚠️ Redis غير مهيأ — المهام تعمل مباشرة عند الطلب فقط. شغّل العامل (worker) للمزامنة التلقائية."}
        actions={<>
          <ActionButton url="/api/v1/admin/jobs" body={{ job: "sync.all" }} label="مزامنة المستحق الآن" className="btn-dark" />
          <ActionButton url="/api/v1/admin/jobs" body={{ job: "links.check" }} label="فحص الروابط المعطلة" />
          <ActionButton url="/api/v1/admin/jobs" body={{ job: "fx.refresh" }} label="تحديث أسعار الصرف" />
          <ActionButton url="/api/v1/admin/jobs" body={{ job: "order.track" }} label="تحديث تتبع الشحنات" />
          <ActionButton url="/api/v1/admin/jobs" body={{ job: "alerts.price" }} label="إرسال تنبيهات الأسعار" />
        </>} />
      <KpiStrip items={[
        { label: "مزامنات ناجحة (24 ساعة)", value: ok24, icon: CircleCheckBig, grad: G.green, href: "?status=success" },
        { label: "أخطاء (24 ساعة)", value: err24, icon: CircleX, grad: G.pink, href: "?status=error" },
        { label: "مهام نشطة الآن", value: counts ? counts.active : "—", icon: Activity, grad: G.blue, hint: counts ? `${counts.waiting} بالانتظار` : "Redis غير مهيأ" },
        { label: "موردون قيد المزامنة", value: suppliers.length, icon: Timer, grad: G.violet },
      ]} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel icon={<ListChecks className="h-[22px] w-[22px]" />} accent={2} title="قواعد المزامنة">
          <JsonForm url="/api/v1/admin/settings" method="PUT" wrapId="syncSettings"
            initial={{ alert: s["sync.priceChangeAlertPercent"], hide: s["sync.autoHideOutOfStock"], reprice: s["sync.autoRepriceDropship"], links: s["sync.linkCheckEnabled"] }}
            fields={[{ name: "alert", label: "تنبيه عند تغير سعر المورد بنسبة ≥ %", type: "number" }, { name: "hide", label: "إخفاء المنتجات غير المتوفرة تلقائياً وإعادة إظهارها عند توفرها", type: "checkbox", full: true }, { name: "reprice", label: "إعادة تسعير منتجات الدروب شيبنج تلقائياً حسب قواعد الهامش", type: "checkbox", full: true }, { name: "links", label: "فحص الروابط المعطلة يومياً", type: "checkbox", full: true }]} />
        </Panel>
        <Panel icon={<CalendarClock className="h-[22px] w-[22px]" />} accent={4} title="دورية المزامنة لكل مورد">
          <table className="table"><tbody>{suppliers.map((x) => <tr key={x.id}><td><Link className="hover:underline" href={`/admin/suppliers/${x.id}`}>{x.name}</Link></td><td><StatusBadge s={x.status} /></td><td className="text-xs">كل {x.syncIntervalMin} دقيقة</td><td className="text-xs">{dt(x.lastSyncAt)}</td></tr>)}</tbody></table>
        </Panel>
      </div>
      <Panel icon={<ScrollText className="h-[22px] w-[22px]" />} accent={1} title="سجل المزامنة والأخطاء" actions={<div className="flex gap-1 text-xs">{["", "error", "partial", "success"].map((st) => <Link key={st} className={sp.status === st || (!sp.status && !st) ? "btn-dark btn-sm" : "btn-ghost btn-sm"} href={st ? `?status=${st}` : "?"}>{({ "": "الكل", error: "أخطاء", partial: "جزئي", success: "ناجح" } as Record<string, string>)[st]}</Link>)}</div>}>
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>الوقت</th><th>المورد</th><th>النوع</th><th>الحالة</th><th>المدة</th><th>التفاصيل</th></tr></thead>
          <tbody>{logs.map((l) => <tr key={l.id}><td className="whitespace-nowrap text-xs">{dt(l.startedAt)}</td><td className="text-xs">{l.supplier?.name || "—"}</td><td className="text-xs">{l.type}</td><td><StatusBadge s={l.status} /></td><td className="text-xs">{l.finishedAt ? `${Math.round((l.finishedAt.getTime() - l.startedAt.getTime()) / 1000)}s` : "…"}</td><td className="max-w-lg whitespace-pre-wrap text-xs">{l.message}{l.stats ? <div className="text-ink-400" dir="ltr">{JSON.stringify(l.stats)}</div> : null}</td></tr>)}</tbody></table></div>
      </Panel>
    </div>
  );
}
