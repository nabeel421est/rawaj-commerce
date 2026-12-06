import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { PageHeader, Panel, StatusBadge, dt, KpiStrip, G } from "@/components/admin/ui";
import { MousePointerClick, Hourglass, BadgeCheck, Wallet, ChartColumn, Webhook, ReceiptText } from "lucide-react";
import { ActionButton } from "@/components/admin/Actions";
import { CommissionImport } from "@/components/admin/CommissionImport";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("affiliate.manage");
  const since = new Date(Date.now() - 30 * 864e5);
  const [bySupplier, byCountry, commissions, totals] = await Promise.all([
    db.$queryRaw<{ name: string | null; clicks: number; conv: number; amount: number }[]>`SELECT s.name, COUNT(DISTINCT c.id)::int AS clicks, COUNT(DISTINCT m.id)::int AS conv, COALESCE(SUM(m.amount),0)::float AS amount
      FROM "AffiliateClick" c LEFT JOIN "Supplier" s ON s.id=c."supplierId" LEFT JOIN "Commission" m ON m."clickId"=c."clickId" AND m.status <> 'CANCELLED' WHERE c."createdAt" >= ${since} GROUP BY s.name ORDER BY clicks DESC`,
    db.affiliateClick.groupBy({ by: ["country"], where: { createdAt: { gte: since } }, _count: true, orderBy: { _count: { country: "desc" } }, take: 10 }),
    db.commission.findMany({ orderBy: { occurredAt: "desc" }, take: 100 }),
    db.commission.groupBy({ by: ["status", "currency"], _sum: { amount: true } }),
  ]);
  const base = process.env.APP_URL || "https://your-domain";
  const sum = (st: string) => totals.filter((t) => t.status === st).map((t) => `${Number(t._sum.amount || 0).toFixed(2)} ${t.currency}`).join(" · ") || "0";
  const clicks30 = bySupplier.reduce((a, r) => a + r.clicks, 0), conv30 = bySupplier.reduce((a, r) => a + r.conv, 0);
  return (
    <div className="space-y-6">
      <PageHeader icon="affiliate" title="العمولات وتتبع النقرات" desc="كل نقرة على «اشترِ من المتجر» تمر عبر /go/ وتُسجل بمعرّف فريد (clickId) يُرسل لشبكة العمولة لربط التحويل بالنقرة." />
      <KpiStrip items={[
        { label: "نقرات آخر 30 يوماً", value: clicks30, icon: MousePointerClick, grad: G.blue, hint: `${conv30} تحويل · ${clicks30 ? ((conv30 / clicks30) * 100).toFixed(1) : 0}%` },
        { label: "عمولات معلقة", value: sum("PENDING"), icon: Hourglass, grad: G.orange },
        { label: "عمولات مؤكدة", value: sum("CONFIRMED"), icon: BadgeCheck, grad: G.green },
        { label: "عمولات محصّلة", value: sum("PAID"), icon: Wallet, grad: G.violet },
      ]} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel icon={<ChartColumn className="h-[22px] w-[22px]" />} accent={4} title="آخر 30 يوماً حسب المورد"><table className="table"><thead><tr><th>المورد</th><th>النقرات</th><th>التحويلات</th><th>معدل التحويل</th><th>العمولات</th></tr></thead><tbody>
          {bySupplier.map((r, i) => <tr key={i}><td>{r.name || "—"}</td><td>{r.clicks}</td><td>{r.conv}</td><td>{r.clicks ? ((r.conv / r.clicks) * 100).toFixed(2) : 0}%</td><td>{r.amount.toFixed(2)}</td></tr>)}
          {!bySupplier.length && <tr><td colSpan={5} className="text-center text-ink-400">لا توجد نقرات بعد</td></tr>}</tbody></table>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">{byCountry.map((c) => <span key={c.country || "x"} className="badge bg-gradient-to-l from-sky-50 to-violet-50 ring-1 ring-violet-100 dark:from-white/5 dark:to-white/5 dark:ring-white/10">{c.country || "?"}: {c._count}</span>)}</div></Panel>
        <Panel icon={<Webhook className="h-[22px] w-[22px]" />} accent={2} title="ربط شبكات العمولة">
          <div className="space-y-3 text-sm">
            <p><b>1) Postback تلقائي (S2S):</b> ضع هذا الرابط في إعدادات الشبكة واستبدل المتغيرات حسب صيغة الشبكة:</p>
            <code className="block break-all rounded-lg bg-ink-100 p-2 text-xs dark:bg-ink-800" dir="ltr">{base}/api/v1/webhooks/affiliate/NETWORK?secret=AFFILIATE_POSTBACK_SECRET&tx={"{transaction_id}"}&sub={"{subid}"}&amount={"{payout}"}&sale={"{order_amount}"}&currency={"{currency}"}&status={"{status}"}</code>
            <p className="text-xs text-ink-500">{process.env.AFFILIATE_POSTBACK_SECRET ? "✓ تم ضبط AFFILIATE_POSTBACK_SECRET" : "⚠️ لم يتم ضبط AFFILIATE_POSTBACK_SECRET في ملف البيئة — الـ Postback معطل"}</p>
            <p><b>2) استيراد تقرير CSV</b> من لوحة الشبكة (Admitad, Awin, Impact, AliExpress Portals, Amazon Associates...):</p>
            <CommissionImport />
          </div>
        </Panel>
      </div>
      <Panel icon={<ReceiptText className="h-[22px] w-[22px]" />} accent={0} title="سجل العمولات" desc="المعلقة والمؤكدة والملغاة والمدفوعة.">
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>التاريخ</th><th>الشبكة</th><th>رقم العملية</th><th>الدولة</th><th>قيمة البيع</th><th>العمولة</th><th>الحالة</th><th /></tr></thead><tbody>
          {commissions.map((c) => <tr key={c.id}><td className="text-xs">{dt(c.occurredAt)}</td><td>{c.network}</td><td className="text-xs" dir="ltr">{c.externalId}</td><td>{c.country || "—"}</td><td>{Number(c.orderAmount)} {c.currency}</td><td className="font-semibold">{Number(c.amount)} {c.currency}</td><td><StatusBadge s={c.status} /></td>
            <td className="flex gap-1">{c.status === "CONFIRMED" && <ActionButton url={`/api/v1/admin/commissions/${c.id}`} method="PATCH" body={{ status: "PAID" }} label="تم التحصيل" />}{c.status === "PENDING" && <ActionButton url={`/api/v1/admin/commissions/${c.id}`} method="PATCH" body={{ status: "CONFIRMED" }} label="تأكيد" />}{c.status !== "CANCELLED" && <ActionButton url={`/api/v1/admin/commissions/${c.id}`} method="PATCH" body={{ status: "CANCELLED" }} label="إلغاء" />}</td></tr>)}
          {!commissions.length && <tr><td colSpan={8} className="py-6 text-center text-ink-400">لا توجد عمولات مسجلة. تظهر هنا عند استلام Postback أو استيراد تقرير من الشبكة.</td></tr>}</tbody></table></div>
      </Panel>
    </div>
  );
}
