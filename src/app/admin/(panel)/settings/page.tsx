import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { PageHeader, Panel } from "@/components/admin/ui";
import { JsonForm, ActionButton } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("settings.manage");
  const [s, currencies, countries, rules, cats, suppliers] = await Promise.all([
    getSettings(["store.name", "store.tagline", "store.legalEntity", "store.defaultCountry", "store.defaultCurrency", "store.demoMode", "pricing.defaultMarginType", "pricing.defaultMarginValue", "pricing.minProfitUsd", "pricing.paymentFeePercent", "pricing.paymentFeeFixedUsd", "pricing.includeShippingInPrice", "pricing.defaultShippingUsd", "pricing.freeShippingThresholdUsd", "payments.enabled", "payments.tapMethods", "returns.windowDays"]),
    db.currency.findMany({ orderBy: { code: "asc" } }), db.country.findMany({ orderBy: { nameEn: "asc" } }), db.pricingRule.findMany({ orderBy: { priority: "desc" } }), db.category.findMany({ orderBy: { sortOrder: "asc" } }), db.supplier.findMany({ select: { id: true, name: true } }),
  ]);
  const pay = s["payments.enabled"] as Record<string, boolean>;
  const env = { stripe: !!process.env.STRIPE_SECRET_KEY, tap: !!process.env.TAP_SECRET_KEY, paypal: !!process.env.PAYPAL_CLIENT_ID, openai: !!process.env.OPENAI_API_KEY, smtp: !!process.env.SMTP_URL, redis: !!process.env.REDIS_URL };
  return (
    <div className="space-y-6">
      <PageHeader title="الإعدادات" desc="جميع الإعدادات قابلة للتعديل دون تغيير الكود. المفاتيح السرية (API keys) تُضبط في ملف البيئة .env لحمايتها." />
      <div className="flex flex-wrap gap-2 text-xs">{Object.entries(env).map(([k, v]) => <span key={k} className={`badge ${v ? "bg-emerald-100 text-emerald-800" : "bg-ink-100 text-ink-500"}`}>{v ? "✓" : "✗"} {k}</span>)}</div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="المتجر والهوية القانونية">
          <JsonForm url="/api/v1/admin/settings" method="PUT"
            initial={{ nameAr: s["store.name"].ar, nameEn: s["store.name"].en, tagAr: s["store.tagline"].ar, tagEn: s["store.tagline"].en, ...s["store.legalEntity"], country: s["store.defaultCountry"], currency: s["store.defaultCurrency"], demo: s["store.demoMode"], returnsDays: s["returns.windowDays"] }}
            wrapId="storeSettings"
            fields={[
              { name: "nameAr", label: "اسم المتجر (عربي)" }, { name: "nameEn", label: "Store name", dir: "ltr" }, { name: "tagAr", label: "الشعار (عربي)" }, { name: "tagEn", label: "Tagline", dir: "ltr" },
              { name: "name", label: "الاسم القانوني للبائع (الشركة/المؤسسة)" }, { name: "crNumber", label: "رقم السجل التجاري", dir: "ltr" }, { name: "vatNumber", label: "الرقم الضريبي VAT", dir: "ltr" }, { name: "address", label: "العنوان" },
              { name: "email", label: "بريد خدمة العملاء", dir: "ltr" }, { name: "phone", label: "الهاتف", dir: "ltr" }, { name: "whatsapp", label: "واتساب (مع رمز الدولة)", dir: "ltr" },
              { name: "country", label: "الدولة الافتراضية", type: "select", options: countries.map((c) => [c.code, c.nameAr] as [string, string]) }, { name: "currency", label: "العملة الافتراضية", type: "select", options: currencies.map((c) => c.code) },
              { name: "returnsDays", label: "مدة الاسترجاع (يوم)", type: "number" },
              { name: "demo", label: "الوضع التجريبي (إظهار منتجات المورد التجريبي في المتجر)", type: "checkbox", full: true, help: "أوقفه قبل الإطلاق الفعلي؛ عند إيقافه تُخفى كل المنتجات التجريبية من المتجر والكتالوجات." },
            ]} />
        </Panel>
        <Panel title="التسعير الافتراضي للدروب شيبنج">
          <JsonForm url="/api/v1/admin/settings" method="PUT"
            initial={{ t: s["pricing.defaultMarginType"], v: s["pricing.defaultMarginValue"], min: s["pricing.minProfitUsd"], fp: s["pricing.paymentFeePercent"], ff: s["pricing.paymentFeeFixedUsd"], inc: s["pricing.includeShippingInPrice"], ship: s["pricing.defaultShippingUsd"], free: s["pricing.freeShippingThresholdUsd"] }}
            wrapId="pricingSettings"
            fields={[{ name: "t", label: "نوع الهامش", type: "select", options: [["percent", "نسبة مئوية"], ["fixed", "مبلغ ثابت"]] }, { name: "v", label: "قيمة الهامش", type: "number" }, { name: "min", label: "أقل ربح لكل منتج USD", type: "number" }, { name: "ship", label: "تكلفة شحن افتراضية USD", type: "number" },
              { name: "fp", label: "رسوم الدفع %", type: "number" }, { name: "ff", label: "رسوم الدفع الثابتة USD", type: "number" }, { name: "free", label: "شحن مجاني فوق USD (0 = معطل)", type: "number" }, { name: "inc", label: "دمج الشحن في سعر المنتج", type: "checkbox" }]} />
        </Panel>
        <Panel title="بوابات الدفع">
          <p className="mb-3 text-xs text-ink-500">المفاتيح في .env. Tap تدعم BENEFIT و BenefitPay و Apple Pay و mada و KNET والبطاقات في الخليج. الدفع داخل المتجر لمنتجات الدروب شيبنج فقط.</p>
          <JsonForm url="/api/v1/admin/settings" method="PUT" initial={{ ...pay, tapMethods: s["payments.tapMethods"] }}
            wrapId="paymentSettings"
            fields={[{ name: "tap", label: `Tap Payments (BENEFIT, Apple Pay, Cards) ${env.tap ? "" : "— المفتاح غير مضبوط"}`, type: "checkbox", full: true }, { name: "stripe", label: `Stripe (Visa, Mastercard, Apple Pay) ${env.stripe ? "" : "— المفتاح غير مضبوط"}`, type: "checkbox", full: true }, { name: "paypal", label: `PayPal ${env.paypal ? "" : "— المفتاح غير مضبوط"}`, type: "checkbox", full: true },
              { name: "tapMethods", label: "مصدر Tap", type: "list", help: "src_all = كل الطرق، src_bh.benefit = بنفت، src_apple_pay، src_card" }]} />
        </Panel>
        <Panel title="قواعد هامش الربح (حسب المورد/الفئة/التكلفة)">
          <table className="table mb-4"><thead><tr><th>القاعدة</th><th>الشرط</th><th>الهامش</th><th /></tr></thead><tbody>{rules.map((r) => <tr key={r.id}><td>{r.name} <span className="text-xs text-ink-400">(أولوية {r.priority})</span></td><td className="text-xs">{suppliers.find((x) => x.id === r.supplierId)?.name || "كل الموردين"} · {cats.find((c) => c.id === r.categoryId)?.nameAr || "كل الفئات"} · {r.minCost != null ? Number(r.minCost) : 0}–{r.maxCost != null ? Number(r.maxCost) : "∞"}$</td><td>{Number(r.marginValue)}{r.marginType === "percent" ? "%" : "$"} {r.roundTo ? `→ ${Number(r.roundTo)}` : ""}</td><td><ActionButton url={`/api/v1/admin/pricing-rules/${r.id}`} method="DELETE" label="حذف" /></td></tr>)}</tbody></table>
          <JsonForm url="/api/v1/admin/pricing-rules" submitLabel="إضافة قاعدة" resetOnDone initial={{ marginType: "percent", isActive: true }} wrapId="pricingRule"
            fields={[{ name: "name", label: "اسم القاعدة", required: true }, { name: "priority", label: "الأولوية", type: "number" }, { name: "supplierId", label: "المورد", type: "select", options: [["", "الكل"], ...suppliers.map((x) => [x.id, x.name] as [string, string])] }, { name: "categoryId", label: "الفئة", type: "select", options: [["", "الكل"], ...cats.map((c) => [c.id, c.nameAr] as [string, string])] },
              { name: "minCost", label: "من تكلفة $", type: "number" }, { name: "maxCost", label: "إلى تكلفة $", type: "number" }, { name: "marginType", label: "النوع", type: "select", options: [["percent", "%"], ["fixed", "$"]] }, { name: "marginValue", label: "القيمة", type: "number", required: true }, { name: "roundTo", label: "تقريب الكسور (مثال 0.99)", type: "number" }, { name: "isActive", label: "مفعلة", type: "checkbox" }]} />
        </Panel>
      </div>
      <Panel title="العملات وأسعار الصرف (1 USD = ...)">
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>العملة</th><th>سعر الصرف</th><th>مفعلة</th><th /></tr></thead><tbody>{currencies.map((c) => <tr key={c.code}><td>{c.code} {c.symbol} · {c.nameAr}</td><td colSpan={3}><JsonForm url={`/api/v1/admin/currencies/${c.code}`} method="PATCH" initial={{ rateToUsd: Number(c.rateToUsd), isActive: c.isActive }} fields={[{ name: "rateToUsd", label: "", type: "number" }, { name: "isActive", label: "مفعلة", type: "checkbox" }]} /></td></tr>)}</tbody></table></div>
        <p className="mt-2 text-xs text-ink-500">تُحدّث تلقائياً كل 6 ساعات عبر العامل الخلفي. عملات الخليج مربوطة بالدولار.</p>
      </Panel>
      <Panel title="الدول والضرائب">
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>الدولة</th><th>الإعدادات</th></tr></thead><tbody>{countries.map((c) => <tr key={c.code}><td className="whitespace-nowrap">{c.code} · {c.nameAr}</td><td><JsonForm url={`/api/v1/admin/countries/${c.code}`} method="PATCH" initial={{ currency: c.currency, vatRate: Number(c.vatRate), pricesIncludeTax: c.pricesIncludeTax, isActive: c.isActive, shippingEnabled: c.shippingEnabled }}
          fields={[{ name: "currency", label: "العملة", type: "select", options: currencies.map((x) => x.code) }, { name: "vatRate", label: "ضريبة القيمة المضافة %", type: "number" }, { name: "pricesIncludeTax", label: "الأسعار شاملة الضريبة", type: "checkbox" }, { name: "isActive", label: "مفعلة", type: "checkbox" }, { name: "shippingEnabled", label: "الشحن متاح", type: "checkbox" }]} /></td></tr>)}</tbody></table></div>
        <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold">+ إضافة دولة</summary><div className="mt-3"><JsonForm url="/api/v1/admin/countries" resetOnDone initial={{ isActive: true, shippingEnabled: true, pricesIncludeTax: true, vatRate: 0 }} fields={[{ name: "code", label: "الرمز (ISO)", dir: "ltr", required: true }, { name: "nameAr", label: "الاسم عربي", required: true }, { name: "nameEn", label: "Name", required: true }, { name: "currency", label: "العملة", type: "select", options: currencies.map((x) => x.code) }, { name: "vatRate", label: "VAT %", type: "number" }, { name: "pricesIncludeTax", label: "شاملة الضريبة", type: "checkbox" }, { name: "isActive", label: "مفعلة", type: "checkbox" }, { name: "shippingEnabled", label: "الشحن متاح", type: "checkbox" }]} /></div></details>
      </Panel>
      <Panel title="الفئات">
        <div className="mb-4 flex flex-wrap gap-2">{cats.map((c) => <span key={c.id} className="badge gap-2 bg-ink-100 py-1 dark:bg-ink-800">{c.icon} {c.nameAr} / {c.nameEn} <ActionButton url={`/api/v1/admin/categories/${c.id}`} method="DELETE" label="×" className="text-red-600" confirm="حذف الفئة؟" /></span>)}</div>
        <JsonForm url="/api/v1/admin/categories" submitLabel="إضافة فئة" resetOnDone wrapId="category" fields={[{ name: "nameAr", label: "الاسم عربي", required: true }, { name: "nameEn", label: "Name", required: true }, { name: "slug", label: "الرابط (slug)", dir: "ltr", required: true }, { name: "icon", label: "أيقونة (إيموجي)" }, { name: "parentId", label: "فئة أب", type: "select", options: [["", "—"], ...cats.map((c) => [c.id, c.nameAr] as [string, string])] }, { name: "sortOrder", label: "الترتيب", type: "number" }]} />
      </Panel>
    </div>
  );
}
