import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { PageHeader, dt, KpiStrip, G } from "@/components/admin/ui";
import { MessageSquareText, Hourglass, BadgeCheck, Star } from "lucide-react";
import { ActionButton } from "@/components/admin/Actions";
import { Stars } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("products.manage");
  const rows = await db.review.findMany({ orderBy: [{ isApproved: "asc" }, { createdAt: "desc" }], take: 100, include: { product: { select: { id: true, titleAr: true, titleEn: true } } } });
  return (
    <div><PageHeader icon="reviews" title="المراجعات" desc="تظهر المراجعات للعملاء بعد الموافقة فقط." />
      <KpiStrip items={[
        { label: "كل المراجعات", value: rows.length, icon: MessageSquareText, grad: G.violet },
        { label: "بانتظار الموافقة", value: rows.filter((r) => !r.isApproved).length, icon: Hourglass, grad: G.orange },
        { label: "مشترون موثقون", value: rows.filter((r) => r.isVerified).length, icon: BadgeCheck, grad: G.green },
        { label: "متوسط التقييم", value: rows.length ? (rows.reduce((a, r) => a + r.rating, 0) / rows.length).toFixed(1) + " ★" : "—", icon: Star, grad: G.gold },
      ]} />
      <div className="grid gap-3 lg:grid-cols-2">{rows.map((r) => (
        <div key={r.id} className={`card flex flex-wrap items-start justify-between gap-3 p-4 text-sm transition hover:-translate-y-0.5 ${r.isApproved ? "" : "ring-2 ring-amber-300/70"}`}>
          <div className="flex min-w-0 flex-1 gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400 font-bold text-white shadow">{r.authorName.slice(0, 1)}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><b>{r.authorName}</b><Stars value={r.rating} />{r.isVerified && <span className="badge bg-gradient-to-l from-emerald-400 to-teal-500 text-white">مشتري موثق</span>}{!r.isApproved && <span className="badge bg-gradient-to-l from-amber-400 to-orange-500 text-white">بانتظار الموافقة</span>}</div>
            <Link className="text-xs text-brand-600" href={`/admin/products/${r.product.id}`}>{r.product.titleAr || r.product.titleEn}</Link><p className="mt-1">{r.body}</p><div className="text-xs text-ink-400">{dt(r.createdAt)}</div></div></div>
          <div className="flex gap-1">{!r.isApproved && <ActionButton url={`/api/v1/admin/reviews/${r.id}`} method="PATCH" body={{ isApproved: true }} label="موافقة" className="btn-primary btn-sm" />}<ActionButton url={`/api/v1/admin/reviews/${r.id}`} method="DELETE" label="حذف" confirm="حذف المراجعة؟" /></div>
        </div>))}{!rows.length && <p className="card p-6 text-center text-ink-400 lg:col-span-2">لا توجد مراجعات</p>}</div>
    </div>
  );
}
