import { db } from "./db";
import type { Prisma } from "@prisma/client";

/** All runtime-editable settings with defaults. Edited from /admin/settings — no code changes needed. */
export const DEFAULT_SETTINGS = {
  "store.name": { ar: "رواج", en: "Rawaj" },
  "store.tagline": { ar: "أفضل المنتجات العالمية بأفضل الأسعار", en: "The world's best products at the best prices" },
  "store.legalEntity": { name: "", crNumber: "", vatNumber: "", address: "", email: "", phone: "", whatsapp: "" },
  "store.defaultCountry": "BH",
  "store.defaultCurrency": "BHD",
  "store.demoMode": true, // when false, demo (sandbox) products are hidden everywhere
  "pricing.defaultMarginType": "percent",
  "pricing.defaultMarginValue": 35,
  "pricing.minProfitUsd": 3,
  "pricing.paymentFeePercent": 2.9,
  "pricing.paymentFeeFixedUsd": 0.3,
  "pricing.includeShippingInPrice": false,
  "pricing.defaultShippingUsd": 6,
  "pricing.freeShippingThresholdUsd": 75,
  "sync.priceChangeAlertPercent": 5,
  "sync.autoHideOutOfStock": true,
  "sync.autoRepriceDropship": true,
  "sync.linkCheckEnabled": true,
  "ai.autoPublish": false, // false = AI suggestions require approval
  "ai.dailyReport": true,
  "ai.targetCountries": ["BH", "SA", "AE", "KW", "QA", "OM"],
  "ai.minMarginPercent": 25,
  "ai.agentsAuto": true, // run demand radar / opportunity hunter / new-arrivals watch on schedule
  "ai.radarKeywords": ["smart watch", "abaya", "oud perfume", "kitchen gadgets", "car accessories"],
  "ai.maxPromoPercent": 10,
  "ai.autoDiscover": true, // import high-demand products as unpublished drafts on schedule
  "ai.discoverPerRun": 10,
  "ai.discoverMinScore": 40,
  "translate.provider": "auto", // auto | google | azure | openai
  "translate.monthlyCharLimit": 450000, // stop before the free tier is exceeded (Google: 500k, Azure F0: 2M)
  "translate.usage": { month: "", chars: 0 }, // max discount the opportunity hunter may propose
  "payments.enabled": { stripe: false, tap: false, paypal: false },
  "payments.tapMethods": ["src_all"], // Tap source ids: src_all, src_bh.benefit, src_apple_pay ...
  "marketing.pixels": { metaPixelId: "", tiktokPixelId: "", ga4Id: "", googleAdsId: "", snapPixelId: "" },
  "marketing.requireApprovalForPaid": true,
  "returns.windowDays": 14,
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;
type Widen<T> = T extends boolean ? boolean : T extends number ? number : T extends string ? string : T extends readonly (infer U)[] ? Widen<U>[] : { -readonly [K in keyof T]: Widen<T[K]> };
export type SettingValue<K extends SettingKey> = Widen<(typeof DEFAULT_SETTINGS)[K]>;

export async function getSetting<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
  const row = await db.setting.findUnique({ where: { key } });
  const def = DEFAULT_SETTINGS[key] as unknown;
  if (!row) return def as SettingValue<K>;
  if (def && typeof def === "object" && !Array.isArray(def)) return { ...(def as object), ...(row.value as object) } as SettingValue<K>;
  return row.value as SettingValue<K>;
}

export async function getSettings<K extends SettingKey>(keys: K[]) {
  const rows = await db.setting.findMany({ where: { key: { in: keys } } });
  const out = {} as { [P in K]: SettingValue<P> };
  for (const k of keys) {
    const r = rows.find((x) => x.key === k);
    const def = DEFAULT_SETTINGS[k] as unknown;
    (out as Record<string, unknown>)[k] = !r ? def : def && typeof def === "object" && !Array.isArray(def) ? { ...(def as object), ...(r.value as object) } : r.value;
  }
  return out;
}

export async function setSetting(key: SettingKey, value: unknown) {
  await db.setting.upsert({ where: { key }, update: { value: value as Prisma.InputJsonValue }, create: { key, value: value as Prisma.InputJsonValue } });
}
