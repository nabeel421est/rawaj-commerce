import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { pushEnabled } from "@/lib/push";
import { PageHeader, Panel, StatusBadge, dt, usd, KpiStrip, G } from "@/components/admin/ui";
import { Megaphone, Rocket, CircleDollarSign, MailCheck, BellRing, TicketPercent, ChartLine, ScanEye, Rss, MessageCircle } from "lucide-react";
import { ActionButton, JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("marketing.manage");
  const [campaigns, spend, coupons, subs, pushSubs, s] = await Promise.all([
    db.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 50 }), db.adSpend.findMany({ orderBy: { date: "desc" }, take: 30, include: { campaign: { select: { name: true } } } }),
    db.coupon.findMany({ orderBy: { code: "asc" } }), db.newsletterSubscriber.count({ where: { consent: true } }), db.pushSubscription.count(), getSettings(["marketing.pixels", "store.legalEntity"]),
  ]);
  const base = process.env.APP_URL || "";
  const spent = spend.reduce((a, x) => a + Number(x.amountUsd), 0);
  return (
    <div className="space-y-6">
      <PageHeader icon="marketing" title="التسويق والإعلانات" desc="لا يتم إطلاق أي حملة مدفوعة أو زيادة ميزانية إلا بعد موافقة الإدارة. البكسلات تعمل فقط بعد موافقة الزائر على ملفات الارتباط." />
      <KpiStrip items={[
        { label: "كل الحملات", value: campaigns.length, icon: Megaphone, grad: G.orange },
        { label: "حملات نشطة", value: campaigns.filter((c) => c.status === "running").length, icon: Rocket, grad: G.green, hint: `${campaigns.filter((c) => c.status === "awaiting_approval").length} بانتظار الموافقة` },
        { label: "إنفاق إعلاني (آخر 30 قيداً)", value: usd(spent), icon: CircleDollarSign, grad: G.pink },
        { label: "مشتركو النشرة", value: subs, icon: MailCheck, grad: G.blue },
        { label: "أجهزة الإشعارات", value: pushSubs, icon: BellRing, grad: G.violet },
      ]} />
      <Panel icon={<Megaphone className="h-[22px] w-[22px]" />} accent={0} title="الحملات">
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>الحملة</th><th>القناة</th><th>الحالة</th><th>الميزانية اليومية</th><th>المحتوى</th><th /></tr></thead><tbody>
          {campaigns.map((c) => { const cr = (c.creative || {}) as Record<string, string>; return <tr key={c.id}><td className="font-medium">{c.name}{c.aiGenerated && <span className="badge ms-1 bg-violet-100 text-violet-800">AI</span>}<div className="text-xs text-ink-400">{c.objective}</div></td><td>{c.channel}</td><td><StatusBadge s={c.status} /></td><td>{c.budgetDaily ? `${c.budgetDaily} ${c.currency}` : "—"}</td><td className="max-w-sm text-xs"><b>{cr.headlineAr}</b> {cr.textAr}</td>
            <td className="flex flex-wrap gap-1">{c.status === "awaiting_approval" && <ActionButton url={`/api/v1/admin/campaigns/${c.id}`} method="PATCH" body={{ status: "approved" }} label="اعتماد" className="btn-primary btn-sm" confirm="اعتماد الحملة والميزانية؟ يجب إطلاقها يدوياً من مدير الإعلانات." />}
              {c.status === "approved" && <ActionButton url={`/api/v1/admin/campaigns/${c.id}`} method="PATCH" body={{ status: "running" }} label="تم الإطلاق" />}{c.status === "running" && <ActionButton url={`/api/v1/admin/campaigns/${c.id}`} method="PATCH" body={{ status: "paused" }} label="إيقاف" />}</td></tr>; })}
          {!campaigns.length && <tr><td colSpan={6} className="text-center text-ink-400">لا توجد حملات — استخدم وكيل الذكاء الاصطناعي لاقتراح حملات أو أضف حملة يدوياً.</td></tr>}</tbody></table></div>
        <details className="mt-4"><summary className="btn-ghost btn-sm cursor-pointer">＋ حملة يدوية</summary><div className="mt-3"><JsonForm url="/api/v1/admin/campaigns" resetOnDone fields={[{ name: "name", label: "الاسم", required: true }, { name: "channel", label: "القناة", type: "select", options: ["meta", "tiktok", "google", "snapchat", "email", "whatsapp", "push"] }, { name: "objective", label: "الهدف" }, { name: "budgetDaily", label: "الميزانية اليومية USD", type: "number" }]} /></div></details>
      </Panel>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel icon={<ChartLine className="h-[22px] w-[22px]" />} accent={3} title="تكاليف الإعلانات" desc="لحساب العائد ROI و ROAS.">
          <JsonForm url="/api/v1/admin/ad-spend" resetOnDone fields={[{ name: "date", label: "التاريخ", type: "date", required: true }, { name: "channel", label: "القناة", type: "select", options: ["meta", "tiktok", "google", "snapchat", "other"] }, { name: "campaignId", label: "الحملة", type: "select", options: [["", "—"], ...campaigns.map((c) => [c.id, c.name] as [string, string])] }, { name: "amountUsd", label: "الإنفاق USD", type: "number", required: true }, { name: "clicks", label: "النقرات", type: "number" }, { name: "conversions", label: "التحويلات", type: "number" }, { name: "revenueUsd", label: "الإيراد المنسوب USD", type: "number" }]} wrapId="adSpend" />
          <table className="table mt-4"><tbody>{spend.map((x) => <tr key={x.id}><td className="text-xs">{x.date.toISOString().slice(0, 10)}</td><td>{x.channel}</td><td className="text-xs">{x.campaign?.name}</td><td>{usd(Number(x.amountUsd))}</td><td className="text-xs">{x.revenueUsd ? `ROAS ${(Number(x.revenueUsd) / Number(x.amountUsd)).toFixed(2)}x` : ""}</td></tr>)}</tbody></table>
        </Panel>
        <Panel icon={<ScanEye className="h-[22px] w-[22px]" />} accent={1} title="بكسلات التتبع" desc="تعمل بعد موافقة الزائر على ملفات الارتباط.">
          <JsonForm url="/api/v1/admin/settings" method="PUT" initial={s["marketing.pixels"]} wrapId="pixels"
            fields={[{ name: "metaPixelId", label: "Meta Pixel ID (Facebook / Instagram)", dir: "ltr" }, { name: "tiktokPixelId", label: "TikTok Pixel ID", dir: "ltr" }, { name: "ga4Id", label: "Google Analytics 4 (G-XXXX)", dir: "ltr" }, { name: "googleAdsId", label: "Google Ads (AW-XXXX)", dir: "ltr" }, { name: "snapPixelId", label: "Snapchat Pixel ID", dir: "ltr" }]} />
        </Panel>
        <Panel icon={<Rss className="h-[22px] w-[22px]" />} accent={4} title="كتالوجات المنتجات (Feeds)">
          <ul className="space-y-2 text-sm" dir="ltr">
            <li>Google Merchant Center: <code className="break-all text-xs">{base}/api/v1/feeds/google-merchant?currency=BHD&locale=ar</code></li>
            <li>Meta / TikTok / Snapchat Catalog: <code className="break-all text-xs">{base}/api/v1/feeds/meta?currency=BHD</code></li>
          </ul>
          <p className="mt-2 text-xs text-ink-500">تشمل المنتجات الحقيقية المنشورة والمتوفرة فقط (بدون المنتجات التجريبية).</p>
        </Panel>
        <Panel icon={<MessageCircle className="h-[22px] w-[22px]" />} accent={2} title="واتساب · البريد · الإشعارات الفورية">
          <div className="space-y-3 text-sm">
            <p>WhatsApp: {s["store.legalEntity"].whatsapp ? <a className="text-brand-600" dir="ltr" href={`https://wa.me/${s["store.legalEntity"].whatsapp.replace(/\D/g, "")}`}>{s["store.legalEntity"].whatsapp}</a> : "أضف الرقم من الإعدادات"} (زر التواصل يظهر في نافذة الدعم)</p>
            <p>مشتركو النشرة البريدية: <b>{subs}</b> — <a className="text-brand-600" href="/api/v1/admin/reports?type=subscribers&format=csv" download>تصدير</a> (يتطلب SMTP للإرسال)</p>
            <p>أجهزة مشتركة بالإشعارات: <b>{pushSubs}</b> {pushEnabled() ? "" : "— ⚠️ أضف مفاتيح VAPID لتفعيل الإشعارات"}</p>
            {pushEnabled() && <JsonForm url="/api/v1/admin/push" submitLabel="إرسال إشعار للجميع" resetOnDone fields={[{ name: "title", label: "العنوان", required: true }, { name: "body", label: "النص", required: true }, { name: "url", label: "الرابط", dir: "ltr" }]} />}
          </div>
        </Panel>
      </div>
      <Panel icon={<TicketPercent className="h-[22px] w-[22px]" />} accent={5} title="كوبونات الخصم">
        <table className="table"><thead><tr><th>الكود</th><th>النوع</th><th>القيمة</th><th>الاستخدام</th><th>الصلاحية</th><th /></tr></thead><tbody>
          {coupons.map((c) => <tr key={c.id}><td><span className="rounded-lg border-2 border-dashed border-fuchsia-300 bg-gradient-to-l from-fuchsia-50 to-amber-50 px-2.5 py-1 font-mono font-bold text-fuchsia-700 dark:from-white/5 dark:to-white/5 dark:text-fuchsia-300">{c.code}</span></td><td>{c.type}</td><td>{Number(c.value)} {c.type === "percent" ? "%" : c.currency || "USD"}</td><td>{c.usedCount}/{c.maxUses ?? "∞"}</td><td className="text-xs">{c.endsAt ? dt(c.endsAt) : "—"}</td><td className="flex gap-1"><ActionButton url={`/api/v1/admin/coupons/${c.id}`} method="PATCH" body={{ isActive: !c.isActive }} label={c.isActive ? "إيقاف" : "تفعيل"} /><ActionButton url={`/api/v1/admin/coupons/${c.id}`} method="DELETE" label="حذف" confirm="حذف الكوبون؟" /></td></tr>)}</tbody></table>
        <div className="mt-4"><JsonForm url="/api/v1/admin/coupons" submitLabel="إضافة كوبون" resetOnDone fields={[{ name: "code", label: "الكود", required: true, dir: "ltr" }, { name: "type", label: "النوع", type: "select", options: [["percent", "نسبة %"], ["fixed", "مبلغ ثابت"], ["free_shipping", "شحن مجاني"]] }, { name: "value", label: "القيمة", type: "number", required: true }, { name: "currency", label: "العملة (للمبلغ الثابت)", dir: "ltr" }, { name: "minSubtotal", label: "الحد الأدنى للسلة", type: "number" }, { name: "maxUses", label: "أقصى عدد استخدامات", type: "number" }, { name: "endsAt", label: "ينتهي في", type: "date" }, { name: "isActive", label: "مفعّل", type: "checkbox" }]} initial={{ type: "percent", isActive: true }} /></div>
      </Panel>
    </div>
  );
}
