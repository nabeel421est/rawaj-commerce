import type { Role } from "@prisma/client";

export const PERMISSIONS = [
  "dashboard.view", "products.manage", "products.publish", "import.run", "suppliers.manage",
  "orders.manage", "orders.refund", "affiliate.manage", "ai.run", "ai.approve", "marketing.manage",
  "campaigns.approve", "settings.manage", "users.manage", "audit.view", "reports.export", "support.handle",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL = [...PERMISSIONS];
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  OWNER: ALL,
  ADMIN: ALL.filter((p) => p !== "users.manage"),
  MANAGER: ["dashboard.view", "products.manage", "products.publish", "import.run", "orders.manage", "affiliate.manage", "ai.run", "ai.approve", "marketing.manage", "reports.export", "support.handle"],
  EDITOR: ["dashboard.view", "products.manage", "import.run", "ai.run"],
  SUPPORT: ["dashboard.view", "orders.manage", "support.handle"],
  CUSTOMER: [],
};

export function can(role: Role | undefined | null, perm: Permission) {
  return !!role && ROLE_PERMISSIONS[role].includes(perm);
}
export const isStaff = (role?: Role | null) => !!role && role !== "CUSTOMER";
