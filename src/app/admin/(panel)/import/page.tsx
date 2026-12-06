import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getAdapter, FEED_ONLY_PLATFORMS } from "@/adapters/registry";
import { PageHeader, KpiStrip, G } from "@/components/admin/ui";
import { Plug, PackageOpen, CalendarPlus, FolderTree } from "lucide-react";
import { ImportPanel } from "@/components/admin/ImportPanel";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("import.run");
  const [suppliers, cats, products, recent] = await Promise.all([db.supplier.findMany({ orderBy: { name: "asc" } }), db.category.findMany({ orderBy: { nameAr: "asc" } }), db.product.count(), db.product.count({ where: { createdAt: { gte: new Date(Date.now() - 7 * 864e5) } } })]);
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
      <ImportPanel categories={cats.map((c) => ({ id: c.id, name: `${c.icon || ""} ${c.nameAr}` }))} feedOnly={FEED_ONLY_PLATFORMS.map((f) => `${f.name} (${f.network})`)}
        suppliers={suppliers.map((s) => { const a = getAdapter(s.adapter); return { id: s.id, name: s.name, adapter: s.adapter, connected: s.status === "CONNECTED" && s.isActive, isDemo: s.isDemo, capabilities: a.capabilities }; })} />
    </div>
  );
}
