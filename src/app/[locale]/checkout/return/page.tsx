import Link from "next/link";
import { storeCtx } from "@/lib/store";
import { db } from "@/lib/db";
import { verifyPayment, type Provider } from "@/lib/payments";
import { markPaid } from "@/lib/orders";
import { formatMoney } from "@/lib/money";
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale); const { t } = ctx;
  const order = sp.order ? await db.order.findUnique({ where: { id: sp.order } }) : null;
  if (!order) return <div className="container-x py-16 text-center">{t.error}</div>;
  let paid = order.status !== "PENDING_PAYMENT", error = "";
  if (!paid) {
    // Verify server-side with the provider; never trust query params alone
    const provider = sp.provider as Provider;
    const ref = provider === "stripe" ? sp.session_id : provider === "tap" ? sp.tap_id : sp.token;
    const pay = await db.payment.findFirst({ where: { orderId: order.id, provider, ...(provider === "tap" ? {} : { providerRef: ref }) } });
    if (ref && pay) {
      try {
        const v = await verifyPayment(provider, ref);
        if (v.paid && v.orderId === order.id) { await markPaid(order.id, provider, ref, v.amount!, v.currency!, v.raw, v.method); paid = true; }
        else error = locale === "ar" ? "لم يكتمل الدفع" : "Payment not completed";
      } catch (e) { error = (e as Error).message; }
    } else error = locale === "ar" ? "تعذر التحقق من الدفع" : "Could not verify payment";
  }
  return (
    <div className="container-x max-w-xl py-16 text-center">
      <div className="card space-y-4 p-8">
        <div className="text-5xl">{paid ? "✅" : "⚠️"}</div>
        <h1 className="text-2xl font-bold">{paid ? (locale === "ar" ? "شكراً! تم تأكيد طلبك" : "Thank you! Your order is confirmed") : error}</h1>
        <p>{t.orderNumber}: <b dir="ltr">{order.number}</b></p>
        <p>{t.total}: {formatMoney(Number(order.total), order.currency, locale)}</p>
        <div className="flex justify-center gap-2"><Link className="btn-primary" href={`/${locale}/track?number=${order.number}`}>{t.track}</Link><Link className="btn-ghost" href={`/${locale}`}>{t.continueShopping}</Link></div>
      </div>
    </div>
  );
}
