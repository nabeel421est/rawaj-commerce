import { storeCtx } from "@/lib/store";
import { Listing } from "@/components/store/Listing";
import { getDict } from "@/i18n/dictionaries";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; return { title: getDict(locale).bestSellers }; }
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale);
  return <Listing ctx={ctx} title={ctx.t.bestSellers} params={{ preset: "best" }} basePath={`/${locale}/best-sellers`} sp={sp} />;
}
