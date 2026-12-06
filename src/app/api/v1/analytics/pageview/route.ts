import { route, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { visitorId } from "@/lib/request";
export const POST = route(async (req) => {
  const ua = req.headers.get("user-agent") || "";
  if (/bot|crawl|spider|preview|headless/i.test(ua)) return ok(false);
  const b = (await req.json().catch(() => ({}))) as { path?: string; referrer?: string | null };
  await db.pageView.create({ data: { visitorId: await visitorId(), path: String(b.path || "/").slice(0, 300), referrer: b.referrer?.slice(0, 300) || null, country: (req.headers.get("cf-ipcountry") || req.cookies.get("rw_country")?.value || null)?.slice(0, 2) } });
  return ok(true);
}, { limit: 120, csrf: false });
