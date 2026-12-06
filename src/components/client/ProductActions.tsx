"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { toast } from "./toast";

type Variant = { id: string; options: Record<string, string>; stock: number | null; image: string | null };

export function AddToCart({ offerId, variants, labels, disabled }: { offerId: string; variants: Variant[]; labels: { add: string; added: string; options: string; out: string; quantity: string }; disabled?: boolean }) {
  const router = useRouter();
  const keys = useMemo(() => [...new Set(variants.flatMap((v) => Object.keys(v.options)))], [variants]);
  const [sel, setSel] = useState<Record<string, string>>(() => (variants[0] ? { ...variants[0].options } : {}));
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const variant = variants.find((v) => keys.every((k) => v.options[k] === sel[k]));
  const out = disabled || (variants.length > 0 && (!variant || (variant.stock != null && variant.stock <= 0)));
  const add = async () => {
    setBusy(true);
    try { await api("/api/v1/cart", { body: { offerId, variantId: variant?.id ?? null, quantity: qty } }); toast(labels.added); router.refresh(); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-3">
      {keys.map((k) => (
        <div key={k}>
          <div className="label">{k}</div>
          <div className="flex flex-wrap gap-2">
            {[...new Set(variants.map((v) => v.options[k]).filter(Boolean))].map((val) => (
              <button key={val} type="button" onClick={() => setSel({ ...sel, [k]: val })}
                className={`rounded-xl border px-3 py-1.5 text-sm ${sel[k] === val ? "border-brand-500 bg-brand-50 font-semibold text-brand-800 dark:bg-brand-900/30 dark:text-brand-200" : "border-ink-200 dark:border-ink-700"}`}>{val}</button>
            ))}
          </div>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="qty">{labels.quantity}</label>
        <input id="qty" type="number" min={1} max={20} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(20, +e.target.value || 1)))} className="input w-20 text-center" />
        <button onClick={add} disabled={busy || out} className="btn-primary flex-1 py-3 text-base">{out ? labels.out : labels.add}</button>
      </div>
    </div>
  );
}

export function WishlistButton({ productId, initial, label }: { productId: string; initial: boolean; label: string }) {
  const [on, setOn] = useState(initial);
  const router = useRouter();
  return (
    <button aria-pressed={on} title={label} aria-label={label} className="btn-ghost h-11 w-11 p-0"
      onClick={async () => { try { const r = await api<{ wished: boolean }>("/api/v1/wishlist", { body: { productId } }); setOn(r.wished); } catch (e) { if ((e as Error).message.includes("تسجيل")) router.push(location.pathname.split("/").slice(0, 2).join("/") + "/login"); else toast((e as Error).message, "err"); } }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? "#e11d48" : "none"} stroke={on ? "#e11d48" : "currentColor"} strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>
    </button>
  );
}

export function PriceAlertForm({ productId, currency, labels, defaultEmail }: { productId: string; currency: string; labels: { title: string; email: string; submit: string; done: string }; defaultEmail?: string }) {
  const [email, setEmail] = useState(defaultEmail || "");
  const [target, setTarget] = useState("");
  const [done, setDone] = useState(false);
  if (done) return <p className="text-sm text-emerald-600">✓ {labels.done}</p>;
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/v1/alerts", { body: { productId, email, currency, targetPrice: target ? +target : null } }); setDone(true); } catch (er) { toast((er as Error).message, "err"); } }}>
      <input required type="email" className="input min-w-0 flex-1" placeholder={labels.email} value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="number" step="0.001" className="input w-28" placeholder={currency} value={target} onChange={(e) => setTarget(e.target.value)} />
      <button className="btn-ghost">🔔 {labels.submit}</button>
    </form>
  );
}

export function ReviewForm({ productId, labels }: { productId: string; labels: { title: string; submit: string; done: string; name: string } }) {
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [done, setDone] = useState(false);
  if (done) return <p className="text-sm text-emerald-600">✓ {labels.done}</p>;
  return (
    <form className="card space-y-3 p-4" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/v1/reviews", { body: { productId, rating, body, authorName: name } }); setDone(true); } catch (er) { toast((er as Error).message, "err"); } }}>
      <div className="font-semibold">{labels.title}</div>
      <div className="flex gap-1 text-2xl text-amber-500">{[1, 2, 3, 4, 5].map((i) => <button type="button" key={i} onClick={() => setRating(i)} aria-label={`${i}`}>{i <= rating ? "★" : "☆"}</button>)}</div>
      <input className="input" required placeholder={labels.name} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      <textarea className="input min-h-24" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} />
      <button className="btn-dark">{labels.submit}</button>
    </form>
  );
}
