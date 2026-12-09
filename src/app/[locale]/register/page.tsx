import { storeCtx } from "@/lib/store";
import { AuthForm } from "@/components/client/AuthForm";
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params; const sp = await searchParams; const ctx = await storeCtx(locale);
  return <div className="container-x max-w-md py-12"><AuthForm mode="register" locale={locale} t={ctx.t} next={sp.next} /></div>;
}
