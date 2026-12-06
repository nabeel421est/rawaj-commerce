import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { Panel } from "@/components/admin/ui";
import { Icon } from "@/components/admin/icons";
import { JsonForm, ActionButton } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
const INT_NAMES = { tap: "Tap", stripe: "Stripe", paypal: "PayPal", openai: "OpenAI (الذكاء الاصطناعي)", smtp: "البريد SMTP", redis: "Redis (المهام الخلفية)" } as const;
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
      <div className="settings-hero">
        <div className="pointer-events-none absolute -bottom-16 end-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-200"><Icon name="settings" className="h-4 w-4" /> مركز التحكم</div>
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">الإعدادات</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">جميع الإعدادات قابلة للتعديل دون تغيير الكود. المفاتيح السرية (API keys) تُضبط في متغيرات البيئة على الخادم لحمايتها.</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur"><div className="text-3xl font-extrabold">{Object.values(env).filter(Boolean).length}<span className="text-lg text-white/60">/{Object.keys(env).length}</span></div><div className="text-[11px] text-white/70">تكاملات مفعّلة</div></div>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2">{(Object.entries(env) as [keyof typeof env, boolean][]).map(([k, v]) => <span key={k} className={`int-chip ${v ? "int-on" : "int-off"}`}>{v ? "●" : "○"} {INT_NAMES[k]}</span>)}</div>
      </div>
      <nav className="settings-tabs card sticky top-[4.5rem] z-10 flex gap-1 overflow-x-auto p-1.5 scrollbar-none">
        {([["store", "المتجر", "text-orange-500"], ["pricing", "التسعير", "text-emerald-500"], ["payments", "الدفع", "text-violet-500"], ["rules", "قواعد الهامش", "text-pink-500"], ["currencies", "العملات", "text-sky-500"], ["countries", "الدول والضرائب", "text-teal-500"], ["categories", "الفئات", "text-fuchsia-500"]] as const).map(([h, l, c]) => <a key={h} href={`#${h}`} className="inline-flex items-center gap-1.5"><Icon name={h} className={`h-4 w-4 ${c}`} />{l}</a>)}
      </nav>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel id="store" icon={<Icon name="store" className="h-[22px] w-[22px]" />} accent={0} title="المتجر والهوية القانونية" desc="الاسم والشعار وبيانات البائع القانونية التي تظهر في الفواتير والسياسات.">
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
        <Panel id="pricing" icon={<Icon name="pricing" className="h-[22px] w-[22px]" />} accent={2} title="التسعير الافتراضي للدروب شيبنج" desc="الهامش والرسوم والشحن المطبّقة عند عدم وجود قاعدة خاصة.">
          <JsonForm url="/api/v1/admin/settings" method="PUT"
            initial={{ t: s["pricing.defaultMarginType"], v: s["pricing.defaultMarginValue"], min: s["pricing.minProfitUsd"], fp: s["pricing.paymentFeePercent"], ff: s["pricing.paymentFeeFixedUsd"], inc: s["pricing.includeShippingInPrice"], ship: s["pricing.defaultShippingUsd"], free: s["pricing.freeShippingThresholdUsd"] }}
            wrapId="pricingSettings"
            fields={[{ name: "t", label: "نوع الهامش", type: "select", options: [["percent", "نسبة مئوية"], ["fixed", "مبلغ ثابت"]] }, { name: "v", label: "قيمة الهامش", type: "number" }, { name: "min", label: "أقل ربح لكل منتج USD", type: "number" }, { name: "ship", label: "تكلفة شحن افتراضية USD", type: "number" },
              { name: "fp", label: "رسوم الدفع %", type: "number" }, { name: "ff", label: "رسوم الدفع الثابتة USD", type: "number" }, { name: "free", label: "شحن مجاني فوق USD (0 = معطل)", type: "number" }, { name: "inc", label: "دمج الشحن في سعر المنتج", type: "checkbox" }]} />
        </Panel>
        <Panel id="payments" icon={<Icon name="payments" className="h-[22px] w-[22px]" />} accent={1} title="بوابات الدفع" desc="Tap تدعم BENEFIT و BenefitPay و Apple Pay و mada و KNET والبطاقات في الخليج. الدفع داخل المتجر لمنتجات الدروب شيبنج فقط.">
          <div className="mb-5 grid gap-2.5">
            {([["tap", "Tap Payments", "BENEFIT · Apple Pay · بطاقات", "🟠"], ["stripe", "Stripe", "Visa · Mastercard · Apple Pay", "🟣"], ["paypal", "PayPal", "حساب PayPal", "🔵"]] as const).map(([k, n, sub, dot]) => {
              const on = !!pay[k] && env[k];
              return (
                <div key={k} className="gw-card" data-on={on || undefined}>
                  <div className="flex items-center justify-between"><span className="font-bold">{dot} {n}</span><span className={`badge whitespace-nowrap ${on ? "bg-emerald-500 text-white" : env[k] ? "bg-amber-100 text-amber-800" : "bg-ink-100 text-ink-500 dark:bg-ink-800"}`}>{on ? "مفعّلة" : env[k] ? "جاهزة — غير مفعّلة" : "المفتاح غير مضبوط"}</span></div>
                  <div className="mt-1 text-xs text-ink-500">{sub}</div>
                </div>
              );
            })}
          </div>
          <JsonForm url="/api/v1/admin/settings" method="PUT" initial={{ ...pay, tapMethods: s["payments.tapMethods"] }}
            wrapId="paymentSettings"
            fields={[{ name: "tap", label: `Tap Payments (BENEFIT, Apple Pay, Cards) ${env.tap ? "" : "— المفتاح غير مضبوط"}`, type: "checkbox", full: true }, { name: "stripe", label: `Stripe (Visa, Mastercard, Apple Pay) ${env.stripe ? "" : "— المفتاح غير مضبوط"}`, type: "checkbox", full: true }, { name: "paypal", label: `PayPal ${env.paypal ? "" : "— المفتاح غير مضبوط"}`, type: "checkbox", full: true },
              { name: "tapMethods", label: "مصدر Tap", type: "list", help: "src_all = كل الطرق، src_bh.benefit = بنفت، src_apple_pay، src_card" }]} />
        </Panel>
        <Panel id="rules" icon={<Icon name="rules" className="h-[22px] w-[22px]" />} accent={3} title="قواعد هامش الربح" desc="قواعد حسب المورد أو الفئة أو شريحة التكلفة؛ الأعلى أولوية يُطبّق أولاً.">
          <table className="table mb-4"><thead><tr><th>القاعدة</th><th>الشرط</th><th>الهامش</th><th /></tr></thead><tbody>{rules.map((r) => <tr key={r.id}><td>{r.name} <span className="text-xs text-ink-400">(أولوية {r.priority})</span></td><td className="text-xs">{suppliers.find((x) => x.id === r.supplierId)?.name || "كل الموردين"} · {cats.find((c) => c.id === r.categoryId)?.nameAr || "كل الفئات"} · {r.minCost != null ? Number(r.minCost) : 0}–{r.maxCost != null ? Number(r.maxCost) : "∞"}$</td><td>{Number(r.marginValue)}{r.marginType === "percent" ? "%" : "$"} {r.roundTo ? `→ ${Number(r.roundTo)}` : ""}</td><td><ActionButton url={`/api/v1/admin/pricing-rules/${r.id}`} method="DELETE" label="حذف" /></td></tr>)}</tbody></table>
          <JsonForm url="/api/v1/admin/pricing-rules" submitLabel="إضافة قاعدة" resetOnDone initial={{ marginType: "percent", isActive: true }} wrapId="pricingRule"
            fields={[{ name: "name", label: "اسم القاعدة", required: true }, { name: "priority", label: "الأولوية", type: "number" }, { name: "supplierId", label: "المورد", type: "select", options: [["", "الكل"], ...suppliers.map((x) => [x.id, x.name] as [string, string])] }, { name: "categoryId", label: "الفئة", type: "select", options: [["", "الكل"], ...cats.map((c) => [c.id, c.nameAr] as [string, string])] },
              { name: "minCost", label: "من تكلفة $", type: "number" }, { name: "maxCost", label: "إلى تكلفة $", type: "number" }, { name: "marginType", label: "النوع", type: "select", options: [["percent", "%"], ["fixed", "$"]] }, { name: "marginValue", label: "القيمة", type: "number", required: true }, { name: "roundTo", label: "تقريب الكسور (مثال 0.99)", type: "number" }, { name: "isActive", label: "مفعلة", type: "checkbox" }]} />
        </Panel>
      </div>
      <Panel id="currencies" icon={<Icon name="currencies" className="h-[22px] w-[22px]" />} accent={4} title="العملات وأسعار الصرف" desc="1 USD = … بكل عملة. تُحدّث تلقائياً كل 6 ساعات عبر العامل الخلفي، وعملات الخليج مربوطة بالدولار.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{currencies.map((c) => (
          <div key={c.code} className="gw-card" data-on={c.isActive || undefined}>
            <div className="mb-2 flex items-center justify-between"><span className="text-lg font-extrabold" dir="ltr">{c.code} <span className="text-sm font-semibold text-ink-400">{c.symbol}</span></span><span className="text-xs text-ink-500">{c.nameAr}</span></div>
            <JsonForm url={`/api/v1/admin/currencies/${c.code}`} method="PATCH" initial={{ rateToUsd: Number(c.rateToUsd), isActive: c.isActive }} fields={[{ name: "rateToUsd", label: "سعر الصرف", type: "number" }, { name: "isActive", label: "مفعلة", type: "checkbox" }]} />
          </div>))}</div>
      </Panel>
      <Panel id="countries" icon={<Icon name="countries" className="h-[22px] w-[22px]" />} accent={2} title="الدول والضرائب" desc="العملة وضريبة القيمة المضافة وتوفر الشحن لكل دولة.">
        <div className="grid gap-3 lg:grid-cols-2">{countries.map((c) => (
          <div key={c.code} className="gw-card" data-on={c.isActive || undefined}>
            <div className="mb-3 flex items-center justify-between"><span className="font-bold">{c.nameAr}</span><span className="badge bg-white/70 text-ink-600 ring-1 ring-ink-200 dark:bg-white/5 dark:text-ink-300 dark:ring-white/10" dir="ltr">{c.code}</span></div>
            <JsonForm url={`/api/v1/admin/countries/${c.code}`} method="PATCH" initial={{ currency: c.currency, vatRate: Number(c.vatRate), pricesIncludeTax: c.pricesIncludeTax, isActive: c.isActive, shippingEnabled: c.shippingEnabled }}
          fields={[{ name: "currency", label: "العملة", type: "select", options: currencies.map((x) => x.code) }, { name: "vatRate", label: "ضريبة القيمة المضافة %", type: "number" }, { name: "pricesIncludeTax", label: "الأسعار شاملة الضريبة", type: "checkbox" }, { name: "isActive", label: "مفعلة", type: "checkbox" }, { name: "shippingEnabled", label: "الشحن متاح", type: "checkbox" }]} />
          </div>))}</div>
        <details className="mt-3"><summary className="btn-ghost btn-sm cursor-pointer list-none">＋ إضافة دولة</summary><div className="mt-3"><JsonForm url="/api/v1/admin/countries" resetOnDone initial={{ isActive: true, shippingEnabled: true, pricesIncludeTax: true, vatRate: 0 }} fields={[{ name: "code", label: "الرمز (ISO)", dir: "ltr", required: true }, { name: "nameAr", label: "الاسم عربي", required: true }, { name: "nameEn", label: "Name", required: true }, { name: "currency", label: "العملة", type: "select", options: currencies.map((x) => x.code) }, { name: "vatRate", label: "VAT %", type: "number" }, { name: "pricesIncludeTax", label: "شاملة الضريبة", type: "checkbox" }, { name: "isActive", label: "مفعلة", type: "checkbox" }, { name: "shippingEnabled", label: "الشحن متاح", type: "checkbox" }]} /></div></details>
      </Panel>
      <Panel id="categories" icon={<Icon name="categories" className="h-[22px] w-[22px]" />} accent={5} title="الفئات" desc="فئات المتجر وترتيبها وأيقوناتها.">
        <div className="mb-4 flex flex-wrap gap-2">{cats.map((c) => <span key={c.id} className="badge gap-2 bg-gradient-to-l from-violet-50 to-amber-50 py-1.5 ring-1 ring-violet-100 dark:from-white/5 dark:to-white/5 dark:ring-white/10">{c.icon} {c.nameAr} / {c.nameEn} <ActionButton url={`/api/v1/admin/categories/${c.id}`} method="DELETE" label="×" className="text-red-600" confirm="حذف الفئة؟" /></span>)}</div>
        <JsonForm url="/api/v1/admin/categories" submitLabel="إضافة فئة" resetOnDone wrapId="category" fields={[{ name: "nameAr", label: "الاسم عربي", required: true }, { name: "nameEn", label: "Name", required: true }, { name: "slug", label: "الرابط (slug)", dir: "ltr", required: true }, { name: "icon", label: "أيقونة (إيموجي)" }, { name: "parentId", label: "فئة أب", type: "select", options: [["", "—"], ...cats.map((c) => [c.id, c.nameAr] as [string, string])] }, { name: "sortOrder", label: "الترتيب", type: "number" }]} />
      </Panel>
    </div>
  );
}
