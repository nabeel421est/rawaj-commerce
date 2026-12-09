import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ productId: z.string(), rating: z.number().int().min(1).max(5), body: z.string().max(2000).optional(), authorName: z.string().min(1).max(60) }));
  const u = await getCurrentUser();
  const verified = u ? !!(await db.orderItem.findFirst({ where: { productId: b.productId, order: { userId: u.id, status: { in: ["DELIVERED", "SHIPPED"] } } } })) : false;
  // Reviews are moderated (isApproved=false) before display
  await db.review.create({ data: { productId: b.productId, rating: b.rating, body: b.body, authorName: b.authorName, userId: u?.id, isVerified: verified } });
  return ok(true);
}, { limit: 5, windowSec: 300 });
