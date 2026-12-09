import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { db } from "@/lib/db";
import { currentCart } from "@/lib/cart";
import { prefs } from "@/lib/request";
import { priceCart } from "@/lib/orders";
export const POST = route(async (req) => {
  const { code } = await body(req, z.object({ code: z.string().max(40).nullable() }));
  const { cart } = await currentCart();
  if (code) {
    const items = await db.cartItem.findMany({ where: { cartId: cart.id } });
    const { country, currency } = await prefs();
    await priceCart(items.map((i) => ({ offerId: i.offerId, variantId: i.variantId, quantity: i.quantity })), country, currency, code); // throws if invalid
  }
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: code ? code.toUpperCase().trim() : null } });
  return ok(true);
}, { limit: 15 });
