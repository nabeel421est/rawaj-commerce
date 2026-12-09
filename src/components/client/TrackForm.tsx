"use client";
import { useState } from "react";
import { api } from "./api";
import type { Dict } from "@/i18n/dictionaries";

type R = { number: string; status: string; createdAt: string; total: number; currency: string; events: { status: string; message: string | null; createdAt: string }[]; shipments: { carrier: string | null; trackingNumber: string | null; trackingUrl: string | null; status: string }[] };

export function TrackForm({ locale, t, defaultNumber, defaultEmail }: { locale: string; t: Dict; defaultNumber: string; defaultEmail: string }) {
  const [number, setNumber] = useState(defaultNumber); const [email, setEmail] = useState(defaultEmail);
  const [r, setR] = useState<R | null>(null); const [err, setErr] = useState("");
  return (
    <div className="space-y-6">
      <form className="card grid gap-3 p-5 sm:grid-cols-3" onSubmit={async (e) => { e.preventDefault(); setErr(""); try { setR(await api<R>("/api/v1/track", { body: { number, email } })); } catch (x) { setErr((x as Error).message); setR(null); } }}>
        <input className="input" dir="ltr" placeholder="RW-XXXXXX-XXXXXX" required value={number} onChange={(e) => setNumber(e.target.value)} />
        <input className="input" type="email" placeholder={t.email} required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn-primary">{t.trackOrder}</button>
      </form>
      {err && <p className="text-red-600">{err}</p>}
      {r && (
        <div className="card space-y-4 p-5">
          <div className="flex justify-between"><b dir="ltr">{r.number}</b><span className="badge bg-brand-100 text-brand-800">{r.status}</span></div>
          {r.shipments.map((s, i) => <div key={i} className="rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-800">🚚 {s.carrier || "—"} · <span dir="ltr">{s.trackingNumber || "—"}</span> {s.trackingUrl && <a className="text-brand-600 underline" target="_blank" rel="noopener" href={s.trackingUrl}>{t.trackOrder}</a>}</div>)}
          <ol className="space-y-3 border-s-2 border-brand-200 ps-4">{r.events.map((e, i) => <li key={i}><div className="font-semibold">{e.status}</div>{e.message && <div className="text-sm text-ink-500">{e.message}</div>}<div className="text-xs text-ink-400">{new Date(e.createdAt).toLocaleString(locale === "ar" ? "ar-BH-u-nu-latn" : locale)}</div></li>)}</ol>
        </div>
      )}
    </div>
  );
}
