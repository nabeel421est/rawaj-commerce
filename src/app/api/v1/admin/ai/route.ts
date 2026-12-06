import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { enqueue } from "@/lib/queue";
import { researchProducts, suggestPrices, suggestCampaigns, suggestCategories, dailyReport } from "@/lib/ai";
import { audit } from "@/lib/audit";
export const POST = route(async (req) => {
  const u = await requirePermission("ai.run");
  const b = await body(req, z.object({ action: z.enum(["research", "prices", "campaigns", "categories", "report"]), keywords: z.array(z.string().max(80)).max(10).optional(), channel: z.string().optional() }));
  await audit(u.id, `ai.${b.action}`);
  switch (b.action) {
    case "research": if (await enqueue("ai.research", { keywords: b.keywords, userId: u.id })) return ok({ queued: true }); return ok(await researchProducts({ keywords: b.keywords, byUserId: u.id }));
    case "prices": return ok({ suggestions: await suggestPrices() });
    case "campaigns": return ok({ campaigns: (await suggestCampaigns(b.channel || "meta")).length });
    case "categories": return ok({ suggestions: await suggestCategories() });
    case "report": return ok(await dailyReport());
  }
}, { limit: 10 });
