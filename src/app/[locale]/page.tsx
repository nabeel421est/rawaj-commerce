import Link from "next/link";
import { storeCtx } from "@/lib/store";
import { listProducts } from "@/lib/listing";
import { db } from "@/lib/db";
import { ProductGrid } from "@/components/store/ProductCard";
import { SectionTitle, Badge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await storeCtx(locale);
  const { t, currency, country } = ctx;
  const [cats, deals, best, trending, fresh] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, take: 12 }),
    listProducts({ preset: "deals", pageSize: 10 }, currency, locale, country),
    listProducts({ preset: "best", pageSize: 10 }, currency, locale, country),
    listProducts({ preset: "trending", pageSize: 10 }, currency, locale, country),
    listProducts({ preset: "new", pageSize: 10 }, currency, locale, country),
  ]);
  const L = (p: string) => `/${locale}${p}`;
  const more = (h: string) => <Link className="text-sm font-semibold text-brand-600 hover:underline" href={L(h)}>{t.viewAll} ←</Link>;
  const empty = !best.total && !fresh.total;
  return (
    <div className="space-y-14 pb-10">
      <section className="relative overflow-hidden bg-gradient-to-br from-ink-950 via-ink-900 to-brand-900 text-white">
        <div className="absolute -end-24 -top-24 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="container-x relative grid items-center gap-8 py-14 md:grid-cols-2 md:py-20">
          <div className="space-y-5">
            <Badge tone="brand">🌍 Amazon · AliExpress · eBay · Walmart · Etsy · CJ</Badge>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">{t.heroTitle}</h1>
            <p className="max-w-lg text-lg text-ink-300">{t.heroSub}</p>
            <div className="flex flex-wrap gap-3"><Link href={L("/deals")} className="btn-primary px-6 py-3 text-base">{t.shopNow}</Link><Link href={L("/compare")} className="btn border border-white/20 px-6 py-3 text-base hover:bg-white/10">{t.compare}</Link></div>
          </div>
          <div className="hidden grid-cols-3 gap-3 md:grid">
            {[...best.items, ...fresh.items].filter((p) => p.image).slice(0, 6).map((p, i) => (
              <img key={p.id} src={p.image!} alt="" className={`aspect-square w-full rounded-2xl object-cover shadow-2xl ${i % 2 ? "translate-y-6" : ""}`} />
            ))}
          </div>
        </div>
      </section>

      {ctx.demoMode && <div className="container-x"><div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">⚠️ {locale === "ar" ? "الوضع التجريبي مفعّل: قد تظهر منتجات تجريبية موسومة بـ «تجريبي». يمكن إيقافه من لوحة الإدارة." : "Demo mode is on: demo products labelled “Demo” may appear. Turn it off in the admin."}</div></div>}

      {cats.length > 0 && (
        <section className="container-x">
          <SectionTitle title={t.categories} />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {cats.map((c) => <Link key={c.id} href={L(`/c/${c.slug}`)} className="card flex flex-col items-center gap-2 p-4 text-center text-sm font-medium hover:border-brand-300"><span className="text-3xl">{c.icon || "🛍️"}</span>{locale === "ar" ? c.nameAr : c.nameEn}</Link>)}
          </div>
        </section>
      )}

      {empty && <div className="container-x"><div className="card p-10 text-center text-ink-500">{locale === "ar" ? "لم يتم نشر منتجات بعد. ابدأ من لوحة الإدارة ← الموردون ← استيراد المنتجات." : "No products published yet. Start from Admin → Suppliers → Import."}</div></div>}
      {deals.total > 0 && <section className="container-x"><SectionTitle title={`🔥 ${t.deals}`} action={more("/deals")} /><ProductGrid items={deals.items} locale={locale} t={t} /></section>}
      {best.total > 0 && <section className="container-x"><SectionTitle title={t.bestSellers} action={more("/best-sellers")} /><ProductGrid items={best.items} locale={locale} t={t} /></section>}
      {trending.total > 0 && <section className="container-x"><SectionTitle title={t.trending} action={more("/trending")} /><ProductGrid items={trending.items} locale={locale} t={t} /></section>}
      {fresh.total > 0 && <section className="container-x"><SectionTitle title={t.newest} action={more("/search?sort=new")} /><ProductGrid items={fresh.items} locale={locale} t={t} /></section>}
    </div>
  );
}
