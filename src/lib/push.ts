import webpush from "web-push";
import { db } from "./db";

export function pushEnabled() { return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY); }

export async function broadcastPush(payload: { title: string; body: string; url?: string }, userId?: string) {
  if (!pushEnabled()) throw new Error("الإشعارات الفورية غير مفعلة — أضف مفاتيح VAPID");
  webpush.setVapidDetails(process.env.APP_URL || "mailto:admin@example.com", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const subs = await db.pushSubscription.findMany({ where: userId ? { userId } : {} });
  let sent = 0;
  for (const s of subs) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys as { p256dh: string; auth: string } }, JSON.stringify(payload)); sent++; }
    catch (e) { if ((e as { statusCode?: number }).statusCode === 410) await db.pushSubscription.delete({ where: { id: s.id } }); }
  }
  return sent;
}
