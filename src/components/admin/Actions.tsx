"use client";
import { WRAPPERS, type WrapperId } from "./wrappers";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/client/api";
import { toast } from "@/components/client/toast";

export function ActionButton({ url, method = "POST", body, label, confirm, className = "btn-ghost btn-sm", done, onResult }: { url: string; method?: string; body?: unknown; label: React.ReactNode; confirm?: string; className?: string; done?: string; onResult?: (r: unknown) => void }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  return (
    <button disabled={busy} className={className} onClick={async () => {
      if (confirm && !window.confirm(confirm)) return;
      setBusy(true);
      try { const r = await api(url, { method, body: body ?? {} }); onResult?.(r); toast(done || summarize(r) || "تم ✓"); router.refresh(); }
      catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
    }}>{busy ? "…" : label}</button>
  );
}
function summarize(r: unknown) {
  if (!r || typeof r !== "object") return "";
  const o = r as Record<string, unknown>;
  if (typeof o.message === "string") return `${o.ok === false ? "✗" : "✓"} ${o.message}`;
  if (o.queued === true) return "تمت الإضافة إلى قائمة المهام الخلفية ✓";
  return "";
}

export type Field = { name: string; label: string; type?: "text" | "number" | "textarea" | "select" | "checkbox" | "password" | "date" | "list" | "json"; options?: (string | [string, string])[]; help?: string; required?: boolean; placeholder?: string; dir?: "ltr" | "rtl"; full?: boolean };

/** Generic form: renders fields, converts types, submits JSON. */
export function JsonForm({ fields, initial = {}, url, method = "POST", submitLabel = "حفظ", wrapId, wrapCtx = {}, onDone, resetOnDone }: { fields: Field[]; initial?: Record<string, unknown>; url: string; method?: string; submitLabel?: string; wrapId?: WrapperId; wrapCtx?: Record<string, unknown>; onDone?: (r: unknown) => void; resetOnDone?: boolean }) {
  const router = useRouter();
  const toStr = (f: Field, v: unknown) => (f.type === "list" ? (Array.isArray(v) ? v.join(", ") : "") : f.type === "json" ? (v == null ? "" : JSON.stringify(v, null, 2)) : v == null ? "" : String(v));
  const [vals, setVals] = useState<Record<string, unknown>>(() => Object.fromEntries(fields.map((f) => [f.name, f.type === "checkbox" ? !!initial[f.name] : toStr(f, initial[f.name])])));
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const out: Record<string, unknown> = {};
      for (const f of fields) {
        const v = vals[f.name];
        if (f.type === "checkbox") out[f.name] = !!v;
        else if (f.type === "number") out[f.name] = v === "" ? null : Number(v);
        else if (f.type === "list") out[f.name] = String(v).split(",").map((s) => s.trim()).filter(Boolean);
        else if (f.type === "json") out[f.name] = v ? JSON.parse(String(v)) : null;
        else out[f.name] = v === "" ? (f.required ? "" : null) : v;
      }
      const r = await api(url, { method, body: wrapId ? WRAPPERS[wrapId](out, wrapCtx) : out });
      const res = (r ?? {}) as { translated?: Record<string, unknown>; translateError?: string };
      const tr = res.translated && typeof res.translated === "object" ? Object.keys(res.translated).filter((k) => fields.some((f) => f.name === k)) : [];
      if (tr.length) setVals((v) => ({ ...v, ...Object.fromEntries(tr.map((k) => [k, String(res.translated![k] ?? "")])) }));
      if (res.translateError) toast(res.translateError, "err"); else toast(tr.length ? `تم الحفظ ✓ وتُرجم ${tr.length} حقل تلقائياً` : "تم الحفظ ✓");
      onDone?.(r); router.refresh();
      if (resetOnDone) setVals(Object.fromEntries(fields.map((f) => [f.name, f.type === "checkbox" ? false : ""])));
    } catch (er) { toast((er as Error).message, "err"); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.name} className={f.full || f.type === "textarea" || f.type === "json" ? "sm:col-span-2" : ""}>
          {f.type === "checkbox" ? (
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!vals[f.name]} onChange={(e) => setVals({ ...vals, [f.name]: e.target.checked })} />{f.label}</label>
          ) : (
            <>
              <label className="label">{f.label}{f.required && " *"}</label>
              {f.type === "textarea" || f.type === "json" ? <textarea dir={f.dir || (f.type === "json" ? "ltr" : undefined)} className="input min-h-28 font-mono text-xs" value={String(vals[f.name])} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} placeholder={f.placeholder} />
                : f.type === "select" ? <select className="input" value={String(vals[f.name])} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} required={f.required}>{(f.options || []).map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l || "—"}</option>; })}</select>
                : <input dir={f.dir} type={f.type === "password" ? "password" : f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} step="any" className="input" value={String(vals[f.name])} required={f.required} placeholder={f.placeholder} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} autoComplete="off" />}
            </>
          )}
          {f.help && <p className="mt-1 text-[11px] text-ink-400">{f.help}</p>}
        </div>
      ))}
      <div className="sm:col-span-2"><button disabled={busy} className="btn-primary">{busy ? "…" : submitLabel}</button></div>
    </form>
  );
}
