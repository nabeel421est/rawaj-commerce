import type { Offer, PricingRule, Prisma, Supplier } from "@prisma/client";
import { db } from "./db";
import { getRates } from "./currency";
import { convert, round, CURRENCY_DECIMALS } from "./money";
import { computeSalePrice, pickRule } from "./pricing";
import { getSettings } from "./settings";

export type PricedOffer = {
  id: string; type: "AFFILIATE" | "DROPSHIP"; supplierId: string; supplierName: string; sellerName: string | null; isDemo: boolean;
  price: number; listPrice: number | null; shipping: number | null; total: number; currency: string;
  deliveryDaysMin: number | null; deliveryDaysMax: number | null; inStock: boolean; stock: number | null; commissionRate: number | null;
  // internal (never sent to customers' browsers)
  _costUsd: number; _saleUsd: number; _shipUsd: number;
};

let rulesCache: { at: number; rules: PricingRule[] } | null = null;
async function rules() {
  if (rulesCache && Date.now() - rulesCache.at < 60_000) return rulesCache.rules;
  rulesCache = { at: Date.now(), rules: await db.pricingRule.findMany({ where: { isActive: true } }) };
  return rulesCache.rules;
}

export async function pricingContext() {
  const [rates, s, r] = await Promise.all([getRates(), getSettings(["pricing.defaultMarginType", "pricing.defaultMarginValue", "pricing.minProfitUsd", "pricing.paymentFeePercent", "pricing.paymentFeeFixedUsd", "pricing.includeShippingInPrice", "pricing.defaultShippingUsd"]), rules()]);
  return { rates, s, rules: r };
}
export type PricingCtx = Awaited<ReturnType<typeof pricingContext>>;

/** Server-side price for an offer in the customer's currency. The single source of truth for prices (prevents client tampering). */
export function priceOffer(o: Offer & { supplier: Pick<Supplier, "name" | "isDemo"> }, categoryId: string | null, currency: string, pc: PricingCtx): PricedOffer {
  const toUsd = (v: number) => convert(v, o.currency, "USD", pc.rates);
  const costUsd = toUsd(Number(o.supplierPrice));
  const shipUsd = o.shippingCost != null ? toUsd(Number(o.shippingCost)) : o.type === "DROPSHIP" ? Number(pc.s["pricing.defaultShippingUsd"]) : 0;
  let saleUsd = costUsd, shipChargeUsd = shipUsd, listUsd = o.supplierListPrice ? toUsd(Number(o.supplierListPrice)) : null;

  if (o.type === "DROPSHIP") {
    const rule = pickRule(pc.rules.map((r) => ({ ...r, minCost: r.minCost ? Number(r.minCost) : null, maxCost: r.maxCost ? Number(r.maxCost) : null })), { supplierId: o.supplierId, categoryId, costUsd });
    const marginType = o.marginType || rule?.marginType || pc.s["pricing.defaultMarginType"];
    const marginValue = o.marginValue != null ? Number(o.marginValue) : rule ? Number(rule.marginValue) : Number(pc.s["pricing.defaultMarginValue"]);
    const res = computeSalePrice({
      costUsd, shippingUsd: shipUsd, rule: { marginType, marginValue, roundTo: rule?.roundTo ? Number(rule.roundTo) : null },
      minProfitUsd: Number(pc.s["pricing.minProfitUsd"]), paymentFeePercent: Number(pc.s["pricing.paymentFeePercent"]), paymentFeeFixedUsd: Number(pc.s["pricing.paymentFeeFixedUsd"]),
      includeShippingInPrice: !!pc.s["pricing.includeShippingInPrice"], manualSalePriceUsd: o.manualSalePrice ? Number(o.manualSalePrice) : null,
    });
    saleUsd = res.salePriceUsd; shipChargeUsd = res.shippingChargeUsd;
    listUsd = listUsd && listUsd > costUsd ? listUsd * (saleUsd / costUsd) : null;
  }
  const d = CURRENCY_DECIMALS[currency] ?? 2;
  const c = (usd: number) => round(convert(usd, "USD", currency, pc.rates), d);
  const price = c(saleUsd), ship = o.shippingCost == null && o.type === "AFFILIATE" ? null : c(shipChargeUsd);
  return {
    id: o.id, type: o.type, supplierId: o.supplierId, supplierName: o.supplier.name, sellerName: o.sellerName, isDemo: o.supplier.isDemo,
    price, listPrice: listUsd && listUsd > saleUsd ? c(listUsd) : null, shipping: ship, total: round(price + (ship ?? 0), d), currency,
    deliveryDaysMin: o.deliveryDaysMin, deliveryDaysMax: o.deliveryDaysMax, inStock: o.inStock, stock: o.stock, commissionRate: o.commissionRate ? Number(o.commissionRate) : null,
    _costUsd: costUsd, _saleUsd: saleUsd, _shipUsd: shipUsd,
  };
}

export function publicOffer(o: PricedOffer) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _costUsd, _saleUsd, _shipUsd, commissionRate, ...rest } = o;
  return rest;
}

export async function visibilityFilter(): Promise<Prisma.ProductWhereInput> {
  const s = await getSettings(["store.demoMode"]);
  return { status: "PUBLISHED", ...(s["store.demoMode"] ? {} : { isDemo: false }), offers: { some: { isActive: true, linkStatus: { not: "broken" }, supplier: { isActive: true } } } };
}

export const productInclude = { offers: { where: { isActive: true }, include: { supplier: { select: { name: true, isDemo: true } } } }, category: true } satisfies Prisma.ProductInclude;
export type ProductWithOffers = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export function summarize(p: ProductWithOffers, currency: string, locale: string, pc: PricingCtx) {
  const offers = p.offers.filter((o) => o.linkStatus !== "broken").map((o) => priceOffer(o, p.categoryId, currency, pc)).sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.total - b.total);
  const best = offers[0];
  return {
    id: p.id, slug: p.slug, title: (locale === "ar" ? p.titleAr : null) || p.titleEn, image: p.images[0] ?? null, isDemo: p.isDemo,
    rating: p.ratingAvg ? Number(p.ratingAvg) : null, ratingCount: p.ratingCount, offersCount: offers.length,
    price: best?.price ?? null, listPrice: best?.listPrice ?? null, currency, type: best?.type ?? null, inStock: !!best?.inStock,
  };
}
export type ProductCard = ReturnType<typeof summarize>;
