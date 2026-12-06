import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
export const POST = route(async (req) => {
  const u = await requireUser();
  const { productId } = await body(req, z.object({ productId: z.string() }));
  const ex = await db.wishlistItem.findUnique({ where: { userId_productId: { userId: u.id, productId } } });
  if (ex) { await db.wishlistItem.delete({ where: { id: ex.id } }); return ok({ wished: false }); }
  await db.wishlistItem.create({ data: { userId: u.id, productId } });
  return ok({ wished: true });
});
