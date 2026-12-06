import Link from "next/link";
import { adminGuard } from "@/lib/admin";
import { can, type Permission } from "@/lib/rbac";
import { db } from "@/lib/db";
import { Logo } from "@/components/ui";
import { ThemeToggle } from "@/components/client/ThemeToggle";
import { LogoutButton } from "@/components/client/AccountTools";
import { getSetting } from "@/lib/settings";

const NAV: [string, string, string, Permission][] = [
  ["/admin", "📊", "لوحة المعلومات", "dashboard.view"],
  ["/admin/products", "📦", "المنتجات", "products.manage"],
  ["/admin/import", "⬇️", "استيراد المنتجات", "import.run"],
  ["/admin/suppliers", "🏭", "الموردون والتكاملات", "suppliers.manage"],
  ["/admin/sync", "🔄", "المزامنة والسجلات", "suppliers.manage"],
  ["/admin/orders", "🧾", "الطلبات والمرتجعات", "orders.manage"],
  ["/admin/affiliate", "🔗", "العمولات والنقرات", "affiliate.manage"],
  ["/admin/ai", "🤖", "وكيل الذكاء الاصطناعي", "ai.run"],
  ["/admin/marketing", "📣", "التسويق والحملات", "marketing.manage"],
  ["/admin/reviews", "⭐", "المراجعات", "products.manage"],
  ["/admin/reports", "📑", "التقارير والتصدير", "reports.export"],
  ["/admin/settings", "⚙️", "الإعدادات", "settings.manage"],
  ["/admin/legal", "⚖️", "السياسات القانونية", "settings.manage"],
  ["/admin/users", "👥", "المستخدمون والصلاحيات", "users.manage"],
  ["/admin/audit", "🛡️", "سجل العمليات", "audit.view"],
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await adminGuard();
  const [unread, demo, name] = await Promise.all([db.notification.count({ where: { isRead: false } }), getSetting("store.demoMode"), getSetting("store.name")]);
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-900 lg:flex">
        <div className="p-5"><Link href="/admin"><Logo name={name.ar} /></Link></div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4 text-sm">
          {NAV.filter((n) => can(u.role, n[3])).map(([href, icon, label]) => <Link key={href} href={href} className="flex items-center gap-3 rounded-xl px-3 py-2 font-medium text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-ink-800"><span>{icon}</span>{label}</Link>)}
        </nav>
        <div className="border-t border-ink-100 p-4 text-xs text-ink-500 dark:border-ink-800">{u.email}<br />{u.role}</div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-ink-200 bg-white/90 px-4 backdrop-blur dark:border-ink-800 dark:bg-ink-900/90">
          <details className="lg:hidden"><summary className="btn-ghost btn-sm cursor-pointer list-none">☰</summary>
            <nav className="absolute start-2 top-14 z-30 w-64 space-y-0.5 rounded-xl border border-ink-200 bg-white p-2 text-sm shadow-soft dark:border-ink-700 dark:bg-ink-900">{NAV.filter((n) => can(u.role, n[3])).map(([href, icon, label]) => <Link key={href} href={href} className="block rounded-lg px-3 py-2 hover:bg-ink-100 dark:hover:bg-ink-800">{icon} {label}</Link>)}</nav></details>
          {demo && <span className="badge bg-amber-100 text-amber-800">الوضع التجريبي مفعّل</span>}
          {!u.totpEnabled && <Link href="/ar/account" className="badge bg-red-100 text-red-700">⚠️ فعّل المصادقة الثنائية لحسابك</Link>}
          <div className="ms-auto flex items-center gap-2">
            <Link href="/admin#notifications" className="relative grid h-10 w-10 place-items-center rounded-xl hover:bg-ink-100 dark:hover:bg-ink-800">🔔{unread > 0 && <span className="absolute -top-0.5 end-0 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{unread}</span>}</Link>
            <ThemeToggle label="الوضع الليلي" />
            <Link href="/ar/account" className="btn-ghost btn-sm" title="كلمة المرور والتحقق الثنائي">🔑 حسابي</Link>
            <Link href="/ar" target="_blank" className="btn-ghost btn-sm">عرض المتجر ↗</Link>
            <LogoutButton label="خروج" to="/admin/login" />
          </div>
        </header>
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
