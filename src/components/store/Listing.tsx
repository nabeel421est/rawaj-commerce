import Link from "next/link";
import { listProducts, type ListingParams } from "@/lib/listing";
import { ProductGrid } from "./ProductCard";
import { Empty } from "@/components/ui";
import { db } from "@/lib/db";
import { normalizeTerm } from "@/lib/text";
import type { StoreCtx } from "@/lib/store";

export async function Listing({ ctx, title, params, basePath, sp }: { ctx: StoreCtx; title: string; params: ListingParams; basePath: string; sp: Record<string, string | undefined> }) {
  const { t, locale } = ctx;
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const sort = sp.sort;
  const res = await listProducts({ ...params, page, sort, min: sp.min ? +sp.min : undefined, max: sp.max ? +sp.max : undefined }, ctx.currency, locale, ctx.country);
  const pages = Math.ceil(res.total / res.pageSize);
  if (params.q && page === 1 && !sp.sort && !sp.min && !sp.max) {
    const term = normalizeTerm(params.q);
    if (term.length >= 2) Promise.resolve().then(() => db.searchQuery.create({ data: { term, locale, results: res.total } })).catch(() => null);
  }
  const qs = (o: Record<string, string | number | undefined>) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries({ ...sp, ...o })) if (v !== undefined && v !== "") u.set(k, String(v)); return `${basePath}?${u}`; };
  const sorts: [string, string][] = [["", t.relevance], ["price_asc", t.priceLow], ["price_desc", t.priceHigh], ["new", t.newest], ["rating", t.rating], ["sales", t.bestSellers]];
  return (
    <div className="container-x py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold">{title}</h1><p className="text-sm text-ink-500">{res.total} {locale === "ar" ? "منتج" : "products"}</p></div>
        <form className="flex flex-wrap items-center gap-2" action={basePath}>
          {sp.q && <input type="hidden" name="q" value={sp.q} />}
          <input name="min" defaultValue={sp.min} placeholder={`${t.from} (${ctx.currency})`} className="input w-28" inputMode="decimal" />
          <input name="max" defaultValue={sp.max} placeholder="max" className="input w-24" inputMode="decimal" />
          <select name="sort" defaultValue={sort || ""} className="input w-44">{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button className="btn-dark">{t.apply}</button>
        </form>
      </div>
      {res.items.length ? <ProductGrid items={res.items} locale={locale} t={t} /> : <Empty title={t.noResults} />}
      {pages > 1 && (
        <nav className="mt-8 flex justify-center gap-2">
          {page > 1 && <Link className="btn-ghost" href={qs({ page: page - 1 })}>‹</Link>}
          <span className="btn">{page} / {pages}</span>
          {page < pages && <Link className="btn-ghost" href={qs({ page: page + 1 })}>›</Link>}
        </nav>
      )}
    </div>
  );
}
