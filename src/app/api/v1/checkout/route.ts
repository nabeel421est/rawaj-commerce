import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { db } from "@/lib/db";
import { currentCart } from "@/lib/cart";
import { createOrder } from "@/lib/orders";
import { availableProviders, startPayment, type Provider } from "@/lib/payments";

const addr = z.object({ fullName: z.string().min(2).max(100), phone: z.string().min(6).max(25), country: z.string().length(2), province: z.string().max(80).optional().default(""), city: z.string().min(1).max(80), line1: z.string().min(3).max(200), line2: z.string().max(200).optional().default(""), postalCode: z.string().max(20).optional().default("") });

export const POST = route(async (req) => {
  const b = await body(req, z.object({ address: addr, email: z.string().email(), provider: z.enum(["stripe", "tap", "paypal"]), locale: z.enum(["ar", "en"]), currency: z.string().length(3) }));
  const { cart, user, visitorId } = await currentCart();
  const items = await db.cartItem.findMany({ where: { cartId: cart.id } });
  if (!items.length) return fail("السلة فارغة");
  const providers = await availableProviders(b.currency);
  if (!providers.includes(b.provider as Provider)) return fail("بوابة الدفع غير متاحة لهذه العملة");
  const { order } = await createOrder({ lines: items.map((i) => ({ offerId: i.offerId, variantId: i.variantId, quantity: i.quantity })), currency: b.currency, address: b.address, email: b.email, userId: user?.id, visitorId, couponCode: cart.couponCode });
  if (user) await db.address.upsert({ where: { id: (await db.address.findFirst({ where: { userId: user.id, isDefault: true } }))?.id ?? "none" }, update: b.address, create: { ...b.address, userId: user.id, isDefault: true } });
  const redirectUrl = await startPayment(order, b.provider, b.locale);
  return ok({ orderId: order.id, number: order.number, redirectUrl });
}, { limit: 10 });
