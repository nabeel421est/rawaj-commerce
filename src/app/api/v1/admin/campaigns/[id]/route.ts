import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission, AuthError } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { campaignSchema } from "@/lib/admin-schemas";
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("marketing.manage"); const { id } = await params;
  const b = await body(req, campaignSchema.partial().extend({ status: z.enum(["draft", "awaiting_approval", "approved", "running", "paused", "ended"]).optional() }));
  const cur = await db.campaign.findUniqueOrThrow({ where: { id } });
  const raisesBudget = b.budgetDaily != null && Number(b.budgetDaily) > Number(cur.budgetDaily || 0);
  // Paid campaigns: approval/launch and budget increases require the campaigns.approve permission
  if ((b.status && ["approved", "running"].includes(b.status)) || raisesBudget) {
    if (!can(u.role, "campaigns.approve")) throw new AuthError(403, "اعتماد الحملة أو زيادة الميزانية يتطلب موافقة الإدارة");
  }
  if (raisesBudget && !b.status && ["approved", "running"].includes(cur.status)) b.status = "awaiting_approval";
  await db.campaign.update({ where: { id }, data: { ...b, ...(b.status === "approved" ? { approvedById: u.id, approvedAt: new Date() } : {}) } });
  await audit(u.id, "campaign.update", "campaign", id, b as never);
  return ok(true);
});
