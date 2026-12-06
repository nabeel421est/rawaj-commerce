import Link from "next/link";
import { db } from "@/lib/db";
import { Logo } from "@/components/ui";
import { SearchBar } from "@/components/client/SearchBar";
import { ThemeToggle } from "@/components/client/ThemeToggle";
import { PrefsSwitcher } from "@/components/client/PrefsSwitcher";
import type { StoreCtx } from "@/lib/store";

export async function Header({ ctx }: { ctx: StoreCtx }) {
  const { t, locale } = ctx;
  const [cats, currencies, countries] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, take: 10 }),
    db.currency.findMany({ where: { isActive: true }, orderBy: { code: "asc" } }),
    db.country.findMany({ where: { isActive: true }, orderBy: { nameEn: "asc" } }),
  ]);
  const L = (p: string) => `/${locale}${p}`;
  return (
    <header className="sticky top-0 z-30 border-b border-ink-200/70 bg-white/90 backdrop-blur dark:border-ink-800 dark:bg-ink-950/90">
      <div className="bg-ink-900 text-ink-100">
        <div className="container-x flex h-9 items-center justify-between text-xs">
          <span className="hidden sm:block">{ctx.tagline}</span>
          <PrefsSwitcher locale={locale} currency={ctx.currency} country={ctx.country} langLabel={t.language}
            currencies={currencies.map((c) => ({ code: c.code, label: `${c.code} ${c.symbol}` }))}
            countries={countries.map((c) => ({ code: c.code, label: locale === "ar" ? c.nameAr : c.nameEn }))} />
        </div>
      </div>
      <div className="container-x flex items-center gap-3 py-3 sm:gap-6">
        <Link href={L("")} className="shrink-0"><Logo name={ctx.storeName} /></Link>
        <div className="hidden flex-1 md:block"><SearchBar locale={locale} placeholder={t.search} labels={{ search: t.searchBtn, voice: t.voiceSearch, image: t.imageSearch }} /></div>
        <nav className="ms-auto flex items-center gap-1">
          <ThemeToggle label={t.darkMode} />
          <Link href={L("/wishlist")} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-ink-100 dark:hover:bg-ink-800" aria-label={t.wishlist} title={t.wishlist}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" /></svg>
          </Link>
          <Link href={ctx.user ? L("/account") : L("/login")} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-ink-100 dark:hover:bg-ink-800" aria-label={t.account} title={t.account}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
          </Link>
          <Link href={L("/cart")} className="relative grid h-10 w-10 place-items-center rounded-xl hover:bg-ink-100 dark:hover:bg-ink-800" aria-label={t.cart} title={t.cart}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 8H6" /><circle cx="10" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></svg>
            {ctx.cartCount > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">{ctx.cartCount}</span>}
          </Link>
        </nav>
      </div>
      <div className="container-x pb-3 md:hidden"><SearchBar locale={locale} placeholder={t.search} labels={{ search: t.searchBtn, voice: t.voiceSearch, image: t.imageSearch }} /></div>
      <div className="border-t border-ink-100 dark:border-ink-800">
        <nav className="container-x scrollbar-none flex gap-1 overflow-x-auto py-2 text-sm font-medium">
          {[["/deals", `🔥 ${t.deals}`], ["/best-sellers", t.bestSellers], ["/trending", t.trending], ["/compare", t.compare]].map(([h, l]) => (
            <Link key={h} href={L(h)} className="whitespace-nowrap rounded-lg px-3 py-1.5 hover:bg-ink-100 dark:hover:bg-ink-800">{l}</Link>
          ))}
          <span className="mx-1 w-px bg-ink-200 dark:bg-ink-800" />
          {cats.map((c) => <Link key={c.id} href={L(`/c/${c.slug}`)} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800">{c.icon} {locale === "ar" ? c.nameAr : c.nameEn}</Link>)}
        </nav>
      </div>
    </header>
  );
}
