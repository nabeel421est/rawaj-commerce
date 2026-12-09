"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { NavLinks } from "./NavLinks";
import type { IconName } from "./icons";

/** Mobile admin menu: closes on navigation, on outside tap and on Escape. */
export function MobileMenu({ items }: { items: [string, IconName, string][] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey); document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);
  return (
    <div ref={ref} className="relative lg:hidden">
      <button type="button" aria-expanded={open} aria-label="القائمة" onClick={() => setOpen((v) => !v)} className="btn-ghost btn-sm">{open ? "✕" : "☰"}</button>
      {open && (
        <>
          <div className="fixed inset-0 top-[var(--hdr,0px)] z-20 bg-black/20 backdrop-blur-[1px]" aria-hidden />
          <nav className="admin-side absolute start-0 top-12 z-30 max-h-[75vh] w-72 space-y-1 overflow-y-auto rounded-2xl p-2 text-sm shadow-2xl" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
            <NavLinks items={items} compact />
          </nav>
        </>
      )}
    </div>
  );
}
