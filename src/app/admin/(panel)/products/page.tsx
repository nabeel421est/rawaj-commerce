import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import type { Prisma, ProductStatus } from "@prisma/client";
import { PageHeader } from "@/components/admin/ui";
import { ProductTable } from "@/components/admin/ProductTable";
import { Sparkles, Layers, Clock3, CircleCheckBig, EyeOff, PencilLine, Archive, Search, LayoutGrid, Rows3, Unlink, SlidersHorizontal, PackagePlus } from "lucide-react";
export const dynamic = "force-dynamic";

const TABS = [
  ["", "الكل", Layers, "from-violet-500 via-fuchsia-500 to-pink-500"],
  ["PENDING_REVIEW", "بانتظار المراجعة", Clock3, "from-amber-400 via-orange-500 to-rose-500"],
  ["PUBLISHED", "منشور", CircleCheckBig, "from-emerald-400 via-teal-500 to-cyan-500"],
  ["HIDDEN", "مخفي", EyeOff, "from-slate-400 via-slate-500 to-indigo-500"],
  ["DRAFT", "مسودة", PencilLine, "from-sky-400 via-blue-500 to-indigo-500"],
  ["ARCHIVED", "مؤرشف", Archive, "from-zinc-400 via-stone-500 to-neutral-600"],
] as const;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await adminGuard("products.manage");
  const sp = await searchParams; const page = Math.max(1, +(sp.page || 1));
  const view = sp.view === "table" ? "table" : "grid";
  const where: Prisma.ProductWhereInput = {};
  if (sp.status) where.status = sp.status as ProductStatus;
  if (sp.q) where.OR = [{ titleEn: { contains: sp.q, mode: "insensitive" } }, { titleAr: { contains: sp.q, mode: "insensitive" } }];
  if (sp.supplier) where.offers = { some: { supplierId: sp.supplier } };
  if (sp.ai) where.aiGenerated = true;
  if (sp.dup) where.duplicateOfId = { not: null };
  if (sp.broken) where.offers = { some: { linkStatus: "broken" } };
  const [rows, total, suppliers, byStatus, broken] = await Promise.all([
    db.product.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * 48, take: 48, include: { offers: { select: { id: true, supplierPrice: true, currency: true, type: true, inStock: true, linkStatus: true, supplier: { select: { name: true } } } }, category: { select: { nameAr: true, icon: true } } } }),
    db.product.count({ where }), db.supplier.findMany({ select: { id: true, name: true } }),
    db.product.groupBy({ by: ["status"], _count: { _all: true } }),
    db.product.count({ where: { offers: { some: { linkStatus: "broken" } } } }),
  ]);
  const counts: Record<string, number> = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all]));
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const qs = (o: Record<string, string | number | undefined>) => {
    const m = { ...sp, ...o } as Record<string, string | number | undefined>;
    return `?${new URLSearchParams(Object.entries(m).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]))}`;
  };
  return (
    <div className="space-y-5">
      <PageHeader icon="products" title="المنتجات" desc={`${all} منتج في المتجر · ${total} في هذا العرض`} actions={<Link href="/admin/import" className="btn-primary"><PackagePlus className="h-4 w-4" /> استيراد منتجات</Link>} />

      <div className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-6">
        {TABS.map(([v, l, I, g]) => {
          const on = (sp.status || "") === v;
          const n = v ? counts[v] || 0 : all;
          return (
            <Link key={v || "all"} href={qs({ status: v || undefined, page: undefined })} className={`group relative overflow-hidden rounded-2xl p-2.5 transition sm:p-3.5 duration-300 hover:-translate-y-0.5 ${on ? `bg-gradient-to-br ${g} text-white shadow-lg shadow-fuchsia-500/25` : "card"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`grid h-8 w-8 place-items-center rounded-xl sm:h-9 sm:w-9 ${on ? "bg-white/25" : `bg-gradient-to-br ${g} text-white shadow-md`}`}><I className="h-[18px] w-[18px]" /></span>
                <span className={`text-xl font-extrabold tabular-nums sm:text-2xl ${on ? "" : "text-ink-900 dark:text-white"}`}>{n}</span>
              </div>
              <div className={`mt-2 truncate text-[11px] font-semibold sm:text-xs ${on ? "text-white/90" : "text-ink-500 dark:text-ink-300"}`}>{l}</div>
              {on && <span className="pointer-events-none absolute -end-6 -top-6 h-20 w-20 rounded-full bg-white/20 blur-xl" />}
            </Link>
          );
        })}
      </div>

      <form className="card flex flex-wrap items-center gap-2 p-3">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        {view === "table" && <input type="hidden" name="view" value="table" />}
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-400" />
          <input name="q" defaultValue={sp.q} placeholder="ابحث باسم المنتج (عربي أو إنجليزي)" className="input ps-9" />
        </div>
        <select name="supplier" defaultValue={sp.supplier || ""} className="input max-w-[13rem]"><option value="">كل الموردين</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${sp.broken ? "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10" : "ring-ink-200 dark:ring-white/10"}`}>
          <input type="checkbox" name="broken" value="1" defaultChecked={!!sp.broken} /><Unlink className="h-4 w-4 text-rose-500" /> روابط معطلة{broken > 0 && <span className="rounded-full bg-gradient-to-br from-rose-500 to-red-600 px-1.5 text-[10px] font-bold text-white">{broken}</span>}
        </label>
        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${sp.ai ? "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200 dark:bg-fuchsia-500/10" : "ring-ink-200 dark:ring-white/10"}`}>
          <input type="checkbox" name="ai" value="1" defaultChecked={!!sp.ai} /><Sparkles className="h-4 w-4 text-fuchsia-500" /> اكتشفها الذكاء الاصطناعي
        </label>
        <button className="btn-dark"><SlidersHorizontal className="h-4 w-4" /> تصفية</button>
        <div className="ms-auto flex rounded-xl bg-ink-100/70 p-1 dark:bg-white/5">
          <Link href={qs({ view: undefined })} className={`grid h-8 w-9 place-items-center rounded-lg transition ${view === "grid" ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow" : "text-ink-500"}`} title="عرض البطاقات"><LayoutGrid className="h-4 w-4" /></Link>
          <Link href={qs({ view: "table" })} className={`grid h-8 w-9 place-items-center rounded-lg transition ${view === "table" ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow" : "text-ink-500"}`} title="عرض الجدول"><Rows3 className="h-4 w-4" /></Link>
        </div>
      </form>

      <ProductTable view={view} rows={rows.map((p) => ({ id: p.id, slug: p.slug, title: p.titleAr || p.titleEn, subtitle: p.titleAr ? p.titleEn : null, image: p.images[0] || null, status: p.status, isDemo: p.isDemo, category: p.category ? `${p.category.icon || ""} ${p.category.nameAr}`.trim() : null, aiGenerated: p.aiGenerated, sales: p.salesCount, views: p.viewCount, featured: p.isFeatured, trending: p.isTrending,
        offers: p.offers.map((o) => ({ supplier: o.supplier.name, price: Number(o.supplierPrice), currency: o.currency, type: o.type, inStock: o.inStock, broken: o.linkStatus === "broken" })) }))} />

      <div className="flex items-center justify-center gap-2">
        {page > 1 && <Link className="btn-ghost" href={qs({ page: page - 1 })}>السابق</Link>}
        <span className="rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 px-4 py-2 text-sm font-bold text-white shadow">{page} / {Math.max(1, Math.ceil(total / 48))}</span>
        {page * 48 < total && <Link className="btn-ghost" href={qs({ page: page + 1 })}>التالي</Link>}
      </div>
    </div>
  );
}
