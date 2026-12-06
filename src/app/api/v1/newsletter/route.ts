import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { db } from "@/lib/db";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ email: z.string().email().max(160), locale: z.enum(["ar", "en"]).default("ar") }));
  await db.newsletterSubscriber.upsert({ where: { email: b.email.toLowerCase() }, update: { consent: true }, create: { email: b.email.toLowerCase(), locale: b.locale } });
  return ok(true);
}, { limit: 5 });
