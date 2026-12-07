"use client";
import { useRef, useState } from "react";

/** Product image gallery: tap a thumbnail (or swipe / use the arrows) to show it in the main frame. */
export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const list = images.slice(0, 12);
  const [i, setI] = useState(0);
  const touch = useRef<number | null>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  if (!list.length) return <div className="card aspect-square" />;
  const go = (n: number) => {
    const next = (n + list.length) % list.length;
    setI(next);
    // Scroll only the thumbnail strip (scrollIntoView would also scroll the page sideways on mobile).
    const box = thumbs.current, el = box?.children[next] as HTMLElement | undefined;
    if (box && el) {
      const target = el.offsetLeft - (box.clientWidth - el.clientWidth) / 2;
      const rtl = getComputedStyle(box).direction === "rtl";
      box.scrollTo({ left: rtl ? target - (box.scrollWidth - box.clientWidth) : target, behavior: "smooth" });
    }
  };
  return (
    <div className="w-full min-w-0 max-w-full space-y-3">
      <div
        className="card group relative aspect-square overflow-hidden"
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current; touch.current = null;
          if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1) * (document.dir === "rtl" ? -1 : 1));
        }}
      >
        <img key={list[i]} src={list[i]} alt={alt} className="h-full w-full animate-[fadeIn_.25s_ease] object-contain" />
        {list.length > 1 && (
          <>
            <button type="button" aria-label="previous" onClick={() => go(i - 1)} className="absolute start-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-xl font-bold text-ink-800 shadow-lg backdrop-blur transition hover:bg-white md:opacity-0 md:group-hover:opacity-100 dark:bg-ink-900/80 dark:text-white">‹</button>
            <button type="button" aria-label="next" onClick={() => go(i + 1)} className="absolute end-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-xl font-bold text-ink-800 shadow-lg backdrop-blur transition hover:bg-white md:opacity-0 md:group-hover:opacity-100 dark:bg-ink-900/80 dark:text-white">›</button>
            <span className="absolute bottom-2 start-2 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-semibold text-white" dir="ltr">{i + 1} / {list.length}</span>
          </>
        )}
      </div>
      {list.length > 1 && (
        <div ref={thumbs} className="scrollbar-none relative flex w-full max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-1">
          {list.map((src, k) => (
            <button key={src} type="button" onClick={() => go(k)} aria-label={`image ${k + 1}`} aria-current={k === i}
              className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${k === i ? "border-fuchsia-500 shadow-md shadow-fuchsia-500/30" : "border-ink-200 opacity-75 hover:opacity-100 dark:border-ink-800"}`}>
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
