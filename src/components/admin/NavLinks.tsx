"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ items, compact }: { items: [string, string, string][]; compact?: boolean }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <>
      {items.map(([href, icon, label]) => (
        <Link key={href} href={href} data-active={active(href) || undefined} className={compact ? "admin-nav-compact" : "admin-nav"}>
          <span className="admin-nav-icon">{icon}</span>
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </>
  );
}
