import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { db } from "@/lib/db";
import { currentCart } from "@/lib/cart";
type C = { params: Promise<{ id: string }> };
export const PATCH = route<C>(async (req, { params }) => {
  const { id } = await params; const { cart } = await currentCart();
  const { quantity } = await body(req, z.object({ quantity: z.number().int().min(1).max(20) }));
  const r = await db.cartItem.updateMany({ where: { id, cartId: cart.id }, data: { quantity } });
  return r.count ? ok(true) : fail("غير موجود", 404);
});
export const DELETE = route<C>(async (_req, { params }) => {
  const { id } = await params; const { cart } = await currentCart();
  await db.cartItem.deleteMany({ where: { id, cartId: cart.id } });
  return ok(true);
});
