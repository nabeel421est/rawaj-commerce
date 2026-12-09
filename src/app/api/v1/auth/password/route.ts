import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { db } from "@/lib/db";
import { requireUser, verifyPassword, hashPassword, passwordProblems, getSession } from "@/lib/auth";
import { audit } from "@/lib/audit";

/** Change own password. Requires the current password; signs out every other session. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const b = await body(req, z.object({ current: z.string().min(1).max(200), next: z.string().max(200) }));
  if (!(await verifyPassword(b.current, user.passwordHash))) return fail("كلمة المرور الحالية غير صحيحة", 400);
  const problem = passwordProblems(b.next);
  if (problem) return fail(problem, 400);
  if (b.current === b.next) return fail("اختر كلمة مرور مختلفة عن الحالية", 400);
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(b.next) } });
  const s = await getSession();
  await db.session.deleteMany({ where: { userId: user.id, ...(s ? { NOT: { id: s.id } } : {}) } });
  await audit(user.id, "auth.password_changed", "user", user.id, {}, req.headers.get("x-forwarded-for"));
  return ok(true);
}, { limit: 5, windowSec: 60 });
