import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("users.manage"); const { id } = await params;
  const b = await body(req, z.object({ role: z.enum(["OWNER", "ADMIN", "MANAGER", "EDITOR", "SUPPORT", "CUSTOMER"]).optional(), isActive: z.boolean().optional(), resetMfa: z.boolean().optional() }));
  if (id === u.id && (b.role || b.isActive === false)) return fail("لا يمكنك تعديل دورك أو تعطيل حسابك");
  if (b.role === "OWNER" && u.role !== "OWNER") return fail("فقط المالك يمكنه تعيين مالك", 403);
  await db.user.update({ where: { id }, data: { role: b.role, isActive: b.isActive, ...(b.resetMfa ? { totpEnabled: false, totpSecretEnc: null } : {}) } });
  if (b.isActive === false || b.role) await db.session.deleteMany({ where: { userId: id } });
  await audit(u.id, "user.update", "user", id, b); return ok(true);
});
