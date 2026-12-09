"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { toast } from "./toast";
import type { Dict } from "@/i18n/dictionaries";

type Line = { id: string; offerId: string; variantId: string | null; title: string; image: string | null; options: Record<string, string> | null; quantity: number; unitPrice: number; isDemo: boolean };
type Cart = { items: Line[]; totals: { subtotal: number; shipping: number; discount: number; tax: number; total: number; currency: string; taxInclusive: boolean; coupon: string | null } | null; error?: string; affiliateNotice?: boolean };

export function fmt(n: number, c: string, l: string) { const d = ["BHD", "KWD", "OMR"].includes(c) ? 3 : 2; return new Intl.NumberFormat(l === "ar" ? "ar-BH-u-nu-latn" : "en-US", { style: "currency", currency: c, minimumFractionDigits: d, maximumFractionDigits: d }).format(n); }

export function CartView({ locale, t }: { locale: string; t: Dict }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [coupon, setCoupon] = useState("");
  const router = useRouter();
  const load = useCallback(async () => setCart(await api<Cart>("/api/v1/cart")), []);
  useEffect(() => { load().catch(() => setCart({ items: [], totals: null })); }, [load]);
  const update = async (id: string, quantity: number) => { try { await api(`/api/v1/cart/${id}`, { method: quantity ? "PATCH" : "DELETE", body: quantity ? { quantity } : undefined }); await load(); router.refresh(); } catch (e) { toast((e as Error).message, "err"); } };
  const applyCoupon = async () => { try { await api("/api/v1/cart/coupon", { body: { code: coupon || null } }); await load(); } catch (e) { toast((e as Error).message, "err"); } };
  if (!cart) return <p>{t.loading}</p>;
  if (!cart.items.length) return <div className="card flex flex-col items-center gap-4 p-10"><p className="text-lg">{t.emptyCart}</p><Link className="btn-primary" href={`/${locale}`}>{t.continueShopping}</Link></div>;
  const c = cart.totals;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card divide-y divide-ink-100 dark:divide-ink-800 lg:col-span-2">
        {cart.items.map((i) => (
          <div key={i.id} className="flex gap-4 p-4">
            {i.image && <img src={i.image} alt="" className="h-20 w-20 rounded-xl object-cover" />}
            <div className="flex-1 space-y-1">
              <div className="font-medium">{i.title} {i.isDemo && <span className="badge bg-amber-100 text-amber-800">{t.demo}</span>}</div>
              {i.options && <div className="text-xs text-ink-500">{Object.entries(i.options).map(([k, v]) => `${k}: ${v}`).join(" · ")}</div>}
              <div className="flex items-center gap-2">
                <button className="btn-ghost btn-sm" onClick={() => update(i.id, i.quantity - 1)}>−</button><span className="w-6 text-center">{i.quantity}</span><button className="btn-ghost btn-sm" onClick={() => update(i.id, i.quantity + 1)}>+</button>
                <button className="ms-3 text-xs text-red-600" onClick={() => update(i.id, 0)}>{t.remove}</button>
              </div>
            </div>
            {c && <div className="font-semibold">{fmt(i.unitPrice * i.quantity, c.currency, locale)}</div>}
          </div>
        ))}
      </div>
      <div className="card h-fit space-y-3 p-5">
        {cart.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{cart.error}</p>}
        <div className="flex gap-2"><input className="input" placeholder={t.coupon} value={coupon} onChange={(e) => setCoupon(e.target.value)} /><button className="btn-ghost" onClick={applyCoupon}>{t.apply}</button></div>
        {c && (
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>{t.subtotal}</dt><dd>{fmt(c.subtotal, c.currency, locale)}</dd></div>
            <div className="flex justify-between"><dt>{t.shipping}</dt><dd>{c.shipping ? fmt(c.shipping, c.currency, locale) : t.freeShipping}</dd></div>
            {c.discount > 0 && <div className="flex justify-between text-emerald-600"><dt>{t.discount} {c.coupon && `(${c.coupon})`}</dt><dd>−{fmt(c.discount, c.currency, locale)}</dd></div>}
            <div className="flex justify-between text-ink-500"><dt>{t.tax}{c.taxInclusive ? " (incl.)" : ""}</dt><dd>{fmt(c.tax, c.currency, locale)}</dd></div>
            <div className="flex justify-between border-t border-ink-100 pt-2 text-lg font-bold dark:border-ink-800"><dt>{t.total}</dt><dd>{fmt(c.total, c.currency, locale)}</dd></div>
          </dl>
        )}
        <button disabled={!c} className="btn-primary w-full py-3" onClick={() => router.push(`/${locale}/checkout`)}>{t.checkout}</button>
      </div>
    </div>
  );
}
