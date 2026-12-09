import Link from "next/link";
import { Logo } from "@/components/ui";
import { Newsletter } from "@/components/client/Newsletter";
import type { StoreCtx } from "@/lib/store";

export function Footer({ ctx }: { ctx: StoreCtx }) {
  const { t, locale } = ctx;
  const L = (p: string) => `/${locale}${p}`;
  const legal: [string, string][] = [["privacy", t.privacy], ["terms", t.terms], ["shipping", t.shippingPolicy], ["returns", t.returnsPolicy], ["affiliate-disclosure", t.affiliateDisclosure], ["cookies", t.cookiePolicy], ["seller-identity", t.sellerIdentity], ["contact", t.contact]];
  return (
    <footer className="mt-16 bg-ink-900 text-ink-300">
      <div className="container-x grid gap-10 py-12 md:grid-cols-4">
        <div className="space-y-3 md:col-span-2">
          <div className="text-white"><Logo name={ctx.storeName} /></div>
          <p className="max-w-md text-sm leading-6">{t.footerAbout}</p>
          <p className="text-xs text-ink-400">{t.soldExternal}. <Link className="underline" href={L("/legal/affiliate-disclosure")}>{t.affiliateDisclosure}</Link></p>
          {ctx.legal.name && <p className="text-xs text-ink-400">{ctx.legal.name}{ctx.legal.crNumber && ` · CR ${ctx.legal.crNumber}`}{ctx.legal.vatNumber && ` · VAT ${ctx.legal.vatNumber}`}</p>}
        </div>
        <div>
          <div className="mb-3 font-semibold text-white">{t.legal}</div>
          <ul className="space-y-2 text-sm">{legal.map(([s, l]) => <li key={s}><Link className="hover:text-white" href={L(`/legal/${s}`)}>{l}</Link></li>)}</ul>
        </div>
        <div className="space-y-5">
          <Newsletter locale={locale} labels={{ title: t.newsletter, email: t.email, subscribe: t.subscribe, done: t.subscribed }} />
          <ul className="space-y-2 text-sm"><li><Link className="hover:text-white" href={L("/track")}>{t.track}</Link></li><li><Link className="hover:text-white" href={L("/account")}>{t.account}</Link></li></ul>
        </div>
      </div>
      <div className="border-t border-ink-800 py-4 text-center text-xs text-ink-500">© {new Date().getFullYear()} {ctx.storeName}</div>
    </footer>
  );
}
