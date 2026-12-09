import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission, hashPassword, passwordProblems } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
export const POST = route(async (req) => {
  const u = await requirePermission("users.manage");
  const b = await body(req, z.object({ email: z.string().email(), name: z.string().min(1), password: z.string(), role: z.enum(["ADMIN", "MANAGER", "EDITOR", "SUPPORT"]) }));
  const p = passwordProblems(b.password); if (p) return fail(p);
  if (await db.user.findUnique({ where: { email: b.email.toLowerCase() } })) return fail("البريد مستخدم مسبقاً", 409);
  const nu = await db.user.create({ data: { email: b.email.toLowerCase(), name: b.name, role: b.role, passwordHash: await hashPassword(b.password) } });
  await audit(u.id, "user.create", "user", nu.id, { role: b.role }); return ok({ id: nu.id });
});
