import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
export function PageHeader({ title, desc, actions }: { title: string; desc?: ReactNode; actions?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="admin-title text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>{desc && <p className="mt-1 text-sm text-ink-500">{desc}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>;
}
export function Panel({ title, children, actions, className = "" }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return <section className={`card p-5 ${className}`}>{(title || actions) && <div className="mb-4 flex items-center justify-between gap-2">{title && <h2 className="admin-panel-title">{title}</h2>}{actions}</div>}{children}</section>;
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
