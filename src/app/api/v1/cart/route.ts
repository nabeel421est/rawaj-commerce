import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { db } from "@/lib/db";
import { currentCart } from "@/lib/cart";
import { prefs } from "@/lib/request";
import { priceCart } from "@/lib/orders";

export const GET = route(async () => {
  const { cart } = await currentCart();
  const items = await db.cartItem.findMany({ where: { cartId: cart.id }, orderBy: { createdAt: "asc" } });
  if (!items.length) return ok({ items: [], totals: null });
  const { country, currency } = await prefs();
  try {
    const p = await priceCart(items.map((i) => ({ offerId: i.offerId, variantId: i.variantId, quantity: i.quantity })), country, currency, cart.couponCode);
    // Never expose supplier cost/shipping cost to the storefront
    return ok({ items: items.map((i, idx) => { const { unitCostUsd: _c, shipCostUsd: _s, supplierId: _sid, externalProductId: _x, ...pub } = p.lines[idx]; return { id: i.id, ...pub }; }), totals: { subtotal: p.subtotal, shipping: p.shipping, discount: p.discount, tax: p.tax, total: p.total, currency, taxInclusive: p.taxInclusive, coupon: p.coupon } });
  } catch (e) {
    // Show the items even if pricing fails (e.g. invalid coupon or unavailable item) with the reason
    if (cart.couponCode) await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    const offers = await db.offer.findMany({ where: { id: { in: items.map((i) => i.offerId) } }, include: { product: { select: { titleAr: true, titleEn: true, images: true, isDemo: true } } } });
    return ok({ items: items.map((i) => { const o = offers.find((x) => x.id === i.offerId); return { id: i.id, offerId: i.offerId, variantId: i.variantId, title: o?.product.titleAr || o?.product.titleEn || "—", image: o?.product.images[0] ?? null, options: null, quantity: i.quantity, unitPrice: 0, isDemo: !!o?.product.isDemo }; }), totals: null, error: (e as Error).message });
  }
});

export const POST = route(async (req) => {
  const b = await body(req, z.object({ offerId: z.string().min(1), variantId: z.string().nullable().optional(), quantity: z.number().int().min(1).max(20) }));
  const offer = await db.offer.findUnique({ where: { id: b.offerId }, include: { product: { select: { status: true } } } });
  if (!offer || offer.type !== "DROPSHIP" || !offer.isActive || offer.product.status !== "PUBLISHED") return fail("هذا المنتج لا يُباع عبر السلة — يتم شراؤه من المتجر الأصلي");
  if (!offer.inStock) return fail("المنتج غير متوفر حالياً");
  const { cart } = await currentCart();
  const ex = await db.cartItem.findFirst({ where: { cartId: cart.id, offerId: b.offerId, variantId: b.variantId ?? null } });
  if (ex) await db.cartItem.update({ where: { id: ex.id }, data: { quantity: Math.min(20, ex.quantity + b.quantity) } });
  else await db.cartItem.create({ data: { cartId: cart.id, offerId: b.offerId, variantId: b.variantId ?? null, quantity: b.quantity } });
  return ok(true);
}, { limit: 60 });
