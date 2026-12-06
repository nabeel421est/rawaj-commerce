import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getAdapter, FEED_ONLY_PLATFORMS } from "@/adapters/registry";
import { PageHeader } from "@/components/admin/ui";
import { ImportPanel } from "@/components/admin/ImportPanel";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("import.run");
  const [suppliers, cats] = await Promise.all([db.supplier.findMany({ orderBy: { name: "asc" } }), db.category.findMany({ orderBy: { nameAr: "asc" } })]);
  return (
    <div>
      <PageHeader icon="import" title="استيراد المنتجات" desc="من الموردين المربوطين فعلياً فقط. يتم استيراد البيانات المسموح بها عبر API الرسمية." />
      <ImportPanel categories={cats.map((c) => ({ id: c.id, name: `${c.icon || ""} ${c.nameAr}` }))} feedOnly={FEED_ONLY_PLATFORMS.map((f) => `${f.name} (${f.network})`)}
        suppliers={suppliers.map((s) => { const a = getAdapter(s.adapter); return { id: s.id, name: s.name, adapter: s.adapter, connected: s.status === "CONNECTED" && s.isActive, isDemo: s.isDemo, capabilities: a.capabilities }; })} />
    </div>
  );
}
