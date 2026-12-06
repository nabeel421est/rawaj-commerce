import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { can, type Permission } from "@/lib/rbac";
import { db } from "@/lib/db";
import { Logo } from "@/components/ui";
import { ThemeToggle } from "@/components/client/ThemeToggle";
import { LogoutButton } from "@/components/client/AccountTools";
import { getSetting } from "@/lib/settings";
import { NavLinks } from "@/components/admin/NavLinks";
import type { IconName } from "@/components/admin/icons";
import { Bell, KeyRound, ExternalLink } from "lucide-react";

const NAV: [string, IconName, string, Permission][] = [
  ["/admin", "dashboard", "لوحة المعلومات", "dashboard.view"],
  ["/admin/products", "products", "المنتجات", "products.manage"],
  ["/admin/import", "import", "استيراد المنتجات", "import.run"],
  ["/admin/suppliers", "suppliers", "الموردون والتكاملات", "suppliers.manage"],
  ["/admin/sync", "sync", "المزامنة والسجلات", "suppliers.manage"],
  ["/admin/orders", "orders", "الطلبات والمرتجعات", "orders.manage"],
  ["/admin/affiliate", "affiliate", "العمولات والنقرات", "affiliate.manage"],
  ["/admin/ai", "ai", "وكيل الذكاء الاصطناعي", "ai.run"],
  ["/admin/marketing", "marketing", "التسويق والحملات", "marketing.manage"],
  ["/admin/reviews", "reviews", "المراجعات", "products.manage"],
  ["/admin/reports", "reports", "التقارير والتصدير", "reports.export"],
  ["/admin/settings", "settings", "الإعدادات", "settings.manage"],
  ["/admin/legal", "legal", "السياسات القانونية", "settings.manage"],
  ["/admin/users", "users", "المستخدمون والصلاحيات", "users.manage"],
  ["/admin/audit", "audit", "سجل العمليات", "audit.view"],
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await adminGuard();
  const [unread, demo, name] = await Promise.all([db.notification.count({ where: { isRead: false } }), getSetting("store.demoMode"), getSetting("store.name")]);
  const items = NAV.filter((n) => can(u.role, n[3])).map(([href, icon, label]) => [href, icon, label] as [string, IconName, string]);
  return (
    <div className="admin-bg flex min-h-screen overflow-x-clip">
      <aside className="admin-side sticky top-0 hidden h-screen w-[17rem] shrink-0 flex-col lg:flex">
        <div className="relative px-5 pb-4 pt-6"><Link href="/admin" className="text-white"><Logo name={name.ar} /></Link><div className="mt-1 ps-11 text-[11px] font-medium tracking-wide text-white/45">لوحة الإدارة</div></div>
        <div className="mx-5 mb-3 h-px bg-gradient-to-l from-transparent via-white/15 to-transparent" />
        <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 pb-4 text-sm">
          <NavLinks items={items} />
        </nav>
        <div className="relative m-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-xs text-white/70 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 text-sm font-bold text-white shadow-lg shadow-orange-900/30">{u.email.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0"><div className="truncate font-semibold text-white/90" dir="ltr">{u.email}</div><div className="text-[11px] text-amber-200/80">{u.role}</div></div>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="admin-header sticky top-0 z-20 flex h-16 items-center gap-3 px-4 sm:px-6">
          <details className="relative lg:hidden"><summary className="btn-ghost btn-sm cursor-pointer list-none">☰</summary>
            <nav className="admin-side absolute start-0 top-12 z-30 max-h-[75vh] w-72 space-y-1 overflow-y-auto rounded-2xl p-2 text-sm shadow-2xl"><NavLinks items={items} compact /></nav></details>
          {demo && <span className="badge hidden sm:inline-flex bg-gradient-to-l from-amber-100 to-orange-100 text-amber-800 ring-1 ring-amber-200">الوضع التجريبي مفعّل</span>}
          {!u.totpEnabled && <Link href="/ar/account" className="badge bg-gradient-to-l from-rose-100 to-red-100 text-red-700 ring-1 ring-red-200" title="فعّل المصادقة الثنائية لحسابك">⚠️ <span className="hidden sm:inline">فعّل المصادقة الثنائية لحسابك</span><span className="sm:hidden">2FA</span></Link>}
          <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
            <Link href="/admin#notifications" className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-pink-500 text-white shadow-md shadow-pink-500/30 transition hover:brightness-110"><Bell className="h-[18px] w-[18px]" />{unread > 0 && <span className="absolute -top-0.5 end-0 rounded-full bg-white px-1.5 text-red-600 ring-2 ring-pink-500 text-[10px] font-bold shadow">{unread}</span>}</Link>
            <ThemeToggle label="الوضع الليلي" />
            <Link href="/ar/account" className="btn-ghost btn-sm" title="كلمة المرور والتحقق الثنائي"><KeyRound className="h-4 w-4 text-violet-500" /><span className="hidden sm:inline"> حسابي</span></Link>
            <Link href="/ar" target="_blank" className="btn-ghost btn-sm" title="عرض المتجر"><ExternalLink className="h-4 w-4 text-sky-500" /><span className="hidden sm:inline"> عرض المتجر</span></Link>
            <LogoutButton label="خروج" to="/admin/login" />
          </div>
        </header>
        <main className="admin-main p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
