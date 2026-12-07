import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getAdapter, FEED_ONLY_PLATFORMS } from "@/adapters/registry";
import { PageHeader, KpiStrip, G, Panel } from "@/components/admin/ui";
import { CategoryImport } from "@/components/admin/CategoryImport";
import { Plug, PackageOpen, CalendarPlus, FolderTree, Zap } from "lucide-react";
import { ImportPanel } from "@/components/admin/ImportPanel";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("import.run");
  const [suppliers, cats, products, recent] = await Promise.all([db.supplier.findMany({ orderBy: { name: "asc" } }), db.category.findMany({ orderBy: { sortOrder: "asc" } }), db.product.count(), db.product.count({ where: { createdAt: { gte: new Date(Date.now() - 7 * 864e5) } } })]);
  const lastRun = await db.syncLog.findFirst({ where: { OR: [{ type: "import", message: { startsWith: "استيراد حسب التصنيف" } }, { type: "import.byCategory" }] }, orderBy: { startedAt: "desc" } });
  const lastResults = ((lastRun?.stats as { results?: { category: string; imported: number; note?: string }[] } | null)?.results) ?? [];
  const connected = suppliers.filter((s) => s.status === "CONNECTED" && s.isActive).length;
  return (
    <div>
      <PageHeader icon="import" title="استيراد المنتجات" desc="من الموردين المربوطين فعلياً فقط. يتم استيراد البيانات المسموح بها عبر API الرسمية." />
      <KpiStrip items={[
        { label: "موردون متصلون", value: `${connected} / ${suppliers.length}`, icon: Plug, grad: G.green, href: "/admin/suppliers" },
        { label: "إجمالي المنتجات", value: products, icon: PackageOpen, grad: G.orange, href: "/admin/products" },
        { label: "مستورد آخر 7 أيام", value: recent, icon: CalendarPlus, grad: G.blue },
        { label: "الفئات", value: cats.length, icon: FolderTree, grad: G.violet, href: "/admin/settings#categories" },
      ]} />
      <Panel id="by-category" icon={<Zap className="h-[22px] w-[22px]" />} accent={1} title="استيراد سريع حسب التصنيف والسعر" desc="اختر التصنيفات، وأقصى سعر، وعدد المنتجات لكل تصنيف." className="mb-6">
        <CategoryImport categories={cats.filter((c) => !c.parentId).map((c) => ({ id: c.id, name: `${c.icon || ""} ${c.nameAr}` }))}
          suppliers={suppliers.filter((s) => s.status === "CONNECTED" && s.isActive && getAdapter(s.adapter).bestSellers).sort((x, y) => Number(x.isDemo) - Number(y.isDemo)).map((s) => ({ id: s.id, name: `${s.name}${s.isDemo ? " (تجريبي)" : ""}` }))} />
        {lastRun && (
          <div className="mt-5 space-y-2 border-t border-ink-100 pt-4 dark:border-ink-800">
            <div className="text-xs font-semibold text-ink-500">آخر تشغيل: {lastRun.startedAt.toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bahrain" })}</div>
            {lastResults.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {lastResults.map((r) => (
                  <div key={r.category} className={`rounded-xl p-2.5 text-xs ring-1 ${r.imported ? "bg-emerald-50 ring-emerald-200 dark:bg-emerald-500/10 dark:ring-emerald-500/30" : "bg-rose-50 ring-rose-200 dark:bg-rose-500/10 dark:ring-rose-500/30"}`}>
                    <b>{r.category}: {r.imported}</b>{r.note && <div className="mt-0.5 break-words text-ink-600 dark:text-ink-300" dir="auto">{r.note}</div>}
                  </div>
                ))}
              </div>
            ) : <p className="break-words text-xs text-ink-600" dir="auto">{lastRun.message}</p>}
          </div>
        )}
      </Panel>
      <ImportPanel categories={cats.map((c) => ({ id: c.id, name: `${c.icon || ""} ${c.nameAr}` }))} feedOnly={FEED_ONLY_PLATFORMS.map((f) => `${f.name} (${f.network})`)}
        suppliers={suppliers.map((s) => { const a = getAdapter(s.adapter); return { id: s.id, name: s.name, adapter: s.adapter, connected: s.status === "CONNECTED" && s.isActive, isDemo: s.isDemo, capabilities: a.capabilities }; })} />
    </div>
  );
}
