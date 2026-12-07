import { Queue } from "bullmq";
import { getRedis } from "./redis";

export const QUEUE_NAME = "rawaj";
export type JobName =
  | "sync.supplier" | "sync.all" | "links.check" | "fx.refresh" | "order.forward" | "order.track"
  | "ai.research" | "ai.dailyReport" | "ai.rewrite" | "ai.translate" | "alerts.price" | "import.bulk"
  | "ai.radar" | "ai.opportunities" | "ai.newArrivals" | "ai.discover" | "import.byCategory";

let q: Queue | null = null;
export function getQueue(): Queue | null {
  const conn = getRedis();
  if (!conn) return null;
  if (!q) q = new Queue(QUEUE_NAME, { connection: conn, defaultJobOptions: { attempts: 3, backoff: { type: "exponential", delay: 30_000 }, removeOnComplete: 500, removeOnFail: 1000 } });
  return q;
}

/** Enqueue a background job. Returns false when Redis isn't configured (caller may run inline). */
export async function enqueue(name: JobName, data: Record<string, unknown> = {}, opts: { delay?: number; jobId?: string } = {}) {
  const queue = getQueue();
  if (!queue) return false;
  await queue.add(name, data, opts);
  return true;
}
