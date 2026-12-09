import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { enqueue, type JobName } from "@/lib/queue";
import { runJob } from "@/lib/jobs";
import { audit } from "@/lib/audit";
/** Run a maintenance job now (queued if the worker is running, otherwise inline). */
export const POST = route(async (req) => {
  const u = await requirePermission("suppliers.manage");
  const { job } = await body(req, z.object({ job: z.enum(["sync.all", "links.check", "fx.refresh", "order.track", "alerts.price"]) }));
  await audit(u.id, "job.run", job);
  if (await enqueue(job as JobName, {})) return ok({ queued: true });
  return ok({ queued: false, result: await runJob(job) });
}, { limit: 10 });
