"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/components/client/api";
import { toast } from "@/components/client/toast";

type Sup = { id: string; name: string; adapter: string; connected: boolean; isDemo: boolean; capabilities: string[] };
type Item = { externalId: string; title: string; images: string[]; price: number; listPrice?: number; currency: string; rating?: number; ratingCount?: number; stock?: number; inStock: boolean; sellerName?: string; commissionRate?: number; shippingCost?: number; sourceUrl: string; imported: boolean };

export function ImportPanel({ suppliers, categories, feedOnly }: { suppliers: Sup[]; categories: { id: string; name: string }[]; feedOnly: string[] }) {
  const [tab, setTab] = useState<"search" | "url" | "bulk" | "feed">("search");
  const connected = suppliers.filter((s) => s.connected);
  const [supplierId, setSupplierId] = useState(connected[0]?.id || "");
  const [keyword, setKeyword] = useState(""); const [categoryId, setCategoryId] = useState(""); const [imageUrl, setImageUrl] = useState("");
  const [mode, setMode] = useState<"search" | "best">("search"); const [page, setPage] = useState(1);
  const [items, setItems] = useState<Item[]>([]); const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false); const [publish, setPublish] = useState(false); const [target, setTarget] = useState("");
  const [url, setUrl] = useState(""); const [urls, setUrls] = useState(""); const [log, setLog] = useState<string[]>([]);
  const sup = suppliers.find((s) => s.id === supplierId);

  const search = async (pg = 1) => {
    setBusy(true); setSel([]);
    try { const r = await api<{ items: Item[]; total?: number }>("/api/v1/admin/import/search", { body: { supplierId, keyword: keyword || undefined, categoryId: categoryId || undefined, imageUrl: imageUrl || undefined, mode, page: pg } }); setItems(r.items); setPage(pg); if (!r.items.length) toast("لا توجد نتائج"); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const importSel = async () => {
    setBusy(true);
    try { const r = await api<{ queued?: boolean; ok?: number; failed?: number; count?: number }>("/api/v1/admin/import/bulk", { body: { supplierId, externalIds: sel, publish, categoryId: target || null } });
      toast(r.queued ? `تمت جدولة استيراد ${r.count} منتج في الخلفية` : `تم استيراد ${r.ok}، فشل ${r.failed}`); setItems(items.map((i) => (sel.includes(i.externalId) ? { ...i, imported: true } : i))); setSel([]); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const tabs: [typeof tab, string][] = [["search", "🔍 بحث / فئة / صورة / الأكثر مبيعاً"], ["url", "🔗 رابط مباشر"], ["bulk", "📋 روابط متعددة"], ["feed", "📄 ملف منتجات Feed"]];
  if (!connected.length) return (
    <div className="card space-y-3 p-8 text-center"><p className="font-semibold">لا يوجد مورد مربوط بعد.</p><p className="text-sm text-ink-500">أضف مورداً، أدخل بيانات API الخاصة به، ثم اضغط «اختبار الاتصال». يمكنك استخدام المورد التجريبي (Sandbox) لتجربة النظام.</p><Link className="btn-primary" href="/admin/suppliers">إدارة الموردين</Link></div>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{tabs.map(([k, l]) => <button key={k} className={tab === k ? "btn-dark" : "btn-ghost"} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="card flex flex-wrap items-center gap-3 p-3 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> نشر مباشرة (بدون مراجعة)</label>
        <select className="input w-56" value={target} onChange={(e) => setTarget(e.target.value)}><option value="">الفئة: تلقائي</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>

      {tab === "search" && (
        <>
          <div className="card grid gap-3 p-4 md:grid-cols-6">
            <select className="input md:col-span-2" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>{connected.map((s) => <option key={s.id} value={s.id}>{s.name}{s.isDemo ? " (تجريبي)" : ""}</option>)}</select>
            <input className="input md:col-span-2" placeholder="اسم المنتج / كلمة مفتاحية" value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search(1)} />
            <input className="input" placeholder="رقم الفئة لدى المورد" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} />
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value as "search" | "best")}><option value="search">بحث</option><option value="best" disabled={!sup?.capabilities.includes("bestSellers")}>الأكثر مبيعاً</option></select>
            {sup?.capabilities.includes("searchImage") && <input className="input md:col-span-4" dir="ltr" placeholder="رابط صورة للبحث بالصورة (اختياري)" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />}
            <button className="btn-primary md:col-span-2" disabled={busy} onClick={() => search(1)}>{busy ? "…" : "بحث"}</button>
          </div>
          {items.length > 0 && (
            <div className="card">
              <div className="flex flex-wrap items-center gap-2 border-b border-ink-100 p-3 dark:border-ink-800">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sel.length === items.filter((i) => !i.imported).length && sel.length > 0} onChange={(e) => setSel(e.target.checked ? items.filter((i) => !i.imported).map((i) => i.externalId) : [])} /> تحديد الكل</label>
                <button className="btn-primary btn-sm" disabled={!sel.length || busy} onClick={importSel}>استيراد المحدد ({sel.length})</button>
                <div className="ms-auto flex gap-2">{page > 1 && <button className="btn-ghost btn-sm" onClick={() => search(page - 1)}>السابق</button>}<button className="btn-ghost btn-sm" onClick={() => search(page + 1)}>التالي</button></div>
              </div>
              <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
                {items.map((i) => (
                  <label key={i.externalId} className={`relative flex cursor-pointer flex-col gap-2 rounded-xl border p-2 text-xs ${sel.includes(i.externalId) ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20" : "border-ink-200 dark:border-ink-700"} ${i.imported ? "opacity-60" : ""}`}>
                    <input type="checkbox" className="absolute start-3 top-3" disabled={i.imported} checked={sel.includes(i.externalId)} onChange={(e) => setSel(e.target.checked ? [...sel, i.externalId] : sel.filter((x) => x !== i.externalId))} />
                    {i.images[0] && <img src={i.images[0]} alt="" className="aspect-square w-full rounded-lg object-cover" />}
                    <div className="line-clamp-2 font-medium" dir="ltr">{i.title}</div>
                    <div className="flex flex-wrap gap-x-3 text-ink-500"><b className="text-ink-900 dark:text-white">{i.price} {i.currency}</b>{i.listPrice && <s>{i.listPrice}</s>}{i.shippingCost != null && <span>شحن {i.shippingCost}</span>}{i.rating && <span>⭐ {i.rating} ({i.ratingCount ?? 0})</span>}{i.commissionRate && <span>عمولة {i.commissionRate}%</span>}{i.stock != null && <span>مخزون {i.stock}</span>}</div>
                    <div className="flex justify-between"><a className="text-brand-600" href={i.sourceUrl} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()}>المصدر ↗</a>{i.imported && <span className="text-emerald-600">✓ مستورد</span>}</div>
                  </label>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === "url" && (
        <div className="card space-y-3 p-4">
          <p className="text-sm text-ink-500">الصق رابط منتج من: Amazon، AliExpress، eBay، Walmart، Etsy، CJdropshipping (أو متجر مربوط بملف Feed مع تحديد نطاقه).</p>
          <div className="flex gap-2"><input className="input" dir="ltr" placeholder="https://www.aliexpress.com/item/1005....html" value={url} onChange={(e) => setUrl(e.target.value)} />
            <button className="btn-primary" disabled={busy || !url} onClick={async () => { setBusy(true); try { const r = await api<{ productId: string; status: string }>("/api/v1/admin/import/url", { body: { url, publish, categoryId: target || null } }); toast(`تم: ${r.status}`); setLog([`✓ ${url} → /admin/products/${r.productId}`, ...log]); setUrl(""); } catch (e) { toast((e as Error).message, "err"); setLog([`✗ ${url}: ${(e as Error).message}`, ...log]); } finally { setBusy(false); } }}>استيراد</button></div>
        </div>
      )}

      {tab === "bulk" && (
        <div className="card space-y-3 p-4">
          <textarea className="input min-h-40" dir="ltr" placeholder="رابط في كل سطر (حتى 50)" value={urls} onChange={(e) => setUrls(e.target.value)} />
          <button className="btn-primary" disabled={busy} onClick={async () => { setBusy(true); try { const list = urls.split(/\s+/).filter((u) => /^https?:\/\//.test(u)).slice(0, 50); const r = await api<{ results: { url: string; ok: boolean; error?: string; status?: string }[] }>("/api/v1/admin/import/bulk", { body: { urls: list, publish, categoryId: target || null } }); setLog(r.results.map((x) => `${x.ok ? "✓" : "✗"} ${x.url} ${x.ok ? x.status : x.error}`)); } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); } }}>{busy ? "جارٍ الاستيراد…" : "استيراد الكل"}</button>
        </div>
      )}

      {tab === "feed" && (
        <div className="card space-y-3 p-4">
          <p className="text-sm text-ink-500">للمنصات بدون API عامة: {feedOnly.join(" · ")}. أضف مورداً من نوع «Product Feed» وضع رابط ملف المنتجات من شبكة العمولة.</p>
          <div className="flex flex-wrap gap-2">
            {suppliers.filter((s) => s.adapter === "feed").map((s) => <button key={s.id} className="btn-ghost" disabled={busy} onClick={async () => { setBusy(true); try { const r = await api<{ total: number; created: number; updated: number; failed: number }>("/api/v1/admin/import/feed", { body: { supplierId: s.id, publish, limit: 1000, keyword: keyword || undefined } }); setLog([`${s.name}: ${r.total} في الملف · ${r.created} جديد · ${r.updated} محدث · ${r.failed} فشل`, ...log]); } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); } }}>استيراد من {s.name}</button>)}
            {!suppliers.some((s) => s.adapter === "feed") && <Link className="btn-primary" href="/admin/suppliers">إضافة مورد Feed</Link>}
          </div>
        </div>
      )}
      {log.length > 0 && <div className="card max-h-64 overflow-auto p-3 font-mono text-xs" dir="ltr">{log.map((l, i) => <div key={i}>{l}</div>)}</div>}
    </div>
  );
}
