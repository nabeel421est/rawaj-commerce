import { db } from "@/lib/db";
import { getRedis } from "@/lib/redis";
export const dynamic = "force-dynamic";
export async function GET() {
  const checks: Record<string, string> = {};
  try { await db.$queryRaw`SELECT 1`; checks.db = "ok"; } catch { checks.db = "error"; }
  const r = getRedis();
  try { checks.redis = r ? ((await r.ping()) === "PONG" ? "ok" : "error") : "not_configured"; } catch { checks.redis = "error"; }
  const healthy = checks.db === "ok" && checks.redis !== "error";
  return Response.json({ status: healthy ? "ok" : "degraded", checks, time: new Date().toISOString() }, { status: healthy ? 200 : 503 });
}
