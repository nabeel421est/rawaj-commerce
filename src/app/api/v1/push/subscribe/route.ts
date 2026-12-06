import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export const GET = route(async () => ok({ publicKey: process.env.VAPID_PUBLIC_KEY || null }));
export const POST = route(async (req) => {
  const b = await body(req, z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string(), auth: z.string() }) }));
  const u = await getCurrentUser();
  await db.pushSubscription.upsert({ where: { endpoint: b.endpoint }, update: { keys: b.keys, userId: u?.id }, create: { endpoint: b.endpoint, keys: b.keys, userId: u?.id } });
  return ok(true);
});
