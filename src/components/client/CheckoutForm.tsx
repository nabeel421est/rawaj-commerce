"use client";
import { useState } from "react";
import { api } from "./api";
import { toast } from "./toast";
import type { Dict } from "@/i18n/dictionaries";

type Addr = { fullName: string; phone: string; country: string; province: string; city: string; line1: string; line2: string; postalCode: string };
const PAYPAL_CUR = ["AUD", "BRL", "CAD", "CNY", "CZK", "DKK", "EUR", "HKD", "HUF", "ILS", "JPY", "MYR", "MXN", "TWD", "NZD", "NOK", "PHP", "PLN", "GBP", "SGD", "SEK", "CHF", "THB", "USD"];
const NAMES: Record<string, string> = { stripe: "Visa / Mastercard / Apple Pay (Stripe)", tap: "BENEFIT · BenefitPay · Apple Pay · mada · Cards (Tap)", paypal: "PayPal" };

export function CheckoutForm({ locale, t, currency, defaultCountry, email: e0, countries, address, providers }: { locale: string; t: Dict; currency: string; defaultCountry: string; email: string; countries: { code: string; label: string }[]; address: Addr | null; providers: string[] }) {
  const [a, setA] = useState<Addr>(address || { fullName: "", phone: "", country: defaultCountry, province: "", city: "", line1: "", line2: "", postalCode: "" });
  const [email, setEmail] = useState(e0);
  const [provider, setProvider] = useState(providers[0] || "");
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);
  const f = (k: keyof Addr, label: string, req = true, type = "text") => (
    <div><label className="label" htmlFor={k}>{label}{req && " *"}</label><input id={k} type={type} required={req} className="input" value={a[k]} onChange={(e) => setA({ ...a, [k]: e.target.value })} /></div>
  );
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault(); setBusy(true);
    try { const r = await api<{ redirectUrl: string }>("/api/v1/checkout", { body: { address: a, email, provider, locale, currency } }); window.location.href = r.redirectUrl; }
    catch (e) { toast((e as Error).message, "err"); setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-3">
      <div className="card grid gap-4 p-5 sm:grid-cols-2 lg:col-span-2">
        <div className="sm:col-span-2"><label className="label">{t.email} *</label><input type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {f("fullName", t.fullName)}{f("phone", t.phone, true, "tel")}
        <div><label className="label">{t.country} *</label><select className="input" value={a.country} onChange={(e) => setA({ ...a, country: e.target.value })}>{countries.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select></div>
        {f("province", t.province, false)}{f("city", t.city)}{f("postalCode", t.postalCode, false)}
        <div className="sm:col-span-2">{f("line1", t.address)}</div><div className="sm:col-span-2">{f("line2", t.address2, false)}</div>
      </div>
      <div className="card h-fit space-y-4 p-5">
        <div className="font-semibold">{t.payWith}</div>
        {providers.length ? providers.map((p) => (
          <label key={p} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${provider === p ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20" : "border-ink-200 dark:border-ink-700"}`}>
            <input type="radio" name="provider" checked={provider === p} onChange={() => setProvider(p)} />{NAMES[p]}{p === "paypal" && !PAYPAL_CUR.includes(currency) && <span className="text-xs text-ink-500">{locale === "ar" ? " — يُحصّل بالدولار الأمريكي بسعر الصرف الحالي" : " — charged in USD at the current rate"}</span>}
          </label>
        )) : <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{locale === "ar" ? `لا توجد بوابة دفع مفعّلة لعملة ${currency}. يرجى تفعيل بوابة من لوحة الإدارة.` : `No payment gateway is enabled for ${currency}.`}</p>}
        <label className="flex items-start gap-2 text-xs"><input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>{locale === "ar" ? "أوافق على " : "I agree to the "}<a className="underline" target="_blank" href={`/${locale}/legal/terms`}>{t.terms}</a> · <a className="underline" target="_blank" href={`/${locale}/legal/returns`}>{t.returnsPolicy}</a></span></label>
        <button disabled={busy || !providers.length} className="btn-primary w-full py-3">{busy ? t.loading : t.placeOrder}</button>
        <p className="text-center text-[11px] text-ink-400">🔒 {locale === "ar" ? "الدفع يتم عبر صفحة البوابة الآمنة؛ لا نخزن بيانات البطاقة." : "Payment happens on the gateway's secure page; we never store card data."}</p>
      </div>
    </form>
  );
}
