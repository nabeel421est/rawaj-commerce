import "server-only";
import { cache } from "react";
import { db } from "./db";
import { getDict, isLocale } from "@/i18n/dictionaries";
import { getCurrentUser } from "./auth";
import { prefs, visitorId } from "./request";
import { getSettings } from "./settings";
import { notFound } from "next/navigation";

export const storeCtx = cache(async (locale: string) => {
  if (!isLocale(locale)) notFound();
  const [t, p, user, vid, s] = await Promise.all([getDict(locale), prefs(), getCurrentUser(), visitorId(), getSettings(["store.name", "store.tagline", "store.legalEntity", "marketing.pixels", "store.demoMode"])]);
  const cart = await db.cart.findFirst({ where: user ? { userId: user.id } : { visitorId: vid }, select: { _count: { select: { items: true } } } });
  return { locale, t, ...p, user, visitorId: vid, cartCount: cart?._count.items ?? 0, storeName: s["store.name"][locale === "ar" ? "ar" : "en"], tagline: s["store.tagline"][locale === "ar" ? "ar" : "en"], legal: s["store.legalEntity"], pixels: s["marketing.pixels"], demoMode: s["store.demoMode"] };
});
export type StoreCtx = Awaited<ReturnType<typeof storeCtx>>;
