import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { ADAPTERS, FEED_ONLY_PLATFORMS } from "@/adapters/registry";
import { PageHeader, Panel, StatusBadge, dt } from "@/components/admin/ui";
import { JsonForm, ActionButton } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("suppliers.manage");
  const rows = await db.supplier.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { offers: true } } } });
  return (
    <div className="space-y-6">
      <PageHeader icon="suppliers" title="الموردون والتكاملات" desc="كل مورد يُربط بواجهة API الرسمية أو ملف منتجات من شبكة العمولة. لا يُعتبر المورد متصلاً إلا بعد نجاح اختبار الاتصال." />
      <div className="card overflow-x-auto"><table className="table">
        <thead><tr><th>المورد</th><th>التكامل</th><th>النموذج</th><th>الحالة</th><th>مفعّل</th><th>المنتجات</th><th>آخر مزامنة</th><th /></tr></thead>
        <tbody>{rows.map((s) => (
          <tr key={s.id}>
            <td className="font-semibold"><Link className="hover:underline" href={`/admin/suppliers/${s.id}`}>{s.name}</Link>{s.isDemo && <span className="badge ms-2 bg-amber-100 text-amber-800">تجريبي</span>}<div className="max-w-xs truncate text-xs font-normal text-ink-400">{s.statusMessage}</div></td>
            <td className="text-xs">{ADAPTERS[s.adapter]?.name || s.adapter}</td>
            <td className="text-xs">{{ AFFILIATE: "عمولة", DROPSHIP: "دروب شيبنج", BOTH: "كلاهما" }[s.mode]}</td>
            <td><StatusBadge s={s.status} /></td>
            <td>{s.isActive ? "✓" : "—"}</td>
            <td>{s._count.offers}</td>
            <td className="text-xs">{dt(s.lastSyncAt)}</td>
            <td className="flex gap-1"><ActionButton url={`/api/v1/admin/suppliers/${s.id}/test`} label="اختبار" /><Link className="btn-ghost btn-sm" href={`/admin/suppliers/${s.id}`}>إعدادات</Link></td>
          </tr>))}
          {!rows.length && <tr><td colSpan={8} className="py-8 text-center text-ink-400">لم يتم إضافة موردين بعد</td></tr>}
        </tbody></table></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="إضافة مورد جديد">
          <JsonForm url="/api/v1/admin/suppliers" submitLabel="إضافة" resetOnDone fields={[
            { name: "name", label: "اسم المورد", required: true, placeholder: "مثال: AliExpress أو Noon (Admitad)" },
            { name: "adapter", label: "نوع التكامل", type: "select", required: true, options: [["", "اختر..."], ...Object.values(ADAPTERS).map((a) => [a.key, a.name] as [string, string])] },
            { name: "websiteUrl", label: "رابط الموقع", dir: "ltr", full: true },
          ]} />
        </Panel>
        <Panel title="أنواع التكامل المتاحة">
          <ul className="space-y-3 text-sm">
            {Object.values(ADAPTERS).map((a) => <li key={a.key}><b>{a.name}</b> — <span className="text-ink-500">{a.accessNote}</span> <a className="text-xs text-brand-600" href={a.docsUrl} target="_blank" rel="noopener">التوثيق ↗</a></li>)}
            <li className="rounded-xl bg-ink-50 p-3 text-xs dark:bg-ink-800"><b>منصات بدون API منتجات عامة:</b> {FEED_ONLY_PLATFORMS.map((f) => `${f.name} (عبر ${f.network})`).join("، ")}. تُربط باستخدام نوع «Product Feed».</li>
          </ul>
        </Panel>
      </div>
    </div>
  );
}
