"use client";
import { useState } from "react";
import { api } from "./api";
import { toast } from "./toast";

export function MfaSetup({ enabled, locale }: { enabled: boolean; locale: string }) {
  const ar = locale === "ar";
  const [data, setData] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState(""); const [on, setOn] = useState(enabled);
  if (on) return (
    <div className="flex items-center justify-between gap-3"><span className="text-emerald-600">✓ {ar ? "المصادقة الثنائية مفعّلة" : "2FA enabled"}</span>
      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/v1/auth/mfa/setup", { method: "DELETE", body: { code } }); setOn(false); } catch (x) { toast((x as Error).message, "err"); } }}>
        <input className="input w-28" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn-ghost btn-sm">{ar ? "إيقاف" : "Disable"}</button></form></div>
  );
  return data ? (
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/v1/auth/mfa/setup", { body: { code } }); setOn(true); toast("✓"); } catch (x) { toast((x as Error).message, "err"); } }}>
      <img src={data.qr} alt="QR" className="h-44 w-44 rounded-xl bg-white p-2" />
      <p className="text-xs text-ink-500" dir="ltr">{data.secret}</p>
      <div className="flex gap-2"><input className="input w-36" inputMode="numeric" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn-primary">{ar ? "تفعيل" : "Enable"}</button></div>
    </form>
  ) : <button className="btn-ghost" onClick={async () => setData(await api("/api/v1/auth/mfa/setup"))}>{ar ? "تفعيل المصادقة الثنائية (Google Authenticator)" : "Enable 2FA (Authenticator app)"}</button>;
}

export function ChangePassword({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [current, setCurrent] = useState(""); const [next, setNext] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-2" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      try { await api("/api/v1/auth/password", { body: { current, next } }); setCurrent(""); setNext(""); toast(ar ? "تم تغيير كلمة المرور" : "Password changed"); }
      catch (x) { toast((x as Error).message, "err"); } finally { setBusy(false); }
    }}>
      <input className="input" type="password" autoComplete="current-password" required placeholder={ar ? "كلمة المرور الحالية" : "Current password"} value={current} onChange={(e) => setCurrent(e.target.value)} />
      <input className="input" type="password" autoComplete="new-password" required minLength={10} placeholder={ar ? "كلمة المرور الجديدة (10 أحرف وأرقام على الأقل)" : "New password (10+ chars, letters and digits)"} value={next} onChange={(e) => setNext(e.target.value)} />
      <button className="btn-ghost" disabled={busy}>{ar ? "تغيير كلمة المرور" : "Change password"}</button>
    </form>
  );
}

export function LogoutButton({ label, to }: { label: string; to: string }) {
  return <button className="btn-ghost" onClick={async () => { await api("/api/v1/auth/logout", { body: {} }); location.href = to; }}>{label}</button>;
}

export function ReturnRequest({ orderId, locale }: { orderId: string; locale: string }) {
  const ar = locale === "ar";
  const [reason, setReason] = useState(""); const [details, setDetails] = useState(""); const [done, setDone] = useState(false);
  if (done) return <p className="text-emerald-600">✓ {ar ? "تم استلام طلب الاسترجاع" : "Return request received"}</p>;
  return (
    <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/v1/returns", { body: { orderId, reason, details } }); setDone(true); } catch (x) { toast((x as Error).message, "err"); } }}>
      <select className="input" required value={reason} onChange={(e) => setReason(e.target.value)}>
        <option value="">{ar ? "سبب الاسترجاع" : "Reason"}</option>
        {(ar ? ["المنتج تالف", "منتج خاطئ", "لا يطابق الوصف", "لم يصل الطلب", "أخرى"] : ["Damaged", "Wrong item", "Not as described", "Not received", "Other"]).map((r) => <option key={r}>{r}</option>)}
      </select>
      <textarea className="input" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000} />
      <button className="btn-dark">{ar ? "إرسال طلب الاسترجاع" : "Submit return request"}</button>
    </form>
  );
}
