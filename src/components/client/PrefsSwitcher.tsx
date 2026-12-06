"use client";
import { useRouter, usePathname } from "next/navigation";
import { api } from "./api";

export function PrefsSwitcher({ locale, currency, country, currencies, countries, langLabel }: { locale: string; currency: string; country: string; currencies: { code: string; label: string }[]; countries: { code: string; label: string }[]; langLabel: string }) {
  const router = useRouter();
  const path = usePathname();
  const set = async (body: Record<string, string>) => { await api("/api/v1/prefs", { body }); router.refresh(); };
  const otherLocale = locale === "ar" ? "en" : "ar";
  return (
    <div className="flex items-center gap-1.5 text-xs">
      <select aria-label="country" className="rounded-lg border-0 bg-transparent py-1 font-semibold focus:ring-0" value={country} onChange={(e) => set({ country: e.target.value })}>
        {countries.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
      </select>
      <select aria-label="currency" className="rounded-lg border-0 bg-transparent py-1 font-semibold focus:ring-0" value={currency} onChange={(e) => set({ currency: e.target.value })}>
        {currencies.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
      </select>
      <button className="rounded-lg px-2 py-1 font-semibold hover:bg-ink-100 dark:hover:bg-ink-800" onClick={async () => { await api("/api/v1/prefs", { body: { locale: otherLocale } }); router.push(path.replace(/^\/(ar|en)/, `/${otherLocale}`)); }}>{langLabel}</button>
    </div>
  );
}
