"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type SR = { new (): { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; start: () => void } };

export function SearchBar({ locale, placeholder, labels, defaultValue = "" }: { locale: string; placeholder: string; labels: { search: string; voice: string; image: string }; defaultValue?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const go = (term: string) => term.trim() && router.push(`/${locale}/search?q=${encodeURIComponent(term.trim())}`);

  const voice = () => {
    const W = window as unknown as { SpeechRecognition?: SR; webkitSpeechRecognition?: SR };
    const Rec = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Rec) { alertMsg("Voice search is not supported in this browser"); return; }
    const r = new Rec();
    r.lang = locale === "ar" ? "ar-SA" : "en-US"; r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0][0].transcript; setQ(t); go(t); };
    r.onend = () => setListening(false);
    setListening(true); r.start();
  };

  const onImage = async (f: File) => {
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("image", f);
      const res = await fetch("/api/v1/search/image", { method: "POST", body: fd });
      const j = await res.json();
      if (!j.ok) throw new Error(j.error);
      const term = locale === "ar" ? j.data.queryAr || j.data.query : j.data.query;
      setQ(term); go(term);
    } catch (e) { alertMsg((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="relative flex w-full items-center">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={labels.search}
        className="input h-11 rounded-2xl pe-28 ps-4 shadow-sm" />
      <div className="absolute end-1.5 flex items-center gap-0.5">
        <button type="button" onClick={voice} title={labels.voice} aria-label={labels.voice} className={`grid h-8 w-8 place-items-center rounded-lg hover:bg-ink-100 dark:hover:bg-ink-800 ${listening ? "animate-pulse text-red-500" : ""}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v5" /></svg>
        </button>
        <button type="button" onClick={() => file.current?.click()} title={labels.image} aria-label={labels.image} className={`grid h-8 w-8 place-items-center rounded-lg hover:bg-ink-100 dark:hover:bg-ink-800 ${busy ? "animate-pulse" : ""}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7h3l2-3h8l2 3h3v13H3z" /><circle cx="12" cy="13" r="4" /></svg>
        </button>
        <button type="submit" className="grid h-8 w-9 place-items-center rounded-lg bg-brand-500 text-white hover:bg-brand-600" aria-label={labels.search}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        </button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && onImage(e.target.files[0])} />
    </form>
  );
}
function alertMsg(m: string) { console.warn(m); const el = document.createElement("div"); el.textContent = m; el.className = "fixed bottom-4 start-4 z-50 rounded-xl bg-ink-900 px-4 py-3 text-sm text-white shadow-lg"; document.body.appendChild(el); setTimeout(() => el.remove(), 4000); }
