"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/client/api";
import { toast } from "@/components/client/toast";

/** Quick import: N products per category under a price ceiling (from the supplier's official best-seller feed). */
export function CategoryImport({ categories, suppliers }: { categories: { id: string; name: string }[]; suppliers: { id: string; name: string }[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<string[]>(categories.map((c) => c.id));
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || "");
  const [max, setMax] = useState(5); const [per, setPer] = useState(5); const [publish, setPublish] = useState(false); const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await api<{ message?: string; results?: { category: string; imported: number; note?: string }[] }>("/api/v1/admin/import/by-category", { body: { supplierId: supplierId || undefined, categoryIds: sel, maxPriceUsd: Number(max), perCategory: Number(per), publish } });
      toast(r.message || "تم ✓"); router.refresh();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  if (!suppliers.length) return <p className="text-sm text-ink-500">لا يوجد مورد متصل يدعم قوائم المنتجات.</p>;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => { const on = sel.includes(c.id); return (
          <button key={c.id} type="button" onClick={() => setSel(on ? sel.filter((x) => x !== c.id) : [...sel, c.id])}
            className={`rounded-full px-3 py-1.5 font-semibold transition ${on ? "bg-gradient-to-r from-fuchsia-500 to-orange-500 text-white shadow-md" : "bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300"}`}>{on ? "✓ " : ""}{c.name}</button>); })}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="space-y-1"><span className="text-xs text-ink-500">المورد</span><select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="space-y-1"><span className="text-xs text-ink-500">أقصى سعر للمنتج ($، بدون الشحن)</span><input className="input" type="number" min={0.5} step={0.5} value={max} onChange={(e) => setMax(+e.target.value)} /></label>
        <label className="space-y-1"><span className="text-xs text-ink-500">عدد المنتجات لكل تصنيف</span><input className="input" type="number" min={1} max={20} value={per} onChange={(e) => setPer(+e.target.value)} /></label>
        <label className="flex items-end gap-2 pb-2"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> نشر مباشرة</label>
      </div>
      <button className="btn-primary w-full sm:w-auto" disabled={busy || !sel.length} onClick={run}>{busy ? "جارٍ الاستيراد…" : `استيراد ${per * sel.length} منتج (${per} × ${sel.length} تصنيف)`}</button>
      <p className="text-xs text-ink-500">يختار الأعلى مبيعاً في كل تصنيف من القوائم الرسمية للمورد، ويتأكد من السعر الحالي قبل الاستيراد. بدون «نشر مباشرة» تبقى المنتجات بانتظار مراجعتك.</p>
    </div>
  );
}
