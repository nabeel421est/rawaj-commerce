import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { storeCtx } from "@/lib/store";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params; const p = await db.legalPage.findUnique({ where: { slug_locale: { slug, locale } } }); return { title: p?.title };
}
export default async function Page({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params; const ctx = await storeCtx(locale);
  const p = await db.legalPage.findUnique({ where: { slug_locale: { slug, locale } } }); if (!p) notFound();
  const e = ctx.legal;
  const html = p.content.replace(/\{\{storeName\}\}/g, ctx.storeName).replace(/\{\{legalName\}\}/g, e.name || ctx.storeName).replace(/\{\{cr\}\}/g, e.crNumber || "—").replace(/\{\{vat\}\}/g, e.vatNumber || "—")
    .replace(/\{\{address\}\}/g, e.address || "—").replace(/\{\{email\}\}/g, e.email || "—").replace(/\{\{phone\}\}/g, e.phone || "—").replace(/\{\{whatsapp\}\}/g, e.whatsapp || "—");
  return <div className="container-x max-w-3xl py-10"><h1 className="mb-6 text-3xl font-bold">{p.title}</h1><article className="prose-rw card p-6" dangerouslySetInnerHTML={{ __html: html }} /><p className="mt-3 text-xs text-ink-400">{p.updatedAt.toISOString().slice(0, 10)}</p></div>;
}
