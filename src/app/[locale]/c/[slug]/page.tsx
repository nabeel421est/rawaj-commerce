import { notFound } from "next/navigation";
import { storeCtx } from "@/lib/store";
import { Listing } from "@/components/store/Listing";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params; const c = await db.category.findUnique({ where: { slug } });
  return { title: c ? (locale === "ar" ? c.nameAr : c.nameEn) : "" };
}
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale, slug } = await params; const sp = await searchParams; const ctx = await storeCtx(locale);
  const c = await db.category.findUnique({ where: { slug } }); if (!c) notFound();
  return <Listing ctx={ctx} title={`${c.icon || ""} ${locale === "ar" ? c.nameAr : c.nameEn}`} params={{ category: slug }} basePath={`/${locale}/c/${slug}`} sp={sp} />;
}
