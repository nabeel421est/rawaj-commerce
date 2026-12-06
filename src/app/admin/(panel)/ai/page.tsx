import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { aiEnabled } from "@/lib/ai";
import { getSettings } from "@/lib/settings";
import { PageHeader, Panel, StatusBadge, dt } from "@/components/admin/ui";
import { ActionButton, JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
const KIND: Record<string, string> = { product: "🛒 منتج مقترح", price: "💲 سعر مقترح", campaign: "📣 حملة مقترحة", supplier_warning: "⚠️ مورد/بائع منخفض التقييم", category: "🗂 تصنيف مقترح" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await adminGuard("ai.run");
  const sp = await searchParams; const status = sp.status || "pending";
  const [sugs, reports, s] = await Promise.all([
    db.aiSuggestion.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.aiReport.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    getSettings(["ai.autoPublish", "ai.targetCountries", "ai.minMarginPercent", "ai.dailyReport"]),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader icon="ai" title="وكيل الذكاء الاصطناعي للتجارة" desc={aiEnabled() ? "يعمل على بيانات حقيقية من الموردين المتصلين فقط. كل اقتراح يمكن اعتماده أو رفضه." : "⚠️ OPENAI_API_KEY غير مضبوط: يعمل البحث بترتيب حسابي بسيط (الهامش × التقييم)، وتتعطل الكتابة والترجمة والحملات."} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="تشغيل المهام" className="xl:col-span-2">
          <div className="space-y-4">
            <JsonForm url="/api/v1/admin/ai" submitLabel="🔍 بحث عن منتجات رائجة وعالية الربح" wrapId="aiResearch" fields={[{ name: "keywords", label: "كلمات/مجالات البحث (اختياري، مفصولة بفاصلة)", type: "list", full: true, placeholder: "smart watch, kitchen gadgets, abaya, oud perfume" }]} />
            <div className="flex flex-wrap gap-2">
              <ActionButton url="/api/v1/admin/ai" body={{ action: "prices" }} label="💲 اقتراح أسعار البيع ومقارنة المنافسين" className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "categories" }} label="🗂 تحسين تصنيف المنتجات" className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "campaigns", channel: "meta" }} label="📣 اقتراح حملات Meta" className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "campaigns", channel: "tiktok" }} label="📣 اقتراح حملات TikTok" className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "campaigns", channel: "google" }} label="📣 اقتراح حملات Google" className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "report" }} label="📄 إنشاء تقرير فرص الربح الآن" className="btn-ghost" />
            </div>
          </div>
        </Panel>
        <Panel title="سياسة النشر">
          <JsonForm url="/api/v1/admin/settings" method="PUT" initial={{ auto: s["ai.autoPublish"], countries: s["ai.targetCountries"], margin: s["ai.minMarginPercent"], daily: s["ai.dailyReport"] }}
            wrapId="aiSettings"
            fields={[{ name: "auto", label: "النشر التلقائي للمنتجات المقترحة (بدون مراجعة)", type: "checkbox", full: true }, { name: "countries", label: "الدول المستهدفة", type: "list", full: true }, { name: "margin", label: "أقل هامش ربح مقبول %", type: "number" }, { name: "daily", label: "تقرير يومي تلقائي", type: "checkbox" }]} />
          <p className="mt-3 text-xs text-ink-500">الحملات الإعلانية المدفوعة لا تُطلق تلقائياً أبداً؛ الاعتماد يتطلب صلاحية «اعتماد الحملات».</p>
        </Panel>
      </div>
      <Panel title="الاقتراحات" actions={<div className="flex gap-1">{["pending", "applied", "rejected"].map((st) => <a key={st} href={`?status=${st}`} className={st === status ? "btn-dark btn-sm" : "btn-ghost btn-sm"}><StatusBadge s={st} /></a>)}</div>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sugs.map((x) => { const p = x.payload as Record<string, unknown>; return (
            <div key={x.id} className="flex flex-col gap-2 rounded-xl border border-ink-200 p-3 text-sm dark:border-ink-700">
              <div className="text-xs text-ink-500">{KIND[x.kind] || x.kind} · {dt(x.createdAt)}</div>
              {typeof p.image === "string" && <img src={p.image} alt="" className="h-32 w-full rounded-lg object-cover" />}
              <div className="font-semibold" dir="auto">{x.title}</div>
              {x.reasoning && <p className="text-xs text-ink-600 dark:text-ink-300">{x.reasoning}</p>}
              {x.kind === "product" && <div className="flex flex-wrap gap-2 text-xs"><span>التكلفة ${String(p.costUsd)}</span><span>البيع المقترح ${String(p.suggestedPriceUsd ?? p.estSaleUsd)}</span><span>هامش {String(p.estMarginPct)}%</span>{p.rating ? <span>⭐ {String(p.rating)}</span> : null}<span>نقاط {String(p.score)}</span><span>{String(p.supplier)}</span></div>}
              {x.kind === "price" && <div className="text-xs">الحالي ${String(p.currentUsd)} ← المقترح <b>${String(p.suggestedPriceUsd)}</b></div>}
              {x.kind === "campaign" && <div className="text-xs">الميزانية اليومية ${String(p.budgetDailyUsd)} · {String(p.channel)}</div>}
              {x.kind === "category" && <div className="text-xs">← {String(p.categoryName)}</div>}
              {x.status === "pending" && <div className="mt-auto flex gap-2 pt-2">{x.kind !== "supplier_warning" && <ActionButton url={`/api/v1/admin/ai/suggestions/${x.id}`} body={{ decision: "approve" }} label={x.kind === "product" ? "اعتماد واستيراد" : "اعتماد"} className="btn-primary btn-sm" />}<ActionButton url={`/api/v1/admin/ai/suggestions/${x.id}`} body={{ decision: "reject" }} label={x.kind === "supplier_warning" ? "تم الاطلاع" : "رفض"} /></div>}
            </div>); })}
          {!sugs.length && <p className="text-sm text-ink-400">لا توجد اقتراحات.</p>}
        </div>
      </Panel>
      <Panel title="التقارير">{reports.map((r) => <details key={r.id} className="mb-2 rounded-xl bg-ink-50 p-3 dark:bg-ink-800"><summary className="cursor-pointer text-sm font-semibold">{r.type === "daily" ? "📄 التقرير اليومي" : "📈 تحليل اتجاهات السوق"} — {dt(r.createdAt)}</summary><div className="mt-2 whitespace-pre-wrap text-sm leading-7">{r.content}</div></details>)}{!reports.length && <p className="text-sm text-ink-400">لا توجد تقارير بعد.</p>}</Panel>
    </div>
  );
}
