import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import type { Prisma, ProductStatus } from "@prisma/client";
import { PageHeader } from "@/components/admin/ui";
import { ProductTable } from "@/components/admin/ProductTable";
export const dynamic = "force-dynamic";
const STATUSES: [string, string][] = [["", "الكل"], ["PENDING_REVIEW", "بانتظار المراجعة"], ["PUBLISHED", "منشور"], ["HIDDEN", "مخفي"], ["DRAFT", "مسودة"], ["ARCHIVED", "مؤرشف"]];
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await adminGuard("products.manage");
  const sp = await searchParams; const page = Math.max(1, +(sp.page || 1));
  const where: Prisma.ProductWhereInput = {};
  if (sp.status) where.status = sp.status as ProductStatus;
  if (sp.q) where.OR = [{ titleEn: { contains: sp.q, mode: "insensitive" } }, { titleAr: { contains: sp.q, mode: "insensitive" } }];
  if (sp.supplier) where.offers = { some: { supplierId: sp.supplier } };
  if (sp.dup) where.duplicateOfId = { not: null };
  if (sp.broken) where.offers = { some: { linkStatus: "broken" } };
  const [rows, total, suppliers] = await Promise.all([
    db.product.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * 50, take: 50, include: { offers: { select: { id: true, supplierPrice: true, currency: true, type: true, inStock: true, linkStatus: true, supplier: { select: { name: true } } } }, category: { select: { nameAr: true } } } }),
    db.product.count({ where }), db.supplier.findMany({ select: { id: true, name: true } }),
  ]);
  const qs = (o: Record<string, string | number>) => `?${new URLSearchParams(Object.entries({ ...sp, ...o }).map(([k, v]) => [k, String(v)]))}`;
  return (
    <div>
      <PageHeader icon="products" title="المنتجات" desc={`${total} منتج`} actions={<Link href="/admin/import" className="btn-primary">+ استيراد منتجات</Link>} />
      <form className="card mb-4 flex flex-wrap gap-2 p-3">
        <input name="q" defaultValue={sp.q} placeholder="بحث بالاسم" className="input max-w-xs" />
        <select name="status" defaultValue={sp.status || ""} className="input max-w-[12rem]">{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select name="supplier" defaultValue={sp.supplier || ""} className="input max-w-[12rem]"><option value="">كل الموردين</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="broken" value="1" defaultChecked={!!sp.broken} /> روابط معطلة</label>
        <button className="btn-dark">تصفية</button>
      </form>
      <ProductTable rows={rows.map((p) => ({ id: p.id, title: p.titleAr || p.titleEn, image: p.images[0] || null, status: p.status, isDemo: p.isDemo, category: p.category?.nameAr || null, aiGenerated: p.aiGenerated, sales: p.salesCount, views: p.viewCount,
        offers: p.offers.map((o) => ({ supplier: o.supplier.name, price: Number(o.supplierPrice), currency: o.currency, type: o.type, inStock: o.inStock, broken: o.linkStatus === "broken" })) }))} />
      <div className="mt-4 flex justify-center gap-2">{page > 1 && <Link className="btn-ghost" href={qs({ page: page - 1 })}>السابق</Link>}<span className="btn">{page} / {Math.max(1, Math.ceil(total / 50))}</span>{page * 50 < total && <Link className="btn-ghost" href={qs({ page: page + 1 })}>التالي</Link>}</div>
    </div>
  );
}
