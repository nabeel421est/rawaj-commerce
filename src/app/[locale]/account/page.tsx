import Link from "next/link";
import { redirect } from "next/navigation";
import { storeCtx } from "@/lib/store";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { MfaSetup, LogoutButton, ChangePassword } from "@/components/client/AccountTools";
import { isStaff } from "@/lib/rbac";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const ctx = await storeCtx(locale); const { t } = ctx;
  if (!ctx.user) redirect(`/${locale}/login?next=/${locale}/account`);
  const [orders, alerts] = await Promise.all([
    db.order.findMany({ where: { userId: ctx.user.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.priceAlert.findMany({ where: { userId: ctx.user.id, isActive: true }, include: { product: { select: { slug: true, titleAr: true, titleEn: true } } } }),
  ]);
  return (
    <div className="container-x grid gap-6 py-8 lg:grid-cols-3">
      <div className="space-y-4">
        <div className="card space-y-2 p-5"><div className="text-lg font-bold">{ctx.user.name || ctx.user.email}</div><div className="text-sm text-ink-500">{ctx.user.email}</div>
          <div className="flex flex-wrap gap-2 pt-2">{isStaff(ctx.user.role) && <Link className="btn-dark" href="/admin">لوحة الإدارة</Link>}<LogoutButton label={t.logout} to={`/${locale}`} /></div></div>
        <div className="card space-y-3 p-5"><div className="font-semibold">{t.twoFactor}</div><MfaSetup enabled={ctx.user.totpEnabled} locale={locale} /></div>
        <div className="card space-y-3 p-5"><div className="font-semibold">🔑 {locale === "ar" ? "كلمة المرور" : "Password"}</div><ChangePassword locale={locale} /></div>
        <div className="card space-y-2 p-5"><div className="font-semibold">🔔 {t.priceAlert}</div>{alerts.length ? alerts.map((a) => <Link key={a.id} className="block text-sm text-brand-600" href={`/${locale}/p/${a.product.slug}`}>{a.product.titleAr || a.product.titleEn}</Link>) : <p className="text-sm text-ink-500">—</p>}</div>
      </div>
      <div className="card p-5 lg:col-span-2">
        <h2 className="mb-4 text-xl font-bold">{t.orders}</h2>
        {orders.length ? <table className="table"><thead><tr><th>{t.orderNumber}</th><th>{t.status}</th><th>{t.total}</th><th /></tr></thead><tbody>
          {orders.map((o) => <tr key={o.id}><td dir="ltr" className="text-start">{o.number}</td><td>{o.status}</td><td>{formatMoney(Number(o.total), o.currency, locale)}</td><td><Link className="text-brand-600" href={`/${locale}/account/orders/${o.number}`}>→</Link></td></tr>)}
        </tbody></table> : <p className="text-ink-500">{t.noResults}</p>}
      </div>
    </div>
  );
}
