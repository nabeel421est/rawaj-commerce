import { storeCtx } from "@/lib/store";
import { Listing } from "@/components/store/Listing";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; return { title: locale === "ar" ? "جميع المنتجات" : "All products" }; }
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale);
  return <Listing ctx={ctx} title={locale === "ar" ? "جميع المنتجات" : "All products"} params={{}} basePath={`/${locale}/products`} sp={sp} />;
}
