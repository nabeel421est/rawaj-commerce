import Link from "next/link";
import type { ReactNode } from "react";
import { Flame, Trophy, TrendingUp, Sparkles, Scale, ShieldCheck, Truck, Headphones, ArrowLeft, ArrowRight, Store } from "lucide-react";
import { storeCtx } from "@/lib/store";
import { listProducts } from "@/lib/listing";
import { db } from "@/lib/db";
import { ProductGrid } from "@/components/store/ProductCard";

export const dynamic = "force-dynamic";

const CAT_GRADS = [
  "from-fuchsia-500 to-purple-600", "from-amber-400 to-orange-600", "from-emerald-400 to-teal-600",
  "from-sky-400 to-blue-600", "from-rose-400 to-pink-600", "from-indigo-400 to-violet-600",
  "from-lime-400 to-green-600", "from-cyan-400 to-sky-600", "from-yellow-400 to-amber-600",
];

function SectionHead({ icon, grad, title, sub, action }: { icon: ReactNode; grad: string; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${grad} text-white shadow-lg`}>{icon}</span>
        <div>
          <h2 className="text-xl font-extrabold sm:text-2xl">{title}</h2>
          {sub && <p className="text-sm text-ink-500">{sub}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ar = locale === "ar";
  const ctx = await storeCtx(locale);
  const { t, currency, country } = ctx;
  const [cats, deals, best, trending, fresh, sources] = await Promise.all([
    db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, take: 12 }),
    listProducts({ preset: "deals", pageSize: 10 }, currency, locale, country),
    listProducts({ preset: "best", pageSize: 10 }, currency, locale, country),
    listProducts({ preset: "trending", pageSize: 10 }, currency, locale, country),
    listProducts({ preset: "new", pageSize: 10 }, currency, locale, country),
    // Only suppliers that are really connected (never claim a source that isn't linked).
    db.supplier.findMany({ where: { isActive: true, status: "CONNECTED", ...(ctx.demoMode ? {} : { isDemo: false }) }, select: { name: true }, orderBy: { name: "asc" }, take: 8 }),
  ]);
  const L = (p: string) => `/${locale}${p}`;
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const more = (h: string) => (
    <Link className="group inline-flex shrink-0 items-center gap-1 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-sm font-semibold text-ink-700 shadow-sm transition hover:border-transparent hover:bg-gradient-to-r hover:from-fuchsia-500 hover:to-orange-500 hover:text-white dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200" href={L(h)}>
      {t.viewAll}<Arrow size={14} className="transition group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
    </Link>
  );
  const empty = !best.total && !fresh.total;
  const heroImgs = [...best.items, ...fresh.items].filter((p) => p.image).slice(0, 6);
  const perks = [
    { icon: <Scale size={20} />, grad: "from-fuchsia-500 to-purple-600", title: ar ? "مقارنة الأسعار" : "Price comparison", sub: ar ? "بين عدة متاجر للمنتج نفسه" : "Across stores for the same item" },
    { icon: <ShieldCheck size={20} />, grad: "from-emerald-400 to-teal-600", title: ar ? "دفع آمن" : "Secure payment", sub: ar ? "عبر بوابات دفع معتمدة" : "Through certified gateways" },
    { icon: <Truck size={20} />, grad: "from-sky-400 to-blue-600", title: ar ? "شحن للخليج" : "Gulf shipping", sub: ar ? "مدة التوصيل واضحة لكل منتج" : "Delivery time shown per item" },
    { icon: <Headphones size={20} />, grad: "from-amber-400 to-orange-600", title: ar ? "دعم بالعربية" : "Arabic support", sub: ar ? "نساعدك قبل الشراء وبعده" : "Before and after you buy" },
  ];

  return (
    <div className="store-home space-y-14 pb-12">
      <section className="store-hero relative overflow-hidden text-white">
        <div className="hero-orb hero-orb-1" /><div className="hero-orb hero-orb-2" /><div className="hero-orb hero-orb-3" />
        <div className="container-x relative grid items-center gap-10 pb-24 pt-14 md:grid-cols-2 md:pb-32 md:pt-20">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur">
              <Sparkles size={14} className="text-amber-300" />{ar ? "تسوّق أذكى بأسعار أوضح" : "Smarter shopping, clearer prices"}
            </span>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">
              <span className="bg-gradient-to-l from-amber-200 via-white to-pink-200 bg-clip-text text-transparent">{t.heroTitle}</span>
            </h1>
            <p className="max-w-lg text-lg text-white/75">{t.heroSub}</p>
            <div className="flex flex-wrap gap-3">
              <Link href={L("/deals")} className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-pink-500 px-6 py-3 text-base font-bold text-white shadow-[0_10px_30px_-8px_rgba(249,115,22,.7)] transition hover:brightness-110">{t.shopNow}<Arrow size={18} /></Link>
              <Link href={L("/compare")} className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 py-3 text-base font-semibold backdrop-blur transition hover:bg-white/20"><Scale size={18} />{t.compare}</Link>
            </div>
            {sources.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="inline-flex items-center gap-1 text-white/60"><Store size={14} />{ar ? "مصادر متصلة:" : "Connected sources:"}</span>
                {sources.map((s) => <span key={s.name} className="rounded-full bg-white/10 px-2.5 py-1 font-semibold ring-1 ring-white/15">{s.name}</span>)}
              </div>
            )}
          </div>
          {heroImgs.length >= 3 && (
            <div className="hidden grid-cols-3 gap-3 md:grid">
              {heroImgs.map((p, i) => (
                <Link key={p.id} href={L(`/p/${p.slug}`)} className={`block overflow-hidden rounded-3xl bg-white/10 p-1 ring-1 ring-white/20 backdrop-blur transition hover:-translate-y-1 ${i % 2 ? "translate-y-6" : ""}`}>
                  <img src={p.image!} alt={p.title} className="aspect-square w-full rounded-[1.3rem] object-cover" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="container-x relative z-10 -mt-14 md:-mt-20">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {perks.map((p) => (
            <div key={p.title} className="flex items-center gap-3 rounded-2xl border border-white/60 bg-white/90 p-4 shadow-xl backdrop-blur dark:border-ink-800 dark:bg-ink-900/90">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${p.grad} text-white shadow-md`}>{p.icon}</span>
              <div className="min-w-0"><div className="text-sm font-bold">{p.title}</div><div className="truncate text-xs text-ink-500">{p.sub}</div></div>
            </div>
          ))}
        </div>
      </section>

      {ctx.demoMode && <div className="container-x"><div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">⚠️ {ar ? "الوضع التجريبي مفعّل: قد تظهر منتجات تجريبية موسومة بـ «تجريبي». يمكن إيقافه من لوحة الإدارة." : "Demo mode is on: demo products labelled “Demo” may appear. Turn it off in the admin."}</div></div>}

      {cats.length > 0 && (
        <section className="container-x">
          <SectionHead icon={<Sparkles size={20} />} grad="from-indigo-500 to-fuchsia-500" title={t.categories} sub={ar ? "اختر القسم وابدأ التسوّق" : "Pick a category and start shopping"} />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {cats.map((c, i) => (
              <Link key={c.id} href={L(`/c/${c.slug}`)} className="cat-tile group flex flex-col items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4 text-center text-sm font-semibold shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-ink-800 dark:bg-ink-900">
                <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${CAT_GRADS[i % CAT_GRADS.length]} text-3xl shadow-lg transition group-hover:scale-110 group-hover:rotate-3`}>{c.icon || "🛍️"}</span>
                {ar ? c.nameAr : c.nameEn}
              </Link>
            ))}
          </div>
        </section>
      )}

      {empty && <div className="container-x"><div className="card p-10 text-center text-ink-500">{ar ? "لم يتم نشر منتجات بعد. ابدأ من لوحة الإدارة ← الموردون ← استيراد المنتجات." : "No products published yet. Start from Admin → Suppliers → Import."}</div></div>}

      {deals.total > 0 && (
        <section className="container-x">
          <div className="deals-band rounded-[2rem] p-4 sm:p-6">
            <SectionHead icon={<Flame size={20} />} grad="from-rose-500 to-orange-500" title={t.deals} sub={ar ? "أفضل التخفيضات المتاحة الآن" : "The best discounts right now"} action={more("/deals")} />
            <ProductGrid items={deals.items} locale={locale} t={t} />
          </div>
        </section>
      )}
      {best.total > 0 && <section className="container-x"><SectionHead icon={<Trophy size={20} />} grad="from-amber-400 to-yellow-600" title={t.bestSellers} action={more("/best-sellers")} /><ProductGrid items={best.items} locale={locale} t={t} /></section>}
      {trending.total > 0 && <section className="container-x"><SectionHead icon={<TrendingUp size={20} />} grad="from-fuchsia-500 to-purple-600" title={t.trending} action={more("/trending")} /><ProductGrid items={trending.items} locale={locale} t={t} /></section>}
      {fresh.total > 0 && <section className="container-x"><SectionHead icon={<Sparkles size={20} />} grad="from-emerald-400 to-teal-600" title={t.newest} action={more("/search?sort=new")} /><ProductGrid items={fresh.items} locale={locale} t={t} /></section>}
    </div>
  );
}
