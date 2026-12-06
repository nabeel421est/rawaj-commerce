import { storeCtx } from "@/lib/store";
import { Listing } from "@/components/store/Listing";
export const dynamic = "force-dynamic";
export const metadata = { title: "Compare" };
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale);
  return (
    <>
      <div className="container-x pt-8"><div className="card bg-gradient-to-l from-brand-50 to-white p-5 dark:from-brand-900/20 dark:to-ink-900"><h1 className="text-xl font-bold">⚖️ {ctx.t.compareTitle}</h1><p className="text-sm text-ink-500">{ctx.t.compareHint}</p></div></div>
      <Listing ctx={ctx} title={ctx.t.compare} params={{ preset: "compare", q: sp.q }} basePath={`/${locale}/compare`} sp={sp} />
    </>
  );
}
