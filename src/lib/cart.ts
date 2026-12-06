import "server-only";
import { db } from "./db";
import { getCurrentUser } from "./auth";
import { visitorId } from "./request";

/** Returns (creating if needed) the cart for the logged-in user or anonymous visitor; merges visitor cart on login. */
export async function currentCart() {
  const user = await getCurrentUser();
  const vid = await visitorId();
  if (user) {
    let cart = await db.cart.findUnique({ where: { userId: user.id } });
    const guest = await db.cart.findUnique({ where: { visitorId: vid }, include: { items: true } });
    if (!cart) cart = await db.cart.create({ data: { userId: user.id } });
    if (guest && guest.id !== cart.id) {
      for (const i of guest.items) {
        const ex = await db.cartItem.findFirst({ where: { cartId: cart.id, offerId: i.offerId, variantId: i.variantId } });
        if (ex) await db.cartItem.update({ where: { id: ex.id }, data: { quantity: Math.min(20, ex.quantity + i.quantity) } });
        else await db.cartItem.create({ data: { cartId: cart.id, offerId: i.offerId, variantId: i.variantId, quantity: i.quantity } });
      }
      await db.cart.delete({ where: { id: guest.id } });
    }
    return { cart, user, visitorId: vid };
  }
  const cart = await db.cart.upsert({ where: { visitorId: vid }, update: {}, create: { visitorId: vid } });
  return { cart, user: null, visitorId: vid };
}
