/**
 * Body transformers for admin <JsonForm>. Server components cannot pass functions to client
 * components, so forms reference a transformer by id and pass serializable context (wrapCtx).
 */
type V = Record<string, unknown>;
type C = Record<string, unknown>;
const orNull = (x: unknown) => (x === "" || x === undefined ? null : x);
const orUndef = (x: unknown) => (x === "" || x === null ? undefined : x);

export const WRAPPERS = {
  aiResearch: (v: V) => ({ action: "research", keywords: v.keywords }),
  translateSettings: (v: V) => ({ values: { "translate.provider": v.provider, "translate.monthlyCharLimit": v.limit } }),
  aiSettings: (v: V) => ({ values: { "ai.autoPublish": v.auto, "ai.targetCountries": v.countries, "ai.minMarginPercent": v.margin, "ai.dailyReport": v.daily, "ai.agentsAuto": v.agents, "ai.radarKeywords": v.radarKw, "ai.maxPromoPercent": v.promo, "ai.autoDiscover": v.disc, "ai.discoverPerRun": v.discN, "ai.discoverMinScore": v.discScore } }),
  orderShipment: (v: V, c: C) => ({
    supplierOrder: { id: c.supplierOrderId, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)) },
    message: v.trackingNumber ? `رقم التتبع: ${v.trackingNumber}` : undefined,
    status: v.trackingNumber ? "SHIPPED" : undefined,
  }),
  refund: (v: V, c: C) => ({ ...v, returnId: c.returnId }),
  orderEvent: (v: V) => ({ ...v, status: orUndef(v.status), message: orUndef(v.message) }),
  legal: (v: V, c: C) => ({ ...v, slug: c.slug, locale: c.locale }),
  storeSettings: (v: V) => ({
    values: {
      "store.name": { ar: v.nameAr, en: v.nameEn },
      "store.tagline": { ar: v.tagAr, en: v.tagEn },
      "store.legalEntity": { name: v.name ?? "", crNumber: v.crNumber ?? "", vatNumber: v.vatNumber ?? "", address: v.address ?? "", email: v.email ?? "", phone: v.phone ?? "", whatsapp: v.whatsapp ?? "" },
      "store.defaultCountry": v.country, "store.defaultCurrency": v.currency, "store.demoMode": v.demo, "returns.windowDays": Number(v.returnsDays),
    },
  }),
  pricingSettings: (v: V) => ({ values: { "pricing.defaultMarginType": v.t, "pricing.defaultMarginValue": v.v, "pricing.minProfitUsd": v.min, "pricing.paymentFeePercent": v.fp, "pricing.paymentFeeFixedUsd": v.ff, "pricing.includeShippingInPrice": v.inc, "pricing.defaultShippingUsd": v.ship, "pricing.freeShippingThresholdUsd": v.free } }),
  paymentSettings: (v: V) => ({ values: { "payments.enabled": { stripe: v.stripe, tap: v.tap, paypal: v.paypal }, "payments.tapMethods": v.tapMethods } }),
  pricingRule: (v: V) => ({ ...v, supplierId: orNull(v.supplierId), categoryId: orNull(v.categoryId) }),
  category: (v: V) => ({ ...v, parentId: orNull(v.parentId) }),
  syncSettings: (v: V) => ({ values: { "sync.priceChangeAlertPercent": v.alert, "sync.autoHideOutOfStock": v.hide, "sync.autoRepriceDropship": v.reprice, "sync.linkCheckEnabled": v.links } }),
  adSpend: (v: V) => ({ ...v, campaignId: orNull(v.campaignId) }),
  pixels: (v: V) => ({ values: { "marketing.pixels": v } }),
  productOffer: (v: V) => ({ ...v, marginType: orNull(v.marginType) }),
  productEdit: (v: V) => ({ ...v, categoryId: orNull(v.categoryId) }),
  supplierCredentials: (v: V) => ({ credentials: v }),
  supplierConfig: (v: V) => {
    const config: Record<string, string> = {}; const out: V = {};
    for (const [k, val] of Object.entries(v)) { if (k.startsWith("cfg_")) config[k.slice(4)] = String(val ?? ""); else out[k] = val; }
    return { ...out, config };
  },
} satisfies Record<string, (v: V, c: C) => unknown>;

export type WrapperId = keyof typeof WRAPPERS;
