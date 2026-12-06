import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { broadcastPush } from "@/lib/push";
import { audit } from "@/lib/audit";
export const POST = route(async (req) => {
  const u = await requirePermission("marketing.manage");
  const b = await body(req, z.object({ title: z.string().min(1).max(80), body: z.string().min(1).max(200), url: z.string().optional() }));
  const sent = await broadcastPush(b); await audit(u.id, "push.broadcast", undefined, undefined, { sent }); return ok({ sent });
}, { limit: 5 });
