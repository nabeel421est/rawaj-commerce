import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { IconTile, type IconName } from "./icons";
import type { LucideIcon } from "lucide-react";
export function PageHeader({ title, desc, actions, icon }: { title: string; desc?: ReactNode; actions?: ReactNode; icon?: IconName }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div className="flex items-center gap-3">{icon && <IconTile name={icon} size="lg" className="shadow-lg shadow-fuchsia-500/20" />}<div><h1 className="admin-title text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>{desc && <p className="mt-1 text-sm text-ink-500">{desc}</p>}</div></div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>;
}
export function Panel({ title, children, actions, className = "", icon, accent, desc, id }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string; icon?: ReactNode; accent?: number; desc?: ReactNode; id?: string }) {
  if (icon != null || accent != null) {
    return (
      <section id={id} className={`card panel-accent stat-${(accent ?? 0) % 6} scroll-mt-24 p-5 sm:p-6 ${className}`}>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {icon && <span className="stat-chip grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-xl text-white">{icon}</span>}
            <div>{title && <h2 className="text-base font-bold sm:text-lg">{title}</h2>}{desc && <p className="mt-0.5 text-xs leading-5 text-ink-500 dark:text-ink-400">{desc}</p>}</div>
          </div>
          {actions}
        </div>
        {children}
      </section>
    );
  }
  return <section id={id} className={`card panel-default p-5 sm:p-6 ${className}`}>{(title || actions) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2">{title && <h2 className="admin-panel-title">{title}</h2>}{actions}</div>}{children}</section>;
}
const TONES: Record<string, "green" | "red" | "amber" | "blue" | "gray"> = {
  CONNECTED: "green", ERROR: "red", NOT_CONFIGURED: "amber", DISABLED: "gray", PUBLISHED: "green", PENDING_REVIEW: "amber", DRAFT: "gray", HIDDEN: "gray", ARCHIVED: "gray",
  success: "green", error: "red", partial: "amber", running: "blue", PAID: "green", DELIVERED: "green", SHIPPED: "blue", SENT_TO_SUPPLIER: "blue", PROCESSING: "blue", PENDING_PAYMENT: "amber", CANCELLED: "gray", REFUNDED: "red", PARTIALLY_REFUNDED: "amber",
  PENDING: "amber", CONFIRMED: "green", pending: "amber", applied: "green", rejected: "gray", approved: "green", awaiting_approval: "amber", draft: "gray", requested: "amber", refunded: "red", manual_required: "amber", failed: "red", submitted: "blue", shipped: "blue", delivered: "green",
};
const AR: Record<string, string> = { CONNECTED: "متصل", ERROR: "خطأ", NOT_CONFIGURED: "غير مربوط", DISABLED: "معطل", PUBLISHED: "منشور", PENDING_REVIEW: "بانتظار المراجعة", DRAFT: "مسودة", HIDDEN: "مخفي", ARCHIVED: "مؤرشف",
  PAID: "مدفوع", DELIVERED: "تم التسليم", SHIPPED: "تم الشحن", SENT_TO_SUPPLIER: "أُرسل للمورد", PROCESSING: "قيد التجهيز", PENDING_PAYMENT: "بانتظار الدفع", CANCELLED: "ملغي", REFUNDED: "مسترد", PARTIALLY_REFUNDED: "مسترد جزئياً",
  PENDING: "معلقة", CONFIRMED: "مؤكدة", pending: "بانتظار القرار", applied: "مطبق", rejected: "مرفوض", approved: "معتمد", awaiting_approval: "بانتظار الموافقة", draft: "مسودة", requested: "مطلوب", refunded: "مسترد", manual_required: "يدوي", failed: "فشل", submitted: "أُرسل", success: "نجاح", error: "خطأ", partial: "جزئي", running: "قيد التشغيل" };
const GRAD: Record<string, string> = {
  green: "bg-gradient-to-l from-emerald-400 to-teal-500 text-white shadow-sm shadow-emerald-500/30",
  red: "bg-gradient-to-l from-rose-500 to-red-600 text-white shadow-sm shadow-rose-500/30",
  amber: "bg-gradient-to-l from-amber-400 to-orange-500 text-white shadow-sm shadow-orange-500/30",
  blue: "bg-gradient-to-l from-sky-400 to-indigo-500 text-white shadow-sm shadow-sky-500/30",
  gray: "bg-gradient-to-l from-slate-100 to-slate-200 text-slate-600 dark:from-white/10 dark:to-white/5 dark:text-slate-300",
};
export function StatusBadge({ s }: { s: string }) { return <span className={`badge whitespace-nowrap ${GRAD[TONES[s] || "gray"]}`}>{AR[s] || s}</span>; }
void Badge;

/** Row of colourful KPI tiles shown at the top of admin pages. */
export type Kpi = { label: string; value: ReactNode; icon: LucideIcon; grad: string; hint?: ReactNode; href?: string };
export function KpiStrip({ items }: { items: Kpi[] }) {
  return (
    <div className={`mb-6 grid grid-cols-2 gap-3 ${items.length >= 4 ? "md:grid-cols-4" : "md:grid-cols-3"} ${items.length >= 5 ? "xl:grid-cols-5" : ""}`}>
      {items.map((k, i) => {
        const inner = (
          <>
            <span className="pointer-events-none absolute -end-8 -top-8 h-24 w-24 rounded-full bg-white/20 blur-xl" />
            <div className="relative flex items-start justify-between gap-2">
              <div className="text-xs font-semibold text-white/90">{k.label}</div>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/20 backdrop-blur"><k.icon className="h-[18px] w-[18px]" /></span>
            </div>
            <div className="relative mt-1 text-2xl font-extrabold tabular-nums tracking-tight">{k.value}</div>
            {k.hint && <div className="relative mt-0.5 text-[11px] text-white/80">{k.hint}</div>}
          </>
        );
        const cls = `relative block overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-lg transition duration-300 hover:-translate-y-0.5 hover:shadow-xl ${k.grad}`;
        return k.href ? <a key={i} href={k.href} className={cls}>{inner}</a> : <div key={i} className={cls}>{inner}</div>;
      })}
    </div>
  );
}
export const G = {
  violet: "from-violet-500 via-fuchsia-500 to-pink-500 shadow-fuchsia-500/25",
  orange: "from-amber-400 via-orange-500 to-rose-500 shadow-orange-500/25",
  green: "from-emerald-400 via-teal-500 to-cyan-500 shadow-teal-500/25",
  blue: "from-sky-400 via-blue-500 to-indigo-500 shadow-blue-500/25",
  pink: "from-pink-400 via-rose-500 to-red-500 shadow-rose-500/25",
  indigo: "from-indigo-500 via-purple-500 to-fuchsia-500 shadow-purple-500/25",
  lime: "from-lime-400 via-green-500 to-emerald-600 shadow-green-500/25",
  gold: "from-yellow-300 via-amber-400 to-orange-500 shadow-amber-500/25",
  cyan: "from-cyan-400 via-sky-500 to-blue-600 shadow-sky-500/25",
  slate: "from-slate-500 via-slate-600 to-indigo-700 shadow-slate-500/25",
};
export function usd(n: number | null | undefined) { return n == null ? "—" : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`; }
export function dt(d: Date | string | null | undefined) { return d ? new Date(d).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }) : "—"; }
