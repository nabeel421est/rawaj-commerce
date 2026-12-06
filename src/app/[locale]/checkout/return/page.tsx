import Link from "next/link";
import { storeCtx } from "@/lib/store";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { verifyPayment, type Provider } from "@/lib/payments";
import { markPaid } from "@/lib/orders";
import { formatMoney } from "@/lib/money";
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale); const { t } = ctx;
  const order = sp.order ? await db.order.findUnique({ where: { id: sp.order } }) : null;
  if (!order) return <div className="container-x py-16 text-center">{t.error}</div>;
  let paid = order.status !== "PENDING_PAYMENT", error = "", detail = "";
  if (!paid) {
    // Verify server-side with the provider; never trust query params alone
    const provider = sp.provider as Provider;
    const ref = provider === "stripe" ? sp.session_id : provider === "tap" ? sp.tap_id : sp.token;
    const pay = await db.payment.findFirst({ where: { orderId: order.id, provider, ...(provider === "tap" ? {} : { providerRef: ref }) } });
    if (ref && pay) {
      try {
        const v = await verifyPayment(provider, ref);
        if (v.paid && v.orderId === order.id) { await markPaid(order.id, provider, ref, v.amount!, v.currency!, v.raw, v.method); paid = true; }
        else {
          error = locale === "ar" ? "لم يكتمل الدفع" : "Payment not completed";
          const st: Record<string, string> = { DECLINED: "رفض البنك البطاقة", CANCELLED: "تم إلغاء الدفع", ABANDONED: "لم يُستكمل الدفع في صفحة البوابة", FAILED: "فشلت العملية", TIMEDOUT: "انتهت مهلة الدفع", RESTRICTED: "العملية مقيّدة من البوابة", INITIATED: "لم تُستكمل خطوة الدفع بعد", UNKNOWN: "حالة غير معروفة" };
          detail = [v.status && (locale === "ar" ? st[v.status] || v.status : v.status), v.reason].filter(Boolean).join(" · ");
          // Keep the provider's answer on the payment record so the admin can see why it failed
          await db.payment.update({ where: { id: pay.id }, data: { status: (v.status || "failed").toLowerCase(), raw: (v.raw ?? { status: v.status, reason: v.reason }) as Prisma.InputJsonValue } }).catch(() => null);
          if (v.paid && v.orderId !== order.id) detail = locale === "ar" ? "الدفع لا يخص هذا الطلب" : "Payment belongs to another order";
        }
      } catch (e) { error = (e as Error).message; }
    } else error = locale === "ar" ? "تعذر التحقق من الدفع" : "Could not verify payment";
  }
  return (
    <div className="container-x max-w-xl py-16 text-center">
      <div className="card space-y-4 p-8">
        <div className="text-5xl">{paid ? "✅" : "⚠️"}</div>
        <h1 className="text-2xl font-bold">{paid ? (locale === "ar" ? "شكراً! تم تأكيد طلبك" : "Thank you! Your order is confirmed") : error}</h1>
        {!paid && detail && <p className="text-sm text-red-600" dir="auto">{detail}</p>}
        {!paid && <p className="text-xs text-ink-400">{locale === "ar" ? "لم يتأكد أي دفع لهذا الطلب، ومنتجاتك ما زالت في السلة لتحاول مرة أخرى." : "No payment was confirmed for this order; your items are still in your cart."}</p>}
        <p>{t.orderNumber}: <b dir="ltr">{order.number}</b></p>
        <p>{t.total}: {formatMoney(Number(order.total), order.currency, locale)}</p>
        <div className="flex justify-center gap-2"><Link className="btn-primary" href={`/${locale}/track?number=${order.number}`}>{t.track}</Link><Link className="btn-ghost" href={`/${locale}`}>{t.continueShopping}</Link></div>
      </div>
    </div>
  );
}
