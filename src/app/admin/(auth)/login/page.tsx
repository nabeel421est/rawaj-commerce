import { AuthForm } from "@/components/client/AuthForm";
import { getDict } from "@/i18n/dictionaries";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  return <div className="grid min-h-screen place-items-center bg-ink-100 p-4 dark:bg-ink-950"><div className="w-full max-w-md"><AuthForm mode="login" locale="ar" t={getDict("ar")} next={sp.next || "/admin"} admin /></div></div>;
}
