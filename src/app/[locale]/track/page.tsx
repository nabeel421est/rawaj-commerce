import { storeCtx } from "@/lib/store";
import { TrackForm } from "@/components/client/TrackForm";
export const dynamic = "force-dynamic";
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale);
  return <div className="container-x max-w-2xl py-10"><h1 className="mb-6 text-2xl font-bold">{ctx.t.track}</h1><TrackForm locale={locale} t={ctx.t} defaultNumber={sp.number || ""} defaultEmail={ctx.user?.email || ""} /></div>;
}
