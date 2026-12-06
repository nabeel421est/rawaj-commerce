import IORedis from "ioredis";

const g = globalThis as unknown as { redis?: IORedis | null };
export function getRedis(): IORedis | null {
  if (g.redis !== undefined) return g.redis;
  const url = process.env.REDIS_URL;
  g.redis = url ? new IORedis(url, { maxRetriesPerRequest: null, lazyConnect: false }) : null;
  g.redis?.on("error", (e) => console.error("[redis]", e.message));
  return g.redis;
}
