/**
 * Background worker: processes queued jobs and schedules recurring ones.
 * Run with `npm run worker` (separate container in docker-compose).
 */
import { Worker, Queue } from "bullmq";
import IORedis from "ioredis";
import { runJob } from "@/lib/jobs";
import { QUEUE_NAME } from "@/lib/queue";
import { db } from "@/lib/db";

const url = process.env.REDIS_URL;
if (!url) { console.error("REDIS_URL is required for the worker"); process.exit(1); }
const connection = new IORedis(url, { maxRetriesPerRequest: null });
const queue = new Queue(QUEUE_NAME, { connection });

// Recurring schedule (cron, UTC). Per-supplier intervals are enforced inside "sync.all".
const SCHEDULE: [string, string][] = [
  ["sync.all", "*/15 * * * *"],
  ["order.track", "0 */2 * * *"],
  ["links.check", "30 3 * * *"],
  ["fx.refresh", "0 */6 * * *"],
  ["alerts.price", "15 * * * *"],
  ["ai.dailyReport", "0 4 * * *"], // 07:00 Bahrain
  ["ai.radar", "0 1,13 * * *"], // twice a day: builds the sales-volume history used for growth
  ["ai.opportunities", "30 4 * * *"],
  ["ai.newArrivals", "45 4 * * *"],
  ["ai.discover", "15 2 * * *"], // 05:15 Bahrain: new drafts waiting for review every morning
];

async function main() {
  for (const [name, pattern] of SCHEDULE) {
    await queue.upsertJobScheduler(`sched:${name}`, { pattern }, { name, data: { scheduled: true } });
  }
  const worker = new Worker(QUEUE_NAME, async (job) => {
    const t = Date.now();
    const result = await runJob(job.name, job.data as Record<string, unknown>);
    console.log(`[worker] ${job.name} done in ${Date.now() - t}ms`);
    return result;
  }, { connection, concurrency: 3 });
  worker.on("failed", async (job, err) => {
    console.error(`[worker] ${job?.name} failed:`, err.message);
    await db.syncLog.create({ data: { type: job?.name || "job", status: "error", message: err.message.slice(0, 1000), finishedAt: new Date() } }).catch(() => null);
  });
  console.log("[worker] started; schedules:", SCHEDULE.map((s) => s[0]).join(", "));
  const stop = async () => { await worker.close(); await queue.close(); await db.$disconnect(); process.exit(0); };
  process.on("SIGTERM", stop); process.on("SIGINT", stop);
}
main().catch((e) => { console.error(e); process.exit(1); });
