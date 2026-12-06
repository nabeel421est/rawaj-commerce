"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconTile, type IconName } from "./icons";

export function NavLinks({ items, compact }: { items: [string, IconName, string][]; compact?: boolean }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <>
      {items.map(([href, icon, label]) => (
        <Link key={href} href={href} data-active={active(href) || undefined} className={compact ? "admin-nav-compact" : "admin-nav"}>
          <IconTile name={icon} size="sm" className="admin-nav-icon" />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </>
  );
}
