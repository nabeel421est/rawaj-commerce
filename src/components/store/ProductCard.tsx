import Link from "next/link";
import { Badge, Stars } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import type { ProductCard as Card } from "@/lib/catalog";
import type { Dict } from "@/i18n/dictionaries";

export function ProductCard({ p, locale, t }: { p: Card; locale: string; t: Dict }) {
  const off = p.listPrice && p.price ? Math.round((1 - p.price / p.listPrice) * 100) : 0;
  return (
    <Link href={`/${locale}/p/${p.slug}`} className="card pcard group flex flex-col overflow-hidden rounded-2xl transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-square overflow-hidden bg-ink-100 dark:bg-ink-800">
        {p.image && <img src={p.image} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
        <div className="absolute start-2 top-2 flex flex-col gap-1">
          {off >= 5 && <span className="rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-md">-{off}%</span>}
          {p.isDemo && <Badge tone="amber">{t.demo}</Badge>}
          {p.offersCount > 1 && <span className="rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-md">{p.offersCount} {t.offers}</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 text-sm font-medium leading-snug">{p.title}</h3>
        {p.rating != null && <div className="flex items-center gap-1 text-xs text-ink-500"><Stars value={p.rating} size={12} /> ({p.ratingCount})</div>}
        <div className="mt-auto flex items-baseline gap-2 pt-1">
          {p.price != null ? <span className="text-base font-extrabold text-fuchsia-700 dark:text-fuchsia-300">{p.offersCount > 1 && <span className="text-xs font-normal text-ink-500">{t.from} </span>}{formatMoney(p.price, p.currency, locale)}</span> : <span className="text-sm text-ink-500">{t.outOfStock}</span>}
          {p.listPrice && <span className="text-xs text-ink-400 line-through">{formatMoney(p.listPrice, p.currency, locale)}</span>}
        </div>
        {p.type === "AFFILIATE" && <span className="text-[11px] text-ink-400">↗ {t.goToStore}</span>}
      </div>
    </Link>
  );
}

export function ProductGrid({ items, locale, t }: { items: Card[]; locale: string; t: Dict }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">{items.map((p) => <ProductCard key={p.id} p={p} locale={locale} t={t} />)}</div>;
}
