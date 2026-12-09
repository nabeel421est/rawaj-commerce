import { storeCtx } from "@/lib/store";
import { CartView } from "@/components/client/CartView";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const ctx = await storeCtx(locale);
  return <div className="container-x py-8"><h1 className="mb-6 text-2xl font-bold">{ctx.t.cart}</h1><CartView locale={locale} t={ctx.t} /></div>;
}
