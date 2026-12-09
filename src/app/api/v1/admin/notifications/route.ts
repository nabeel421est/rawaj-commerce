import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/db";
export const POST = route(async (req) => {
  await requirePermission("dashboard.view");
  const b = await body(req, z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() }));
  await db.notification.updateMany({ where: b.all ? { isRead: false } : { id: { in: b.ids || [] } }, data: { isRead: true } });
  return ok(true);
});
