import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ productId: z.string(), email: z.string().email(), currency: z.string().length(3), targetPrice: z.number().positive().nullable().optional() }));
  const u = await getCurrentUser();
  const existing = await db.priceAlert.findFirst({ where: { productId: b.productId, email: b.email.toLowerCase(), isActive: true } });
  if (existing) await db.priceAlert.update({ where: { id: existing.id }, data: { targetPrice: b.targetPrice ?? null, currency: b.currency } });
  else await db.priceAlert.create({ data: { productId: b.productId, email: b.email.toLowerCase(), currency: b.currency, targetPrice: b.targetPrice ?? null, userId: u?.id } });
  return ok(true);
}, { limit: 10 });
