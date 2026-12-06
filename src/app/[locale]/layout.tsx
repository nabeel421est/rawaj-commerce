import type { Metadata, Viewport } from "next";
import "../globals.css";
import { storeCtx } from "@/lib/store";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { ConsentAndPixels, PwaRegister, PageViewBeacon } from "@/components/client/Consent";
import { SupportChat } from "@/components/client/SupportChat";
import { themeScript } from "@/components/client/ThemeToggle";
import { LOCALES } from "@/i18n/dictionaries";

export function generateStaticParams() { return LOCALES.map((locale) => ({ locale })); }
export const viewport: Viewport = { themeColor: "#d48a15", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const ctx = await storeCtx(locale);
  return {
    metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
    title: { default: `${ctx.storeName} — ${ctx.tagline}`, template: `%s | ${ctx.storeName}` },
    description: ctx.tagline, manifest: "/manifest.webmanifest",
    alternates: { languages: { ar: "/ar", en: "/en" } }, appleWebApp: { capable: true, title: ctx.storeName },
    openGraph: { siteName: ctx.storeName, locale: locale === "ar" ? "ar_BH" : "en_US", type: "website" },
  };
}

export default async function StoreLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await storeCtx(locale);
  const { t } = ctx;
  return (
    <html lang={locale} dir={t.dir} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <Header ctx={ctx} />
        <main className="min-h-[60vh]">{children}</main>
        <Footer ctx={ctx} />
        <SupportChat locale={locale} whatsapp={ctx.legal.whatsapp} labels={{ title: t.support, hello: t.supportHello, send: t.send, placeholder: t.typeMessage }} />
        <ConsentAndPixels pixels={ctx.pixels} policyHref={`/${locale}/legal/cookies`} labels={{ text: t.cookies, accept: t.accept, reject: t.reject, policy: t.cookiePolicy }} />
        <PwaRegister />
        <PageViewBeacon />
      </body>
    </html>
  );
}
