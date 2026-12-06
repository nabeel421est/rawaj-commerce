"use client";
import { useState } from "react";
import { api } from "./api";

export function Newsletter({ locale, labels }: { locale: string; labels: { title: string; email: string; subscribe: string; done: string } }) {
  const [email, setEmail] = useState(""); const [done, setDone] = useState(false); const [err, setErr] = useState("");
  return (
    <div>
      <div className="mb-2 font-semibold">{labels.title}</div>
      {done ? <p className="text-sm text-emerald-400">✓ {labels.done}</p> : (
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/v1/newsletter", { body: { email, locale } }); setDone(true); } catch (x) { setErr((x as Error).message); } }}>
          <input type="email" required className="input bg-ink-800 text-white dark:bg-ink-800" placeholder={labels.email} value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn-primary">{labels.subscribe}</button>
        </form>
      )}
      {err && <p className="mt-1 text-xs text-red-400">{err}</p>}
    </div>
  );
}
