"use client";
import { useState, useRef, useEffect } from "react";

export function SupportChat({ locale, labels, whatsapp }: { locale: string; labels: { title: string; hello: string; send: string; placeholder: string }; whatsapp?: string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([{ role: "assistant", content: labels.hello }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [msgs]);
  const send = async () => {
    if (!text.trim() || busy) return;
    const next = [...msgs, { role: "user" as const, content: text.trim() }];
    setMsgs(next); setText(""); setBusy(true);
    try {
      const r = await fetch("/api/v1/support/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale, messages: next.slice(1) }) });
      const j = await r.json();
      setMsgs([...next, { role: "assistant", content: j.ok ? j.data.reply : j.error }]);
    } finally { setBusy(false); }
  };
  return (
    <>
      <button onClick={() => setOpen(!open)} className="fixed bottom-5 end-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-brand-500 text-white shadow-soft hover:bg-brand-600" aria-label={labels.title}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
      </button>
      {open && (
        <div className="fixed bottom-24 end-5 z-40 flex h-[28rem] w-[calc(100vw-2.5rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-soft dark:border-ink-700 dark:bg-ink-900">
          <div className="flex items-center justify-between bg-ink-900 px-4 py-3 text-white"><span className="font-semibold">{labels.title}</span>
            {whatsapp && <a className="text-xs underline" target="_blank" rel="noopener" href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}>WhatsApp</a>}</div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {msgs.map((m, i) => <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 ${m.role === "user" ? "ms-auto bg-brand-500 text-white" : "bg-ink-100 dark:bg-ink-800"}`}>{m.content}</div>)}
            {busy && <div className="w-12 animate-pulse rounded-2xl bg-ink-100 px-3 py-2 dark:bg-ink-800">…</div>}
            <div ref={end} />
          </div>
          <form className="flex gap-2 border-t border-ink-100 p-2 dark:border-ink-800" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={labels.placeholder} maxLength={1000} />
            <button className="btn-primary" disabled={busy}>{labels.send}</button>
          </form>
        </div>
      )}
    </>
  );
}
