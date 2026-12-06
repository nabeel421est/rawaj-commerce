import {
  LayoutDashboard, PackageOpen, PackagePlus, Factory, RefreshCcw, ReceiptText, Handshake, Sparkles, Megaphone, Star,
  FileChartColumn, Settings, Scale, UsersRound, ShieldCheck, Wallet, TrendingUp, ShoppingBag, Truck, Eye, Target,
  MousePointerClick, Percent, Zap, Undo2, Hourglass, BadgeCheck, Store, CreditCard, Ruler, Coins, Globe, FolderTree,
  Link2, Bot, CircleDollarSign, Gauge, type LucideIcon,
} from "lucide-react";

/** Section icons: each section has its own icon and vivid gradient. */
export const ICONS = {
  dashboard: [LayoutDashboard, "from-violet-500 via-fuchsia-500 to-pink-500"],
  products: [PackageOpen, "from-amber-400 via-orange-500 to-rose-500"],
  import: [PackagePlus, "from-sky-400 via-blue-500 to-indigo-500"],
  suppliers: [Factory, "from-emerald-400 via-teal-500 to-cyan-600"],
  sync: [RefreshCcw, "from-cyan-400 via-sky-500 to-blue-600"],
  orders: [ReceiptText, "from-pink-400 via-rose-500 to-red-500"],
  affiliate: [Handshake, "from-lime-400 via-green-500 to-emerald-600"],
  ai: [Sparkles, "from-fuchsia-400 via-purple-500 to-indigo-600"],
  marketing: [Megaphone, "from-orange-400 via-red-500 to-pink-600"],
  reviews: [Star, "from-yellow-300 via-amber-400 to-orange-500"],
  reports: [FileChartColumn, "from-indigo-400 via-blue-500 to-cyan-500"],
  settings: [Settings, "from-purple-500 via-violet-500 to-sky-500"],
  legal: [Scale, "from-teal-400 via-cyan-500 to-blue-600"],
  users: [UsersRound, "from-blue-400 via-indigo-500 to-violet-600"],
  audit: [ShieldCheck, "from-rose-400 via-red-500 to-orange-500"],
  // dashboard metrics
  sales: [Wallet, ""], commissions: [Link2, ""], profit: [TrendingUp, ""], ordersCount: [ShoppingBag, ""], published: [PackageOpen, ""], activeSuppliers: [Truck, ""],
  visitors: [Eye, ""], conversion: [Target, ""], clicks: [MousePointerClick, ""], adSpend: [Megaphone, ""], roi: [Percent, ""], roas: [Zap, ""],
  returns: [Undo2, ""], due: [Hourglass, ""], collected: [BadgeCheck, ""], aiSuggest: [Bot, ""],
  // settings sections
  store: [Store, ""], pricing: [CircleDollarSign, ""], payments: [CreditCard, ""], rules: [Ruler, ""], currencies: [Coins, ""], countries: [Globe, ""], categories: [FolderTree, ""], gauge: [Gauge, ""],
} satisfies Record<string, [LucideIcon, string]>;
export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-[18px] w-[18px]", strokeWidth = 2 }: { name: IconName; className?: string; strokeWidth?: number }) {
  const C = ICONS[name][0];
  return <C className={className} strokeWidth={strokeWidth} aria-hidden />;
}

/** Rounded gradient tile with a white icon. */
export function IconTile({ name, size = "md", className = "" }: { name: IconName; size?: "sm" | "md" | "lg"; className?: string }) {
  const grad = ICONS[name][1] || "from-violet-500 to-fuchsia-500";
  const s = { sm: "h-8 w-8 rounded-lg", md: "h-9 w-9 rounded-xl", lg: "h-12 w-12 rounded-2xl" }[size];
  const i = { sm: "h-4 w-4", md: "h-[18px] w-[18px]", lg: "h-6 w-6" }[size];
  return <span className={`icon-tile grid shrink-0 place-items-center bg-gradient-to-br text-white ${grad} ${s} ${className}`}><Icon name={name} className={i} /></span>;
}
