import type { ReactNode } from "react";

export function cn(...c: (string | false | null | undefined)[]) { return c.filter(Boolean).join(" "); }

export function Badge({ tone = "gray", children }: { tone?: "gray" | "green" | "red" | "amber" | "blue" | "brand"; children: ReactNode }) {
  const t = { gray: "bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200", green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300", red: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300", blue: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300", brand: "bg-brand-100 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200" }[tone];
  return <span className={cn("badge", t)}>{children}</span>;
}

export function Stars({ value, size = 14 }: { value: number | null; size?: number }) {
  if (value == null) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" fill={value >= i - 0.25 ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.5}><path d="M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9L4.7 18l1.1-6L1.4 7.8l6-.8z" /></svg>
      ))}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="card flex flex-col items-center gap-3 p-10 text-center text-ink-500"><div className="text-4xl">🛍️</div><p className="font-semibold">{title}</p>{children}</div>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "up" | "down" }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium text-ink-500">{label}</div>
      <div className="mt-1.5 text-2xl font-bold tabular-nums">{value}</div>
      {hint && <div className={cn("mt-1 text-xs", tone === "up" ? "text-emerald-600" : tone === "down" ? "text-red-600" : "text-ink-400")}>{hint}</div>}
    </div>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="mb-4 flex items-end justify-between gap-4"><h2 className="text-xl font-bold sm:text-2xl">{title}</h2>{action}</div>;
}

export function Logo({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-soft">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 17l5-5 4 4 7-8" /><path d="M14 8h6v6" /></svg>
      </span>
      {name}
    </span>
  );
}
