import { storeCtx } from "@/lib/store";
import { Listing } from "@/components/store/Listing";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const sp = await searchParams; return { title: sp.q || "Search", robots: { index: false } }; }
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale);
  return <Listing ctx={ctx} title={sp.q ? `"${sp.q}"` : ctx.t.searchBtn} params={{ q: sp.q }} basePath={`/${locale}/search`} sp={sp} />;
}
