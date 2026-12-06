"use client";
import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

type Pixels = { metaPixelId?: string; tiktokPixelId?: string; ga4Id?: string; googleAdsId?: string; snapPixelId?: string };

/** Marketing pixels load ONLY after explicit consent (GDPR / Bahrain PDPL friendly). */
export function ConsentAndPixels({ pixels, labels, policyHref }: { pixels: Pixels; labels: { text: string; accept: string; reject: string; policy: string }; policyHref: string }) {
  const [consent, setConsent] = useState<"granted" | "denied" | null>(null);
  useEffect(() => { setConsent((localStorage.getItem("rw_consent") as "granted" | "denied" | null) ?? null); }, []);
  const decide = (v: "granted" | "denied") => { localStorage.setItem("rw_consent", v); document.cookie = `rw_consent=${v};path=/;max-age=31536000;samesite=lax`; setConsent(v); };
  const valid = (s?: string) => !!s && /^[A-Za-z0-9_-]+$/.test(s);
  return (
    <>
      {consent === null && (
        <div className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border border-ink-200 bg-white p-4 shadow-soft dark:border-ink-700 dark:bg-ink-900 sm:flex sm:items-center sm:gap-4">
          <p className="flex-1 text-sm">{labels.text} <a className="text-brand-600 underline" href={policyHref}>{labels.policy}</a></p>
          <div className="mt-3 flex gap-2 sm:mt-0"><button className="btn-ghost btn-sm" onClick={() => decide("denied")}>{labels.reject}</button><button className="btn-primary btn-sm" onClick={() => decide("granted")}>{labels.accept}</button></div>
        </div>
      )}
      {consent === "granted" && (
        <>
          {valid(pixels.ga4Id) || valid(pixels.googleAdsId) ? (
            <>
              <Script src={`https://www.googletagmanager.com/gtag/js?id=${pixels.ga4Id || pixels.googleAdsId}`} strategy="afterInteractive" />
              <Script id="gtag" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());${valid(pixels.ga4Id) ? `gtag('config','${pixels.ga4Id}');` : ""}${valid(pixels.googleAdsId) ? `gtag('config','${pixels.googleAdsId}');` : ""}`}</Script>
            </>
          ) : null}
          {valid(pixels.metaPixelId) && <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixels.metaPixelId}');fbq('track','PageView');`}</Script>}
          {valid(pixels.tiktokPixelId) && <Script id="tt-pixel" strategy="afterInteractive">{`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;var o=d.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${pixels.tiktokPixelId}');ttq.page();}(window,document,'ttq');`}</Script>}
          {valid(pixels.snapPixelId) && <Script id="snap-pixel" strategy="afterInteractive">{`(function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];var s='script';var r=t.createElement(s);r.async=!0;r.src=n;var u=t.getElementsByTagName(s)[0];u.parentNode.insertBefore(r,u);})(window,document,'https://sc-static.net/scevent.min.js');snaptr('init','${pixels.snapPixelId}');snaptr('track','PAGE_VIEW');`}</Script>}
        </>
      )}
    </>
  );
}

/** Lightweight first-party page view beacon (aggregate visitor counts for the dashboard). */
export function PageViewBeacon() {
  const path = usePathname();
  useEffect(() => { navigator.sendBeacon?.("/api/v1/analytics/pageview", JSON.stringify({ path, referrer: document.referrer || null })); }, [path]);
  return null;
}

export function PwaRegister() {
  useEffect(() => { if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => null); }, []);
  return null;
}
