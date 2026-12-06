import { getRedis } from "./redis";

const mem = new Map<string, { n: number; reset: number }>();

/** Fixed-window limiter. Redis when available, in-memory fallback. */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<{ ok: boolean; remaining: number }> {
  const r = getRedis();
  if (r) {
    const k = `rl:${key}:${Math.floor(Date.now() / 1000 / windowSec)}`;
    const n = await r.incr(k);
    if (n === 1) await r.expire(k, windowSec);
    return { ok: n <= limit, remaining: Math.max(0, limit - n) };
  }
  const now = Date.now();
  const e = mem.get(key);
  if (!e || e.reset < now) { mem.set(key, { n: 1, reset: now + windowSec * 1000 }); return { ok: true, remaining: limit - 1 }; }
  e.n++;
  return { ok: e.n <= limit, remaining: Math.max(0, limit - e.n) };
}
