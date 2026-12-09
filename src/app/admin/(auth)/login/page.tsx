import { AuthForm } from "@/components/client/AuthForm";
import { getDict } from "@/i18n/dictionaries";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="admin-side relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="pointer-events-none absolute -top-32 end-[-10%] h-96 w-96 rounded-full bg-amber-400/25 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[-20%] start-[-10%] h-[28rem] w-[28rem] rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div className="admin-bg relative w-full max-w-md rounded-3xl p-1 shadow-2xl shadow-black/40">
        <div className="rounded-[1.35rem] p-2 text-ink-900 dark:text-ink-100"><AuthForm mode="login" locale="ar" t={getDict("ar")} next={sp.next || "/admin"} admin /></div>
      </div>
    </div>
  );
}
