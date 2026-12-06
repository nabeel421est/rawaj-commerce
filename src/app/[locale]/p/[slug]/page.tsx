import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { storeCtx } from "@/lib/store";
import { pricingContext, priceOffer, publicOffer, visibilityFilter, productInclude } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { Badge, Stars } from "@/components/ui";
import { AddToCart, WishlistButton, PriceAlertForm, ReviewForm } from "@/components/client/ProductActions";
import { listProducts } from "@/lib/listing";
import { ProductGrid } from "@/components/store/ProductCard";
import { normalizeSupplierDescription } from "@/lib/supplier-description";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const vis = await visibilityFilter();
  return db.product.findFirst({ where: { slug, ...vis, status: "PUBLISHED" }, include: { ...productInclude, variants: { where: { isActive: true } }, reviews: { where: { isApproved: true }, orderBy: { createdAt: "desc" }, take: 20 } } });
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await load(slug);
  if (!p) return {};
  const ar = locale === "ar";
  return {
    title: (ar ? p.seoTitleAr || p.titleAr : p.seoTitleEn) || p.titleEn,
    description: (ar ? p.seoDescAr : p.seoDescEn) || undefined, keywords: p.keywords,
    alternates: { canonical: `/${locale}/p/${slug}`, languages: { ar: `/ar/p/${slug}`, en: `/en/p/${slug}` } },
    openGraph: { images: p.images.slice(0, 1) }, robots: p.isDemo ? { index: false } : undefined,
  };
}

function PriceChart({ points }: { points: { price: number; at: Date }[] }) {
  if (points.length < 2) return null;
  const w = 320, h = 80, ps = points.map((p) => p.price), min = Math.min(...ps), max = Math.max(...ps), range = max - min || 1;
  const d = points.map((p, i) => `${i ? "L" : "M"}${(i / (points.length - 1)) * w},${h - ((p.price - min) / range) * (h - 10) - 5}`).join(" ");
  return <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full text-brand-500" preserveAspectRatio="none"><path d={d} fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
}

export default async function ProductPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const ctx = await storeCtx(locale);
  const { t, currency } = ctx;
  const p = await load(slug);
  if (!p) notFound();
  db.product.update({ where: { id: p.id }, data: { viewCount: { increment: 1 } } }).catch(() => null);

  const pc = await pricingContext();
  const offers = p.offers.filter((o) => o.linkStatus !== "broken").map((o) => ({ raw: o, x: priceOffer(o, p.categoryId, currency, pc) })).sort((a, b) => Number(b.x.inStock) - Number(a.x.inStock) || a.x.total - b.x.total);
  const best = offers[0];
  const dropship = offers.find((o) => o.x.type === "DROPSHIP" && o.x.inStock);
  const title = (locale === "ar" ? p.titleAr : null) || p.titleEn;
  const desc = normalizeSupplierDescription((locale === "ar" ? p.descriptionAr : p.descriptionEn) || p.descriptionEn || p.descriptionAr || "");
  const wished = ctx.user ? !!(await db.wishlistItem.findUnique({ where: { userId_productId: { userId: ctx.user.id, productId: p.id } } })) : false;
  const history = best ? await db.priceHistory.findMany({ where: { offerId: best.raw.id }, orderBy: { createdAt: "asc" }, take: 60 }) : [];
  const related = p.category ? await listProducts({ category: p.category.slug, pageSize: 5 }, currency, locale, ctx.country) : null;
  const specs = (p.specs as Record<string, string> | null) ?? {};
  const days = (a: number | null, b: number | null) => (a && b ? `${a}–${b} ${t.days}` : b ? `≤ ${b} ${t.days}` : a ? `${a}+ ${t.days}` : "—");

  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: title, image: p.images.slice(0, 5), brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined, sku: p.id,
    aggregateRating: p.ratingAvg && p.ratingCount ? { "@type": "AggregateRating", ratingValue: Number(p.ratingAvg), reviewCount: p.ratingCount } : undefined,
    offers: offers.length ? { "@type": "AggregateOffer", priceCurrency: currency, lowPrice: Math.min(...offers.map((o) => o.x.price)), highPrice: Math.max(...offers.map((o) => o.x.price)), offerCount: offers.length, availability: best?.x.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } : undefined,
  };

  return (
    <div className="container-x py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav className="mb-4 text-xs text-ink-500"><Link href={`/${locale}`}>{ctx.storeName}</Link>{p.category && <> / <Link href={`/${locale}/c/${p.category.slug}`}>{locale === "ar" ? p.category.nameAr : p.category.nameEn}</Link></>}</nav>
      {p.isDemo && <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">⚠️ {t.demoNotice}</div>}
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="card aspect-square overflow-hidden">{p.images[0] && <img src={p.images[0]} alt={title} className="h-full w-full object-contain" />}</div>
          <div className="scrollbar-none flex gap-2 overflow-x-auto">{p.images.slice(1, 10).map((src) => <img key={src} src={src} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl border border-ink-200 object-cover dark:border-ink-800" />)}</div>
          {p.videos.length > 0 && <video src={p.videos[0]} controls className="w-full rounded-2xl" preload="none" />}
        </div>
        <div className="space-y-5">
          <div>
            {p.brand && <div className="text-sm font-semibold text-brand-600">{p.brand}</div>}
            <h1 className="text-2xl font-bold leading-snug sm:text-3xl">{title}</h1>
            {p.ratingAvg && <div className="mt-2 flex items-center gap-2 text-sm text-ink-500"><Stars value={Number(p.ratingAvg)} /> {Number(p.ratingAvg).toFixed(1)} ({p.ratingCount})</div>}
          </div>
          {best ? (
            <div className="card space-y-4 p-5">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold">{formatMoney(best.x.price, currency, locale)}</span>
                {best.x.listPrice && <span className="text-ink-400 line-through">{formatMoney(best.x.listPrice, currency, locale)}</span>}
                {best.x.listPrice && <Badge tone="red">-{Math.round((1 - best.x.price / best.x.listPrice) * 100)}%</Badge>}
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm text-ink-600 dark:text-ink-300">
                <div>🚚 {t.shipping}: {best.x.shipping === 0 ? t.freeShipping : best.x.shipping != null ? formatMoney(best.x.shipping, currency, locale) : "—"}</div>
                <div>⏱ {t.delivery}: {days(best.x.deliveryDaysMin, best.x.deliveryDaysMax)}</div>
                <div className={best.x.inStock ? "text-emerald-600" : "text-red-600"}>● {best.x.inStock ? t.inStock : t.outOfStock}</div>
                <div>🏪 {best.x.sellerName || best.x.supplierName}</div>
              </div>
              {dropship ? (
                <>
                  <p className="text-xs text-ink-500">{t.soldByUs}</p>
                  <AddToCart offerId={dropship.x.id} disabled={!dropship.x.inStock} labels={{ add: t.addToCart, added: t.added, options: t.options, out: t.outOfStock, quantity: t.quantity }}
                    variants={p.variants.filter((v) => v.offerId === dropship.raw.id).map((v) => ({ id: v.id, options: v.options as Record<string, string>, stock: v.stock, image: v.image }))} />
                </>
              ) : (
                <>
                  <a href={`/go/${best.x.id}?p=${p.id}`} rel="nofollow sponsored noopener" target="_blank" className="btn-primary w-full py-3 text-base">{t.buyAt} {best.x.supplierName} ↗</a>
                  <p className="text-xs text-ink-500">{t.soldExternal}</p>
                </>
              )}
              <div className="flex gap-2"><WishlistButton productId={p.id} initial={wished} label={t.wishlist} /></div>
            </div>
          ) : <div className="card p-5 text-ink-500">{t.outOfStock}</div>}
          <div className="card space-y-2 p-4"><div className="text-sm font-semibold">🔔 {t.priceAlert}</div><PriceAlertForm productId={p.id} currency={currency} defaultEmail={ctx.user?.email} labels={{ title: t.priceAlert, email: t.email, submit: t.submit, done: t.priceAlertSet }} /></div>
          {history.length > 1 && <div className="card p-4"><div className="mb-1 text-sm font-semibold">{t.priceHistory} ({history[0].currency})</div><PriceChart points={history.map((h) => ({ price: Number(h.price), at: h.createdAt }))} /></div>}
        </div>
      </div>

      {offers.length > 0 && (
        <section id="compare" className="mt-10">
          <h2 className="mb-3 text-xl font-bold">{t.compareTitle} ({offers.length})</h2>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>{t.merchant}</th><th>{t.source}</th><th>{t.from}</th><th>{t.shipping}</th><th>{t.totalWithShipping}</th><th>{t.delivery}</th><th /></tr></thead>
              <tbody>
                {offers.map(({ x }, i) => { const o = publicOffer(x); return (
                  <tr key={o.id} className={i === 0 ? "bg-brand-50/60 dark:bg-brand-900/10" : ""}>
                    <td className="font-medium">{o.sellerName || o.supplierName} {i === 0 && <Badge tone="green">{t.bestOffer}</Badge>} {o.isDemo && <Badge tone="amber">{t.demo}</Badge>}</td>
                    <td>{o.supplierName} <span className="text-xs text-ink-400">({o.type === "DROPSHIP" ? t.soldByUs : t.goToStore})</span></td>
                    <td>{formatMoney(o.price, currency, locale)}</td>
                    <td>{o.shipping === 0 ? t.freeShipping : o.shipping != null ? formatMoney(o.shipping, currency, locale) : "—"}</td>
                    <td className="font-bold">{formatMoney(o.total, currency, locale)}</td>
                    <td>{days(o.deliveryDaysMin, o.deliveryDaysMax)}</td>
                    <td>{o.type === "AFFILIATE" ? <a className="btn-dark btn-sm" rel="nofollow sponsored noopener" target="_blank" href={`/go/${o.id}?p=${p.id}`}>{t.goToStore} ↗</a> : <span className="text-xs text-emerald-600">✓ {t.addToCart}</span>}</td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-ink-500">{t.soldExternal}</p>
        </section>
      )}

      <section className="mt-10 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2"><h2 className="mb-3 text-xl font-bold">{t.description}</h2><div className="prose-rw card p-5 text-sm" dangerouslySetInnerHTML={{ __html: sanitize(desc) }} /></div>
        {Object.keys(specs).length > 0 && <div><h2 className="mb-3 text-xl font-bold">{t.specs}</h2><div className="card divide-y divide-ink-100 text-sm dark:divide-ink-800">{Object.entries(specs).map(([k, v]) => <div key={k} className="flex justify-between gap-4 p-3"><span className="text-ink-500">{k}</span><span className="text-end font-medium">{String(v)}</span></div>)}</div></div>}
      </section>

      <section className="mt-10 grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-xl font-bold">{t.reviews}</h2>
          {p.reviews.length ? p.reviews.map((r) => (
            <div key={r.id} className="card p-4"><div className="flex items-center justify-between"><span className="font-semibold">{r.authorName} {r.isVerified && <Badge tone="green">✓</Badge>}</span><Stars value={r.rating} /></div>{r.body && <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">{r.body}</p>}</div>
          )) : <p className="text-sm text-ink-500">{t.noReviews}</p>}
        </div>
        <ReviewForm productId={p.id} labels={{ title: t.writeReview, submit: t.submit, done: locale === "ar" ? "شكراً! ستظهر مراجعتك بعد المراجعة." : "Thanks! Your review will appear after moderation.", name: t.name }} />
      </section>

      {related && related.items.filter((r) => r.id !== p.id).length > 0 && <section className="mt-12"><h2 className="mb-4 text-xl font-bold">{t.categories}</h2><ProductGrid items={related.items.filter((r) => r.id !== p.id)} locale={locale} t={t} /></section>}
    </div>
  );
}

/** Minimal allow-list sanitizer for supplier/AI HTML. */
function sanitize(html: string) {
  return html.replace(/<(script|style|iframe|object|embed|form)[\s\S]*?<\/\1>/gi, "").replace(/<(script|iframe|object|embed|link|meta)[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, "$1=\"#\"");
}
