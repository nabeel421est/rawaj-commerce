"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/components/client/api";
import { toast } from "@/components/client/toast";
import { StatusBadge } from "./ui";

type Row = { id: string; title: string; image: string | null; status: string; isDemo: boolean; category: string | null; aiGenerated: boolean; sales: number; views: number; offers: { supplier: string; price: number; currency: string; type: string; inStock: boolean; broken: boolean }[] };

export function ProductTable({ rows }: { rows: Row[] }) {
  const [sel, setSel] = useState<string[]>([]);
  const router = useRouter();
  const bulk = async (action: string) => {
    try { const r = await api<{ affected: number }>("/api/v1/admin/products/bulk", { body: { ids: sel, action } }); toast(`تم تطبيق الإجراء على ${r.affected}`); setSel([]); router.refresh(); } catch (e) { toast((e as Error).message, "err"); }
  };
  return (
    <div className="card overflow-x-auto">
      {sel.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-100 bg-brand-50 p-3 text-sm dark:border-ink-800 dark:bg-brand-900/20">
          <b>{sel.length} محدد:</b>
          {[["publish", "نشر"], ["review", "إرجاع للمراجعة"], ["hide", "إخفاء"], ["archive", "أرشفة"], ["rewrite", "🤖 إعادة صياغة وترجمة AI"], ["translate", "🌐 ترجمة الحقول الناقصة"], ["feature", "مميز"], ["trending", "رائج"]].map(([a, l]) => <button key={a} className="btn-ghost btn-sm" onClick={() => bulk(a)}>{l}</button>)}
        </div>
      )}
      <table className="table">
        <thead><tr><th><input type="checkbox" checked={sel.length === rows.length && rows.length > 0} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])} /></th><th>المنتج</th><th>الحالة</th><th>العروض (سعر المورد)</th><th>الفئة</th><th>مبيعات/مشاهدات</th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td><input type="checkbox" checked={sel.includes(p.id)} onChange={(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} /></td>
              <td className="max-w-md"><Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 hover:underline">
                {p.image && <img src={p.image} alt="" className="h-10 w-10 rounded-lg object-cover" />}<span className="line-clamp-2">{p.title}</span></Link>
                <div className="mt-1 flex gap-1">{p.isDemo && <span className="badge bg-amber-100 text-amber-800">تجريبي</span>}{p.aiGenerated && <span className="badge bg-violet-100 text-violet-800">AI</span>}</div></td>
              <td><StatusBadge s={p.status} /></td>
              <td className="text-xs">{p.offers.map((o, i) => <div key={i} className={o.broken ? "text-red-600" : !o.inStock ? "text-ink-400 line-through" : ""}>{o.supplier}: {o.price} {o.currency} <span className="text-ink-400">({o.type === "DROPSHIP" ? "دروب" : "عمولة"})</span></div>)}</td>
              <td className="text-xs">{p.category || "—"}</td>
              <td className="text-xs">{p.sales} / {p.views}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6} className="py-10 text-center text-ink-400">لا توجد منتجات</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
