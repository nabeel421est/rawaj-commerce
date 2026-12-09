"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/components/client/api";
import { toast } from "@/components/client/toast";
import { StatusBadge } from "./ui";
import { Eye, ShoppingCart, ExternalLink, PencilLine, Sparkles, Languages, Send, Undo2, EyeOff, Archive, Star, Flame, Truck, Link2, ImageOff, Check, X } from "lucide-react";

type Offer = { supplier: string; price: number; currency: string; type: string; inStock: boolean; broken: boolean };
type Row = { id: string; slug: string; title: string; subtitle: string | null; image: string | null; status: string; isDemo: boolean; category: string | null; aiGenerated: boolean; sales: number; views: number; featured: boolean; trending: boolean; offers: Offer[] };

const STATUS_BAR: Record<string, string> = {
  PUBLISHED: "from-emerald-400 via-teal-500 to-cyan-500", PENDING_REVIEW: "from-amber-400 via-orange-500 to-rose-500", HIDDEN: "from-slate-400 to-indigo-500",
  DRAFT: "from-sky-400 to-indigo-500", ARCHIVED: "from-zinc-400 to-stone-500",
};
const ACTIONS: [string, string, typeof Send, string][] = [
  ["publish", "نشر", Send, "from-emerald-400 to-teal-600"], ["review", "إرجاع للمراجعة", Undo2, "from-amber-400 to-orange-600"], ["hide", "إخفاء", EyeOff, "from-slate-400 to-slate-600"],
  ["archive", "أرشفة", Archive, "from-stone-400 to-stone-600"], ["rewrite", "إعادة صياغة AI", Sparkles, "from-fuchsia-500 to-violet-600"], ["translate", "ترجمة الناقص", Languages, "from-sky-400 to-blue-600"],
  ["feature", "مميز", Star, "from-yellow-400 to-amber-600"], ["trending", "رائج", Flame, "from-orange-400 to-red-600"],
];

function OfferLine({ o }: { o: Offer }) {
  return (
    <div className={`flex items-center justify-between gap-2 text-xs ${o.broken ? "text-rose-600" : !o.inStock ? "text-ink-400 line-through" : ""}`}>
      <span className="inline-flex min-w-0 items-center gap-1 truncate">{o.type === "DROPSHIP" ? <Truck className="h-3.5 w-3.5 shrink-0 text-violet-500" /> : <Link2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}<span className="truncate">{o.supplier}</span></span>
      <span className="shrink-0 font-bold tabular-nums" dir="ltr">{o.price} {o.currency}</span>
    </div>
  );
}

export function ProductTable({ rows, view = "grid" }: { rows: Row[]; view?: "grid" | "table" }) {
  const [sel, setSel] = useState<string[]>([]);
  const router = useRouter();
  const toggle = (id: string, on: boolean) => setSel(on ? [...sel, id] : sel.filter((x) => x !== id));
  const bulk = async (action: string) => {
    try { const r = await api<{ affected: number }>("/api/v1/admin/products/bulk", { body: { ids: sel, action } }); toast(`تم تطبيق الإجراء على ${r.affected}`); setSel([]); router.refresh(); } catch (e) { toast((e as Error).message, "err"); }
  };
  const allOn = sel.length === rows.length && rows.length > 0;

  const bar = (
    <div className={`sticky top-[4.5rem] z-10 flex flex-wrap items-center gap-2 rounded-2xl p-3 text-sm transition ${sel.length ? "bg-gradient-to-l from-violet-600 via-fuchsia-600 to-pink-500 text-white shadow-xl shadow-fuchsia-500/25" : "card"}`}>
      <label className="inline-flex cursor-pointer items-center gap-2 font-semibold"><input type="checkbox" checked={allOn} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])} />{sel.length ? `${sel.length} محدد` : "تحديد الكل"}</label>
      {sel.length > 0 ? (
        <>
          <span className="mx-1 h-5 w-px bg-white/30" />
          {ACTIONS.map(([a, l, I]) => <button key={a} onClick={() => bulk(a)} className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur transition hover:bg-white/25"><I className="h-3.5 w-3.5" />{l}</button>)}
          <button onClick={() => setSel([])} className="ms-auto grid h-8 w-8 place-items-center rounded-xl bg-white/15 hover:bg-white/25" title="إلغاء التحديد"><X className="h-4 w-4" /></button>
        </>
      ) : <span className="text-xs text-ink-400">حدّد منتجات لتطبيق إجراء جماعي (نشر، ترجمة، إعادة صياغة…)</span>}
    </div>
  );

  if (!rows.length) return (<>{bar}<div className="card flex flex-col items-center gap-3 p-12 text-center"><span className="grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-pink-500 text-white shadow-lg"><ImageOff className="h-7 w-7" /></span><p className="font-bold">لا توجد منتجات بهذه التصفية</p><Link href="/admin/import" className="btn-primary btn-sm">استيراد منتجات</Link></div></>);

  if (view === "table") return (
    <div className="space-y-3">
      {bar}
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th /><th>المنتج</th><th>الحالة</th><th>العروض (سعر المورد)</th><th>الفئة</th><th>الأداء</th><th /></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={sel.includes(p.id) ? "!bg-fuchsia-50/70 dark:!bg-fuchsia-500/10" : ""}>
                <td><input type="checkbox" checked={sel.includes(p.id)} onChange={(e) => toggle(p.id, e.target.checked)} /></td>
                <td className="max-w-md"><Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                  {p.image ? <img src={p.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-2 ring-white shadow-md dark:ring-white/10" /> : <span className="grid h-14 w-14 place-items-center rounded-xl bg-ink-100"><ImageOff className="h-5 w-5 text-ink-400" /></span>}
                  <span><span className="line-clamp-2 font-semibold hover:text-fuchsia-600">{p.title}</span><span className="mt-1 flex flex-wrap gap-1">{p.isDemo && <span className="badge bg-amber-100 text-amber-800">تجريبي</span>}{p.aiGenerated && <span className="badge bg-gradient-to-l from-fuchsia-500 to-violet-500 text-white">AI</span>}{p.featured && <span className="badge bg-yellow-100 text-yellow-800">مميز</span>}{p.trending && <span className="badge bg-orange-100 text-orange-700">رائج</span>}</span></span></Link></td>
                <td><StatusBadge s={p.status} /></td>
                <td className="min-w-[14rem] space-y-1">{p.offers.map((o, i) => <OfferLine key={i} o={o} />)}</td>
                <td className="whitespace-nowrap text-xs">{p.category || "—"}</td>
                <td className="whitespace-nowrap text-xs"><span className="inline-flex items-center gap-1 text-emerald-600"><ShoppingCart className="h-3.5 w-3.5" />{p.sales}</span> <span className="ms-2 inline-flex items-center gap-1 text-sky-600"><Eye className="h-3.5 w-3.5" />{p.views}</span></td>
                <td><Link href={`/admin/products/${p.id}`} className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow" title="تعديل"><PencilLine className="h-4 w-4" /></Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {bar}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {rows.map((p) => {
          const on = sel.includes(p.id);
          const best = p.offers.filter((o) => o.inStock && !o.broken).sort((a, b) => a.price - b.price)[0] ?? p.offers[0];
          return (
            <div key={p.id} className={`card group relative flex flex-col overflow-hidden !p-0 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-fuchsia-500/10 ${on ? "ring-2 ring-fuchsia-500" : ""}`}>
              <div className={`h-1.5 bg-gradient-to-l ${STATUS_BAR[p.status] || STATUS_BAR.DRAFT}`} />
              <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-violet-50 to-amber-50 dark:from-white/5 dark:to-white/5">
                {p.image ? <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <div className="grid h-full place-items-center"><ImageOff className="h-10 w-10 text-ink-300" /></div>}
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent" />
                <label className={`absolute start-3 top-3 grid h-8 w-8 cursor-pointer place-items-center rounded-xl backdrop-blur transition ${on ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white" : "bg-white/80 text-transparent hover:text-ink-400"}`}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={(e) => toggle(p.id, e.target.checked)} /><Check className="h-4 w-4" strokeWidth={3} />
                </label>
                <div className="absolute end-3 top-3 flex flex-col items-end gap-1">
                  <StatusBadge s={p.status} />
                  {p.aiGenerated && <span className="badge bg-gradient-to-l from-fuchsia-500 to-violet-500 text-white shadow">AI</span>}
                  {p.isDemo && <span className="badge bg-amber-100 text-amber-800">تجريبي</span>}
                </div>
                <div className="absolute bottom-2.5 start-3 flex gap-1.5">
                  {p.featured && <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-yellow-300 to-amber-500 text-white shadow" title="مميز"><Star className="h-3.5 w-3.5" /></span>}
                  {p.trending && <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-orange-400 to-red-600 text-white shadow" title="رائج"><Flame className="h-3.5 w-3.5" /></span>}
                </div>
                {best && <span className="absolute bottom-2.5 end-3 rounded-xl bg-white/90 px-2.5 py-1 text-sm font-extrabold text-ink-900 shadow backdrop-blur" dir="ltr">{best.price} <span className="text-[10px] font-semibold text-ink-500">{best.currency}</span></span>}
              </div>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <Link href={`/admin/products/${p.id}`} className="line-clamp-2 text-sm font-bold leading-6 hover:text-fuchsia-600">{p.title}</Link>
                {p.category && <span className="w-fit rounded-full bg-gradient-to-l from-violet-50 to-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-100 dark:from-white/5 dark:to-white/5 dark:text-violet-300 dark:ring-white/10">{p.category}</span>}
                <div className="space-y-1 rounded-xl bg-ink-50/70 p-2 dark:bg-white/[0.03]">{p.offers.slice(0, 3).map((o, i) => <OfferLine key={i} o={o} />)}</div>
                <div className="mt-auto flex items-center justify-between pt-1">
                  <div className="flex gap-3 text-xs font-semibold"><span className="inline-flex items-center gap-1 text-emerald-600"><ShoppingCart className="h-3.5 w-3.5" />{p.sales}</span><span className="inline-flex items-center gap-1 text-sky-600"><Eye className="h-3.5 w-3.5" />{p.views}</span></div>
                  <div className="flex gap-1.5">
                    {p.status === "PUBLISHED" && <a href={`/ar/p/${p.slug}`} target="_blank" rel="noopener" className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow transition hover:brightness-110" title="عرض في المتجر"><ExternalLink className="h-4 w-4" /></a>}
                    <Link href={`/admin/products/${p.id}`} className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow transition hover:brightness-110" title="تعديل"><PencilLine className="h-4 w-4" /></Link>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
