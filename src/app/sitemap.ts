import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL || "http://localhost:3000";
  const [products, cats] = await Promise.all([db.product.findMany({ where: { status: "PUBLISHED", isDemo: false }, select: { slug: true, updatedAt: true }, take: 45000 }), db.category.findMany({ select: { slug: true } })]);
  const both = (p: string, lastModified?: Date) => ["ar", "en"].map((l) => ({ url: `${base}/${l}${p}`, lastModified, alternates: { languages: { ar: `${base}/ar${p}`, en: `${base}/en${p}` } } }));
  return [...both(""), ...both("/deals"), ...both("/best-sellers"), ...cats.flatMap((c) => both(`/c/${c.slug}`)), ...products.flatMap((p) => both(`/p/${p.slug}`, p.updatedAt))];
}
