import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/admin/ui";
import { JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
const SLUGS = [["privacy", "سياسة الخصوصية"], ["terms", "الشروط والأحكام"], ["shipping", "سياسة الشحن"], ["returns", "الاسترجاع والاسترداد"], ["affiliate-disclosure", "الإفصاح عن روابط العمولة"], ["cookies", "ملفات تعريف الارتباط"], ["seller-identity", "هوية البائع والمسؤول عن التنفيذ"], ["contact", "بيانات التواصل"]];
export default async function Page({ searchParams }: { searchParams: Promise<{ slug?: string; locale?: string }> }) {
  await adminGuard("settings.manage");
  const sp = await searchParams; const slug = sp.slug || "privacy", locale = sp.locale || "ar";
  const page = await db.legalPage.findUnique({ where: { slug_locale: { slug, locale } } });
  return (
    <div className="space-y-4">
      <PageHeader icon="legal" title="السياسات القانونية" desc="نماذج أولية مبنية على متطلبات التجارة الإلكترونية وحماية المستهلك في البحرين والخليج — يجب مراجعتها من مستشار قانوني قبل الإطلاق. المتغيرات المتاحة: {{storeName}} {{legalName}} {{cr}} {{vat}} {{address}} {{email}} {{phone}} {{whatsapp}}" />
      <div className="flex flex-wrap gap-2">{SLUGS.map(([s, l]) => <a key={s} href={`?slug=${s}&locale=${locale}`} className={s === slug ? "btn-dark btn-sm" : "btn-ghost btn-sm"}>{l}</a>)}<span className="mx-2" />{["ar", "en"].map((l) => <a key={l} href={`?slug=${slug}&locale=${l}`} className={l === locale ? "btn-dark btn-sm" : "btn-ghost btn-sm"}>{l}</a>)}</div>
      <Panel><JsonForm key={`${slug}-${locale}`} url="/api/v1/admin/legal" method="PUT" initial={{ title: page?.title || "", content: page?.content || "" }} wrapId="legal" wrapCtx={{ slug, locale }}
        fields={[{ name: "title", label: "العنوان", required: true, full: true, dir: locale === "ar" ? "rtl" : "ltr" }, { name: "content", label: "المحتوى (HTML)", type: "textarea", dir: locale === "ar" ? "rtl" : "ltr" }]} />
        <a className="mt-3 inline-block text-sm text-brand-600" target="_blank" href={`/${locale}/legal/${slug}`}>معاينة ↗</a></Panel>
    </div>
  );
}
