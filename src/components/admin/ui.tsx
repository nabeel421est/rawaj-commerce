import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { IconTile, type IconName } from "./icons";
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
  return <section id={id} className={`card p-5 ${className}`}>{(title || actions) && <div className="mb-4 flex items-center justify-between gap-2">{title && <h2 className="admin-panel-title">{title}</h2>}{actions}</div>}{children}</section>;
}
const TONES: Record<string, "green" | "red" | "amber" | "blue" | "gray"> = {
  CONNECTED: "green", ERROR: "red", NOT_CONFIGURED: "amber", DISABLED: "gray", PUBLISHED: "green", PENDING_REVIEW: "amber", DRAFT: "gray", HIDDEN: "gray", ARCHIVED: "gray",
  success: "green", error: "red", partial: "amber", running: "blue", PAID: "green", DELIVERED: "green", SHIPPED: "blue", SENT_TO_SUPPLIER: "blue", PROCESSING: "blue", PENDING_PAYMENT: "amber", CANCELLED: "gray", REFUNDED: "red", PARTIALLY_REFUNDED: "amber",
  PENDING: "amber", CONFIRMED: "green", pending: "amber", applied: "green", rejected: "gray", approved: "green", awaiting_approval: "amber", draft: "gray", requested: "amber", refunded: "red", manual_required: "amber", failed: "red", submitted: "blue", shipped: "blue", delivered: "green",
};
const AR: Record<string, string> = { CONNECTED: "متصل", ERROR: "خطأ", NOT_CONFIGURED: "غير مربوط", DISABLED: "معطل", PUBLISHED: "منشور", PENDING_REVIEW: "بانتظار المراجعة", DRAFT: "مسودة", HIDDEN: "مخفي", ARCHIVED: "مؤرشف",
  PAID: "مدفوع", DELIVERED: "تم التسليم", SHIPPED: "تم الشحن", SENT_TO_SUPPLIER: "أُرسل للمورد", PROCESSING: "قيد التجهيز", PENDING_PAYMENT: "بانتظار الدفع", CANCELLED: "ملغي", REFUNDED: "مسترد", PARTIALLY_REFUNDED: "مسترد جزئياً",
  PENDING: "معلقة", CONFIRMED: "مؤكدة", pending: "بانتظار القرار", applied: "مطبق", rejected: "مرفوض", approved: "معتمد", awaiting_approval: "بانتظار الموافقة", draft: "مسودة", requested: "مطلوب", refunded: "مسترد", manual_required: "يدوي", failed: "فشل", submitted: "أُرسل", success: "نجاح", error: "خطأ", partial: "جزئي", running: "قيد التشغيل" };
export function StatusBadge({ s }: { s: string }) { return <Badge tone={TONES[s] || "gray"}>{AR[s] || s}</Badge>; }
export function usd(n: number | null | undefined) { return n == null ? "—" : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`; }
export function dt(d: Date | string | null | undefined) { return d ? new Date(d).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }) : "—"; }
