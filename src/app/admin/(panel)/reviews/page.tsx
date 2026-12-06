import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { PageHeader, dt } from "@/components/admin/ui";
import { ActionButton } from "@/components/admin/Actions";
import { Stars } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("products.manage");
  const rows = await db.review.findMany({ orderBy: [{ isApproved: "asc" }, { createdAt: "desc" }], take: 100, include: { product: { select: { id: true, titleAr: true, titleEn: true } } } });
  return (
    <div><PageHeader icon="reviews" title="المراجعات" desc="تظهر المراجعات للعملاء بعد الموافقة فقط." />
      <div className="card divide-y divide-ink-100 dark:divide-ink-800">{rows.map((r) => (
        <div key={r.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm">
          <div><div className="flex items-center gap-2"><b>{r.authorName}</b><Stars value={r.rating} />{r.isVerified && <span className="badge bg-emerald-100 text-emerald-800">مشتري موثق</span>}{!r.isApproved && <span className="badge bg-amber-100 text-amber-800">بانتظار الموافقة</span>}</div>
            <Link className="text-xs text-brand-600" href={`/admin/products/${r.product.id}`}>{r.product.titleAr || r.product.titleEn}</Link><p className="mt-1">{r.body}</p><div className="text-xs text-ink-400">{dt(r.createdAt)}</div></div>
          <div className="flex gap-1">{!r.isApproved && <ActionButton url={`/api/v1/admin/reviews/${r.id}`} method="PATCH" body={{ isApproved: true }} label="موافقة" className="btn-primary btn-sm" />}<ActionButton url={`/api/v1/admin/reviews/${r.id}`} method="DELETE" label="حذف" confirm="حذف المراجعة؟" /></div>
        </div>))}{!rows.length && <p className="p-6 text-center text-ink-400">لا توجد مراجعات</p>}</div>
    </div>
  );
}
