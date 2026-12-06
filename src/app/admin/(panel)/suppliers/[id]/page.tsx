import { notFound } from "next/navigation";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getAdapter } from "@/adapters/registry";
import { decryptJson, mask } from "@/lib/crypto";
import { PageHeader, Panel, StatusBadge, dt } from "@/components/admin/ui";
import { JsonForm, ActionButton } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await adminGuard("suppliers.manage");
  const { id } = await params;
  const s = await db.supplier.findUnique({ where: { id } }); if (!s) notFound();
  const a = getAdapter(s.adapter);
  const creds = decryptJson<Record<string, string>>(s.credentialsEnc) ?? {};
  const [logs, stats] = await Promise.all([
    db.syncLog.findMany({ where: { supplierId: id }, orderBy: { startedAt: "desc" }, take: 30 }),
    db.offer.groupBy({ by: ["inStock", "linkStatus"], where: { supplierId: id }, _count: true }),
  ]);
  const cfg = s.config as Record<string, string>;
  return (
    <div className="space-y-6">
      <PageHeader title={s.name} desc={<span className="flex flex-wrap items-center gap-2"><StatusBadge s={s.status} /> {s.statusMessage} · {a.name}</span>} actions={<>
        <ActionButton url={`/api/v1/admin/suppliers/${s.id}/test`} label="🔌 اختبار الاتصال" className="btn-dark" />
        <ActionButton url={`/api/v1/admin/suppliers/${s.id}/sync`} label="🔄 مزامنة الآن" className="btn-ghost" />
        <ActionButton url={`/api/v1/admin/suppliers/${s.id}`} method="PATCH" body={{ isActive: !s.isActive }} label={s.isActive ? "إيقاف المورد" : "تفعيل المورد"} className={s.isActive ? "btn-ghost" : "btn-primary"} />
        <ActionButton url={`/api/v1/admin/suppliers/${s.id}`} method="DELETE" label="حذف" className="btn-danger" confirm="حذف المورد وجميع عروضه؟" />
      </>} />
      <div className="flex flex-wrap gap-2 text-xs">{stats.map((x, i) => <span key={i} className="badge bg-ink-100 dark:bg-ink-800">{x.inStock ? "متوفر" : "غير متوفر"} / رابط {x.linkStatus}: {x._count}</span>)}</div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="🔐 بيانات API (مشفرة)">
          <p className="mb-3 text-xs text-ink-500">{a.accessNote} <a className="text-brand-600" href={a.docsUrl} target="_blank" rel="noopener">التوثيق الرسمي ↗</a></p>
          {a.credentialFields.length ? (
            <JsonForm url={`/api/v1/admin/suppliers/${s.id}`} method="PATCH" submitLabel="حفظ بيانات الاعتماد" wrapId="supplierCredentials"
              initial={Object.fromEntries(a.credentialFields.map((f) => [f.key, f.secret ? mask(creds[f.key]) : creds[f.key] || ""]))}
              fields={a.credentialFields.map((f) => ({ name: f.key, label: f.label, required: f.required && !creds[f.key], help: f.secret ? `${f.help ? f.help + " — " : ""}القيم السرية تظهر مخفية؛ اتركها كما هي لعدم تغييرها` : f.help, dir: "ltr" as const, type: f.key === "privateKey" ? "textarea" as const : "text" as const, full: true }))} />
          ) : <p className="text-sm">لا يتطلب بيانات اعتماد.</p>}
        </Panel>
        <Panel title="⚙️ الإعدادات">
          <JsonForm url={`/api/v1/admin/suppliers/${s.id}`} method="PATCH"
            initial={{ name: s.name, websiteUrl: s.websiteUrl, mode: s.mode, affiliateId: s.affiliateId, commissionRate: Number(s.commissionRate), countries: s.countries, shippingMethods: s.shippingMethods, deliveryDaysMin: s.deliveryDaysMin, deliveryDaysMax: s.deliveryDaysMax, syncIntervalMin: s.syncIntervalMin, rateLimitPerMin: s.rateLimitPerMin, allowedCategories: s.allowedCategories, blockedKeywords: s.blockedKeywords, ...Object.fromEntries((a.configFields || []).map((f) => [`cfg_${f.key}`, cfg[f.key] ?? f.default ?? ""])) }}
            wrapId="supplierConfig"
            fields={[
              { name: "name", label: "الاسم" }, { name: "websiteUrl", label: "رابط الموقع", dir: "ltr" },
              { name: "mode", label: "نموذج الربح", type: "select", options: [["AFFILIATE", "تسويق بالعمولة"], ["DROPSHIP", "دروب شيبنج"], ["BOTH", "كلاهما"]] },
              { name: "affiliateId", label: "Affiliate ID / Tracking ID / Partner Tag", dir: "ltr" },
              { name: "commissionRate", label: "نسبة العمولة الافتراضية %", type: "number" },
              { name: "countries", label: "الدول المدعومة (فارغ = الكل)", type: "list", help: "BH, SA, AE, KW, QA, OM" },
              { name: "shippingMethods", label: "طرق الشحن", type: "list" },
              { name: "deliveryDaysMin", label: "أقل مدة توصيل (يوم)", type: "number" }, { name: "deliveryDaysMax", label: "أقصى مدة توصيل (يوم)", type: "number" },
              { name: "syncIntervalMin", label: "دورية المزامنة (دقيقة)", type: "number", help: "التزم بحدود الاستخدام لدى المورد" },
              { name: "rateLimitPerMin", label: "حد الطلبات في الدقيقة", type: "number" },
              { name: "allowedCategories", label: "الفئات المسموح استيرادها", type: "list" }, { name: "blockedKeywords", label: "كلمات محظورة (لن تُستورد)", type: "list" },
              ...(a.configFields || []).map((f) => ({ name: `cfg_${f.key}`, label: f.label, help: f.help, type: (f.type === "select" ? "select" : f.type === "textarea" ? "textarea" : "text") as "select" | "textarea" | "text", options: f.options, dir: "ltr" as const, full: true })),
            ]} />
        </Panel>
      </div>
      <Panel title="سجل العمليات والأخطاء">
        <table className="table"><thead><tr><th>الوقت</th><th>النوع</th><th>الحالة</th><th>التفاصيل</th></tr></thead>
          <tbody>{logs.map((l) => <tr key={l.id}><td className="whitespace-nowrap text-xs">{dt(l.startedAt)}</td><td className="text-xs">{l.type}</td><td><StatusBadge s={l.status} /></td><td className="max-w-xl whitespace-pre-wrap text-xs">{l.message}{l.stats ? <div className="text-ink-400" dir="ltr">{JSON.stringify(l.stats)}</div> : null}</td></tr>)}
            {!logs.length && <tr><td colSpan={4} className="text-center text-ink-400">لا توجد سجلات</td></tr>}</tbody></table>
      </Panel>
    </div>
  );
}
