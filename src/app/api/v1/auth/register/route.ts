import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { db } from "@/lib/db";
import { hashPassword, passwordProblems, createSession } from "@/lib/auth";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ name: z.string().min(1).max(80), email: z.string().email().max(160), password: z.string().max(200), locale: z.enum(["ar", "en"]).default("ar") }));
  const prob = passwordProblems(b.password); if (prob) return fail(prob, 422);
  const email = b.email.toLowerCase().trim();
  if (await db.user.findUnique({ where: { email } })) return fail("البريد الإلكتروني مسجل مسبقاً", 409);
  const user = await db.user.create({ data: { email, name: b.name, passwordHash: await hashPassword(b.password), locale: b.locale } });
  await createSession(user.id, true);
  return ok({ needsMfa: false });
}, { limit: 5, windowSec: 300 });
