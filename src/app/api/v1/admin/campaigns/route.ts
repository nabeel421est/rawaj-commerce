import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
import { campaignSchema } from "@/lib/admin-schemas";
import { audit } from "@/lib/audit";
export const GET = route(async () => { await requirePermission("marketing.manage"); return ok(await db.campaign.findMany({ orderBy: { createdAt: "desc" } })); });
export const POST = route(async (req) => {
  const u = await requirePermission("marketing.manage");
  const b = await body(req, campaignSchema);
  const c = await db.campaign.create({ data: { ...b, status: "awaiting_approval" } });
  await audit(u.id, "campaign.create", "campaign", c.id); return ok(c);
});
