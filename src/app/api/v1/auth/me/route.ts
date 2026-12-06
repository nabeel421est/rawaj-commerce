import { route, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_PERMISSIONS } from "@/lib/rbac";
export const GET = route(async () => {
  const u = await getCurrentUser();
  return ok(u ? { id: u.id, email: u.email, name: u.name, role: u.role, totpEnabled: u.totpEnabled, permissions: ROLE_PERMISSIONS[u.role] } : null);
});
