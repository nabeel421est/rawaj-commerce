import { redirect } from "next/navigation";
import { storeCtx } from "@/lib/store";
import { db } from "@/lib/db";
import { listProducts } from "@/lib/listing";
import { ProductGrid } from "@/components/store/ProductCard";
import { Empty } from "@/components/ui";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const ctx = await storeCtx(locale);
  if (!ctx.user) redirect(`/${locale}/login?next=/${locale}/wishlist`);
  const ids = (await db.wishlistItem.findMany({ where: { userId: ctx.user.id }, select: { productId: true } })).map((w) => w.productId);
  const res = ids.length ? await listProducts({ ids, pageSize: 100 }, ctx.currency, locale) : { items: [] };
  return <div className="container-x py-8"><h1 className="mb-6 text-2xl font-bold">{ctx.t.wishlist}</h1>{res.items.length ? <ProductGrid items={res.items} locale={locale} t={ctx.t} /> : <Empty title={ctx.t.noResults} />}</div>;
}
