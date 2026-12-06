import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ShieldCheck, FileText, Truck, Undo2, Link2, Cookie, Building2, Contact, Eye, type LucideIcon } from "lucide-react";
import { JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
const SLUGS: [string, string, LucideIcon, string][] = [["privacy", "سياسة الخصوصية", ShieldCheck, "from-violet-500 to-fuchsia-500"], ["terms", "الشروط والأحكام", FileText, "from-sky-400 to-indigo-500"], ["shipping", "سياسة الشحن", Truck, "from-amber-400 to-orange-500"], ["returns", "الاسترجاع والاسترداد", Undo2, "from-pink-400 to-rose-500"], ["affiliate-disclosure", "الإفصاح عن روابط العمولة", Link2, "from-lime-400 to-emerald-500"], ["cookies", "ملفات تعريف الارتباط", Cookie, "from-yellow-400 to-amber-600"], ["seller-identity", "هوية البائع", Building2, "from-teal-400 to-cyan-600"], ["contact", "بيانات التواصل", Contact, "from-indigo-400 to-purple-600"]];
export default async function Page({ searchParams }: { searchParams: Promise<{ slug?: string; locale?: string }> }) {
  await adminGuard("settings.manage");
  const sp = await searchParams; const slug = sp.slug || "privacy", locale = sp.locale || "ar";
  const page = await db.legalPage.findUnique({ where: { slug_locale: { slug, locale } } });
  return (
    <div className="space-y-4">
      <PageHeader icon="legal" title="السياسات القانونية" desc="نماذج أولية مبنية على متطلبات التجارة الإلكترونية وحماية المستهلك في البحرين والخليج — يجب مراجعتها من مستشار قانوني قبل الإطلاق. المتغيرات المتاحة: {{storeName}} {{legalName}} {{cr}} {{vat}} {{address}} {{email}} {{phone}} {{whatsapp}}" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{SLUGS.map(([s, l, Ic, g]) => (
        <a key={s} href={`?slug=${s}&locale=${locale}`} className={`flex items-center gap-3 rounded-2xl p-3 text-sm font-semibold transition hover:-translate-y-0.5 ${s === slug ? `bg-gradient-to-br ${g} text-white shadow-lg` : "card"}`}>
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${s === slug ? "bg-white/25" : `bg-gradient-to-br ${g} text-white shadow`}`}><Ic className="h-[18px] w-[18px]" /></span>{l}
        </a>))}</div>
      <div className="flex items-center gap-2"><span className="text-xs font-semibold text-ink-500">اللغة:</span>{[["ar", "العربية"], ["en", "English"]].map(([l, n]) => <a key={l} href={`?slug=${slug}&locale=${l}`} className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${l === locale ? "bg-gradient-to-l from-violet-500 to-fuchsia-500 text-white shadow" : "bg-white/80 ring-1 ring-ink-200 dark:bg-white/5 dark:ring-white/10"}`}>{n}</a>)}</div>
      <Panel icon={(() => { const c = SLUGS.find((x) => x[0] === slug); const Ic = c ? c[2] : FileText; return <Ic className="h-[22px] w-[22px]" />; })()} accent={1} title={SLUGS.find((x) => x[0] === slug)?.[1] || slug} desc={locale === "ar" ? "النسخة العربية" : "English version"}><JsonForm key={`${slug}-${locale}`} url="/api/v1/admin/legal" method="PUT" initial={{ title: page?.title || "", content: page?.content || "" }} wrapId="legal" wrapCtx={{ slug, locale }}
        fields={[{ name: "title", label: "العنوان", required: true, full: true, dir: locale === "ar" ? "rtl" : "ltr" }, { name: "content", label: "المحتوى (HTML)", type: "textarea", dir: locale === "ar" ? "rtl" : "ltr" }]} />
        <a className="btn-ghost btn-sm mt-3" target="_blank" href={`/${locale}/legal/${slug}`}><Eye className="h-4 w-4 text-sky-500" /> معاينة الصفحة</a></Panel>
    </div>
  );
}
