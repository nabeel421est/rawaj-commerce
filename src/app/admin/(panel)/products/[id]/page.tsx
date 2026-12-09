import Link from "next/link";
import { notFound } from "next/navigation";
import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { pricingContext, priceOffer } from "@/lib/catalog";
import { PageHeader, Panel, StatusBadge, usd, dt } from "@/components/admin/ui";
import { JsonForm, ActionButton } from "@/components/admin/Actions";
import { aiEnabled } from "@/lib/ai";
import { currentProvider, PROVIDER_LABEL } from "@/lib/translate";
import { normalizeSupplierDescription } from "@/lib/supplier-description";
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const tp = await currentProvider();
  await adminGuard("products.manage");
  const { id } = await params;
  const p = await db.product.findUnique({ where: { id }, include: { offers: { include: { supplier: { select: { name: true, isDemo: true } }, priceHistory: { orderBy: { createdAt: "desc" }, take: 5 } } }, variants: true } });
  if (!p) notFound();
  const cats = await db.category.findMany({ orderBy: { nameAr: "asc" } });
  const pc = await pricingContext();
  return (
    <div className="space-y-6">
      <PageHeader icon="products" title={p.titleAr || p.titleEn} desc={<span className="flex items-center gap-2"><StatusBadge s={p.status} /> {p.isDemo && "منتج تجريبي"} · آخر تحديث {dt(p.updatedAt)}</span>}
        actions={<>
          {p.status === "PUBLISHED" && <Link className="btn-ghost" target="_blank" href={`/ar/p/${p.slug}`}>عرض ↗</Link>}
          {tp ? <ActionButton url={`/api/v1/admin/products/${p.id}/translate`} label={`🌐 ترجمة الآن (${PROVIDER_LABEL[tp]})`} className="btn-primary" /> : <span className="text-xs text-ink-500">🌐 الترجمة غير مفعّلة: أضف GOOGLE_TRANSLATE_API_KEY في Railway</span>}
          {aiEnabled() ? <ActionButton url={`/api/v1/admin/products/${p.id}/rewrite`} label="🤖 إعادة صياغة + SEO (OpenAI)" className="btn-ghost" /> : null}
          {p.status !== "PUBLISHED" ? <ActionButton url={`/api/v1/admin/products/${p.id}`} method="PATCH" body={{ status: "PUBLISHED" }} label="نشر" className="btn-primary" /> : <ActionButton url={`/api/v1/admin/products/${p.id}`} method="PATCH" body={{ status: "HIDDEN" }} label="إخفاء" className="btn-ghost" />}
          <ActionButton url={`/api/v1/admin/products/${p.id}`} method="DELETE" label="حذف" className="btn-danger" confirm="حذف المنتج؟ (يُؤرشف إن كان له طلبات)" />
        </>} />
      <Panel title="العروض والتسعير (لكل مورد)">
        <div className="overflow-x-auto"><table className="table">
          <thead><tr><th>المورد</th><th>النوع</th><th>سعر المورد</th><th>الشحن</th><th>سعر البيع المحسوب</th><th>ربح تقديري</th><th>المخزون</th><th>الرابط</th><th>تعديل الهامش</th></tr></thead>
          <tbody>{p.offers.map((o) => { const x = priceOffer(o, p.categoryId, "USD", pc); return (
            <tr key={o.id}>
              <td>{o.supplier.name}<div className="text-xs text-ink-400">{o.sellerName}</div></td>
              <td>{o.type === "DROPSHIP" ? "دروب شيبنج" : "عمولة"}</td>
              <td>{Number(o.supplierPrice)} {o.currency}<div className="text-[11px] text-ink-400">{o.priceHistory.slice(1, 3).map((h) => `${h.price}`).join(" ← ")}</div></td>
              <td>{o.shippingCost != null ? `${o.shippingCost} ${o.currency}` : "—"}</td>
              <td className="font-semibold">{usd(x._saleUsd)}{o.manualSalePrice && <div className="text-[11px] text-brand-600">سعر يدوي</div>}</td>
              <td>{o.type === "DROPSHIP" ? usd(x._saleUsd + (x.shipping ?? 0) - x._costUsd - x._shipUsd) : o.commissionRate ? `${o.commissionRate}% عمولة` : "—"}</td>
              <td>{o.inStock ? (o.stock ?? "✓") : <span className="text-red-600">نفد</span>}</td>
              <td><a className="text-xs text-brand-600" href={o.sourceUrl} target="_blank" rel="noopener">المصدر ↗</a> {o.linkStatus === "broken" && <span className="text-xs text-red-600">معطل</span>}</td>
              <td className="min-w-64"><JsonForm url={`/api/v1/admin/offers/${o.id}`} method="PATCH" submitLabel="حفظ" initial={{ type: o.type, marginType: o.marginType || "", marginValue: o.marginValue ? Number(o.marginValue) : "", manualSalePrice: o.manualSalePrice ? Number(o.manualSalePrice) : "", isActive: o.isActive }}
                wrapId="productOffer"
                fields={[{ name: "type", label: "النوع", type: "select", options: [["DROPSHIP", "دروب شيبنج"], ["AFFILIATE", "عمولة"]] }, { name: "marginType", label: "نوع الهامش", type: "select", options: [["", "افتراضي"], ["percent", "%"], ["fixed", "ثابت $"]] }, { name: "marginValue", label: "قيمة الهامش", type: "number" }, { name: "manualSalePrice", label: "سعر بيع يدوي $", type: "number" }, { name: "isActive", label: "مفعّل", type: "checkbox" }]} /></td>
            </tr>); })}</tbody>
        </table></div>
      </Panel>
      <Panel title="المحتوى و SEO">
        <JsonForm key={p.updatedAt.toISOString()} url={`/api/v1/admin/products/${p.id}`} method="PATCH" initial={{ ...p, descriptionEn: normalizeSupplierDescription(p.descriptionEn), descriptionAr: normalizeSupplierDescription(p.descriptionAr), categoryId: p.categoryId || "" }} wrapId="productEdit" fields={[
          { name: "titleAr", label: "الاسم (عربي)" }, { name: "titleEn", label: "الاسم (English)", dir: "ltr", required: true },
          { name: "descriptionAr", label: "الوصف (عربي - HTML)", type: "textarea" }, { name: "descriptionEn", label: "Description (English - HTML)", type: "textarea", dir: "ltr" },
          { name: "seoTitleAr", label: "عنوان SEO عربي" }, { name: "seoTitleEn", label: "SEO title", dir: "ltr" }, { name: "seoDescAr", label: "وصف SEO عربي" }, { name: "seoDescEn", label: "SEO description", dir: "ltr" },
          { name: "keywords", label: "الكلمات المفتاحية (مفصولة بفاصلة)", type: "list", full: true }, { name: "images", label: "روابط الصور (مفصولة بفاصلة)", type: "list", full: true, dir: "ltr" },
          { name: "brand", label: "العلامة التجارية" }, { name: "categoryId", label: "الفئة", type: "select", options: [["", "—"], ...cats.map((c) => [c.id, `${c.icon || ""} ${c.nameAr}`] as [string, string])] },
          { name: "countries", label: "متاح في الدول (فارغ = الكل)", type: "list", help: "مثال: BH, SA, AE" },
          { name: "isFeatured", label: "منتج مميز", type: "checkbox" }, { name: "isTrending", label: "رائج", type: "checkbox" },
        ]} />
      </Panel>
      {p.originalDescription && <Panel title="الوصف الأصلي من المورد (للمرجعية)"><div className="max-h-64 overflow-auto text-xs text-ink-500" dir="ltr">{p.originalDescription.replace(/<[^>]+>/g, " ").slice(0, 5000)}</div></Panel>}
      {p.variants.length > 0 && <Panel title={`الخيارات (${p.variants.length})`}><div className="flex flex-wrap gap-2 text-xs">{p.variants.map((v) => <span key={v.id} className="badge bg-ink-100 dark:bg-ink-800">{Object.values(v.options as Record<string, string>).join(" / ")} · {v.supplierPrice ? `${v.supplierPrice}` : ""} · مخزون {v.stock ?? "?"}</span>)}</div></Panel>}
    </div>
  );
}
