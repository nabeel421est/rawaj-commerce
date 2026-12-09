"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "./api";
import type { Dict } from "@/i18n/dictionaries";

export function AuthForm({ mode, locale, t, next, admin }: { mode: "login" | "register"; locale: string; t: Dict; next?: string; admin?: boolean }) {
  const [step, setStep] = useState<"form" | "mfa">("form");
  const [f, setF] = useState({ name: "", email: "", password: "", code: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : admin ? "/admin" : `/${locale}/account`;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      if (step === "mfa") { await api("/api/v1/auth/mfa/verify", { body: { code: f.code } }); location.href = dest; return; }
      const r = await api<{ needsMfa: boolean }>(`/api/v1/auth/${mode}`, { body: { name: f.name, email: f.email, password: f.password, locale } });
      if (r.needsMfa) setStep("mfa"); else location.href = dest;
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <h1 className="text-2xl font-bold">{step === "mfa" ? t.twoFactor : mode === "login" ? t.login : t.register}</h1>
      {step === "mfa" ? (
        <div><label className="label">{t.code}</label><input autoFocus inputMode="numeric" autoComplete="one-time-code" className="input text-center text-2xl tracking-[0.5em]" maxLength={6} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></div>
      ) : (
        <>
          {mode === "register" && <div><label className="label">{t.name}</label><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>}
          <div><label className="label">{t.email}</label><input className="input" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div><label className="label">{t.password}</label><input className="input" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 10 : 1} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        </>
      )}
      {err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
      <button disabled={busy} className="btn-primary w-full py-3">{step === "mfa" ? t.verify : mode === "login" ? t.login : t.register}</button>
      {!admin && step === "form" && <p className="text-center text-sm">{mode === "login" ? <Link className="text-brand-600" href={`/${locale}/register`}>{t.register}</Link> : <Link className="text-brand-600" href={`/${locale}/login`}>{t.login}</Link>}</p>}
    </form>
  );
}
