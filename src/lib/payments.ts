import Stripe from "stripe";
import type { Order } from "@prisma/client";
import { db } from "./db";
import { getSettings } from "./settings";
import { CURRENCY_DECIMALS, convert } from "./money";
import { getRates } from "./currency";

/**
 * Hosted payment flows only — card data never touches our servers (PCI-DSS SAQ-A).
 * - Stripe Checkout: Visa/Mastercard/Apple Pay/Google Pay
 * - Tap Payments: BENEFIT, BenefitPay, mada, KNET, Apple Pay, cards (GCC)
 * - PayPal Orders v2
 */
/** Tap expects { country_code: "973", number: "33334444" }; omit the phone when it cannot be split reliably. */
export function tapPhone(raw?: string | null) {
  const d = String(raw || "").replace(/[^\d+]/g, "").replace(/^00/, "+");
  const m = d.match(/^\+(973|966|971|965|974|968|20|962|1|44)(\d{6,12})$/);
  return m ? { country_code: m[1], number: m[2] } : undefined;
}

export type Provider = "stripe" | "tap" | "paypal";
/** Currencies PayPal can charge in (https://developer.paypal.com/reference/currency-codes/). */
export const PAYPAL_CURRENCIES = ["AUD", "BRL", "CAD", "CNY", "CZK", "DKK", "EUR", "HKD", "HUF", "ILS", "JPY", "MYR", "MXN", "TWD", "NZD", "NOK", "PHP", "PLN", "GBP", "SGD", "SEK", "CHF", "THB", "USD"];
/** Amount/currency PayPal will charge for an order (USD conversion for unsupported currencies). */
export async function paypalCharge(total: number, currency: string) {
  if (PAYPAL_CURRENCIES.includes(currency)) return { amount: Math.round(total * 100) / 100, currency };
  const rates = await getRates();
  return { amount: Math.round(convert(total, currency, "USD", rates) * 100) / 100, currency: "USD" };
}

export async function availableProviders(currency: string): Promise<Provider[]> {
  const s = await getSettings(["payments.enabled"]);
  const en = s["payments.enabled"] as Record<string, boolean>;
  const out: Provider[] = [];
  if (en.tap && process.env.TAP_SECRET_KEY && ["BHD", "SAR", "AED", "KWD", "QAR", "OMR", "USD", "EUR"].includes(currency)) out.push("tap");
  if (en.stripe && process.env.STRIPE_SECRET_KEY) out.push("stripe");
  // PayPal doesn't support GCC currencies: those orders are charged in USD at the store's exchange rate.
  if (en.paypal && process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET) out.push("paypal");
  return out;
}

/** Stripe uses minor units; 3-decimal currencies (BHD/KWD/OMR) must be multiples of 10. */
export function toMinor(amount: number, currency: string) {
  const d = CURRENCY_DECIMALS[currency] ?? 2;
  const m = Math.round(amount * 10 ** d);
  return d === 3 ? Math.round(m / 10) * 10 : m;
}

let stripe: Stripe | null = null;
export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe غير مفعّل");
  if (!stripe) stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripe;
}

export async function startPayment(order: Order, provider: Provider, locale: string) {
  const base = process.env.APP_URL!;
  const success = `${base}/${locale}/checkout/return?order=${order.id}&provider=${provider}`;
  const cancel = `${base}/${locale}/cart?cancelled=1`;
  if (provider === "stripe") {
    const s = await getStripe().checkout.sessions.create({
      mode: "payment", customer_email: order.email, client_reference_id: order.id, locale: locale === "ar" ? "auto" : "en",
      line_items: [{ quantity: 1, price_data: { currency: order.currency.toLowerCase(), unit_amount: toMinor(Number(order.total), order.currency), product_data: { name: `Order ${order.number}` } } }],
      metadata: { orderId: order.id }, success_url: `${success}&session_id={CHECKOUT_SESSION_ID}`, cancel_url: cancel,
    });
    await db.payment.create({ data: { orderId: order.id, provider, providerRef: s.id, amount: order.total, currency: order.currency, status: "created" } });
    return s.url!;
  }
  if (provider === "tap") {
    const cfg = await getSettings(["payments.tapMethods"]);
    const addr = order.shippingAddress as { fullName?: string };
    const res = await fetch("https://api.tap.company/v2/charges", {
      method: "POST", headers: { Authorization: `Bearer ${process.env.TAP_SECRET_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(order.total), currency: order.currency, threeDSecure: true, save_card: false, description: `Order ${order.number}`,
        reference: { transaction: order.id, order: order.number }, metadata: { orderId: order.id },
        customer: { first_name: addr.fullName || "Customer", email: order.email, phone: tapPhone(order.phone) },
        source: { id: (cfg["payments.tapMethods"] as string[])[0] || "src_all" },
        post: { url: `${base}/api/v1/webhooks/tap` }, redirect: { url: success },
      }),
    });
    const j = (await res.json()) as { id?: string; transaction?: { url: string }; errors?: { description: string }[] };
    if (!res.ok || !j.transaction?.url) throw new Error(`Tap: ${j.errors?.[0]?.description || res.status}`);
    await db.payment.create({ data: { orderId: order.id, provider, providerRef: j.id, amount: order.total, currency: order.currency, status: "created" } });
    return j.transaction.url;
  }
  // PayPal
  const token = await paypalToken();
  const pp = await paypalCharge(Number(order.total), order.currency);
  const res = await fetch(`${paypalBase()}/v2/checkout/orders`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ reference_id: order.id, custom_id: order.id, description: `Order ${order.number}`, amount: { currency_code: pp.currency, value: pp.amount.toFixed(2) } }],
      application_context: { return_url: success, cancel_url: cancel, brand_name: "Rawaj", user_action: "PAY_NOW" } }),
  });
  const j = (await res.json()) as { id: string; links: { rel: string; href: string }[]; message?: string; details?: { issue?: string; description?: string }[] };
  if (!res.ok) throw new Error(`PayPal: ${j.details?.[0]?.description || j.message || "تعذر إنشاء الطلب"}`);
  await db.payment.create({ data: { orderId: order.id, provider, providerRef: j.id, amount: pp.amount, currency: pp.currency, status: "created" } });
  return j.links.find((l) => l.rel === "approve" || l.rel === "payer-action")!.href;
}

const paypalBase = () => (process.env.PAYPAL_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com");
async function paypalToken() {
  if (!process.env.PAYPAL_CLIENT_ID || !process.env.PAYPAL_CLIENT_SECRET) throw new Error("PayPal غير مفعّل — أضف PAYPAL_CLIENT_ID و PAYPAL_CLIENT_SECRET");
  const r = await fetch(`${paypalBase()}/v1/oauth2/token`, { method: "POST", headers: { Authorization: "Basic " + Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
  const j = (await r.json()) as { access_token?: string; error_description?: string };
  if (!r.ok || !j.access_token) throw new Error(`PayPal: ${j.error_description || "بيانات الدخول غير صحيحة"} — تأكد من PAYPAL_CLIENT_ID/SECRET و PAYPAL_MODE (sandbox/live)`);
  return j.access_token;
}

/** Verify a payment directly with the provider (never trust redirect query params alone). */
export async function verifyPayment(provider: Provider, ref: string): Promise<{ paid: boolean; orderId?: string; amount?: number; currency?: string; method?: string; raw?: unknown; status?: string; reason?: string }> {
  if (provider === "stripe") {
    const s = await getStripe().checkout.sessions.retrieve(ref);
    const cur = (s.currency || "").toUpperCase();
    const d = CURRENCY_DECIMALS[cur] ?? 2;
    return { paid: s.payment_status === "paid", orderId: s.metadata?.orderId, amount: (s.amount_total || 0) / 10 ** d, currency: cur, method: "card", raw: { id: s.id, payment_intent: s.payment_intent } };
  }
  if (provider === "tap") {
    const r = await fetch(`https://api.tap.company/v2/charges/${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${process.env.TAP_SECRET_KEY}` } });
    type Resp = { code?: string; message?: string };
    const j = (await r.json()) as { status?: string; amount: number; currency: string; metadata?: { orderId?: string }; reference?: { transaction?: string }; source?: { id?: string; payment_method?: string; payment_type?: string }; response?: Resp; gateway?: { response?: Resp }; acquirer?: { response?: Resp }; security?: { threeDSecure?: { status?: string } }; activities?: { status?: string; remarks?: string }[]; errors?: { description?: string }[] };
    if (!r.ok) return { paid: false, status: `HTTP ${r.status}`, reason: j.errors?.[0]?.description || "Tap rejected the verification request" };
    return { paid: j.status === "CAPTURED", orderId: j.metadata?.orderId || j.reference?.transaction, amount: j.amount, currency: j.currency, method: j.source?.payment_method?.toLowerCase(), raw: { id: ref, status: j.status, response: j.response, gateway: j.gateway?.response, acquirer: j.acquirer?.response, source: j.source, threeDSecure: j.security?.threeDSecure?.status, activities: j.activities?.slice(-6) }, status: j.status, reason: [j.response?.code, j.response?.message].filter(Boolean).join(" — ") || undefined };
  }
  const token = await paypalToken();
  const r = await fetch(`${paypalBase()}/v2/checkout/orders/${encodeURIComponent(ref)}/capture`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const j = (await r.json()) as { status: string; purchase_units?: { custom_id?: string; reference_id?: string; payments?: { captures?: { amount: { value: string; currency_code: string } }[] } }[] };
  const cap = j.purchase_units?.[0]?.payments?.captures?.[0];
  return { paid: j.status === "COMPLETED", orderId: j.purchase_units?.[0]?.reference_id, amount: cap ? parseFloat(cap.amount.value) : undefined, currency: cap?.amount.currency_code, method: "paypal", raw: { id: ref, status: j.status } };
}

/** Refund through the original provider. */
export async function refund(orderId: string, amount: number) {
  const pay = await db.payment.findFirst({ where: { orderId, status: "succeeded" }, orderBy: { createdAt: "desc" } });
  if (!pay) throw new Error("لا يوجد دفع ناجح لهذا الطلب");
  if (pay.provider === "stripe") {
    const raw = pay.raw as { payment_intent?: string };
    await getStripe().refunds.create({ payment_intent: raw.payment_intent!, amount: toMinor(amount, pay.currency) });
  } else if (pay.provider === "tap") {
    const r = await fetch("https://api.tap.company/v2/refunds", { method: "POST", headers: { Authorization: `Bearer ${process.env.TAP_SECRET_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ charge_id: pay.providerRef, amount, currency: pay.currency, reason: "requested_by_customer", post: { url: `${process.env.APP_URL}/api/v1/webhooks/tap` } }) });
    if (!r.ok) throw new Error(`Tap refund failed: ${r.status}`);
  } else {
    throw new Error("استرداد PayPal يتم من لوحة PayPal حالياً");
  }
  await db.payment.create({ data: { orderId, provider: pay.provider, providerRef: pay.providerRef, amount: -amount, currency: pay.currency, status: "refunded" } });
}
