import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, getSession } from "./auth";
import { can, isStaff, type Permission } from "./rbac";

/** Server-component guard for admin pages. */
export async function adminGuard(perm: Permission = "dashboard.view") {
  const s = await getSession();
  if (s && s.user.totpEnabled && !s.mfaPassed) redirect("/admin/login");
  const u = await getCurrentUser();
  if (!u) redirect("/admin/login");
  if (!isStaff(u.role)) redirect("/");
  if (!can(u.role, perm)) redirect("/admin?denied=1");
  return u;
}
