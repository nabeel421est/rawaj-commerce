import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission, AuthError } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { db } from "@/lib/db";
import { applySuggestion } from "@/lib/ai";
import { audit } from "@/lib/audit";
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const u = await requirePermission("ai.approve"); const { id } = await params;
  const { decision } = await body(req, z.object({ decision: z.enum(["approve", "reject"]) }));
  const s = await db.aiSuggestion.findUniqueOrThrow({ where: { id } });
  if (s.kind === "campaign" && !can(u.role, "campaigns.approve")) throw new AuthError(403, "اعتماد الحملات يتطلب صلاحية خاصة");
  if (decision === "reject") {
    await db.aiSuggestion.update({ where: { id }, data: { status: "rejected", decidedById: u.id, decidedAt: new Date() } });
    if (s.kind === "discovered") await db.product.update({ where: { id: String((s.payload as { productId: string }).productId) }, data: { status: "ARCHIVED" } }).catch(() => null);
    if (s.kind === "campaign") await db.campaign.update({ where: { id: String((s.payload as { campaignId: string }).campaignId) }, data: { status: "draft" } });
  } else await applySuggestion(id, u.id);
  await audit(u.id, `ai.suggestion_${decision}`, "ai_suggestion", id, { kind: s.kind });
  return ok(true);
});
