import { z } from "zod";
import { route, ok, body } from "@/lib/api";
import { aiEnabled, supportReply } from "@/lib/ai";
import { db } from "@/lib/db";
import { visitorId } from "@/lib/request";
import { getSettings } from "@/lib/settings";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ locale: z.enum(["ar", "en"]), messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(1000) })).min(1).max(30) }));
  if (!aiEnabled()) {
    const s = await getSettings(["store.legalEntity"]);
    const c = s["store.legalEntity"];
    return ok({ reply: b.locale === "ar" ? `المساعد الذكي غير مفعّل حالياً. تواصل معنا عبر ${c.email || "البريد"} ${c.whatsapp ? `أو واتساب ${c.whatsapp}` : ""}. لتتبع طلبك استخدم صفحة "تتبع الطلب".` : `The AI assistant is not enabled. Contact us at ${c.email || "email"}. Use the "Track order" page for order status.` });
  }
  const reply = await supportReply(b.messages, b.locale);
  const vid = await visitorId();
  const conv = await db.supportConversation.findFirst({ where: { visitorId: vid, updatedAt: { gte: new Date(Date.now() - 36e5) } }, orderBy: { updatedAt: "desc" } });
  const messages = [...b.messages, { role: "assistant", content: reply }];
  if (conv) await db.supportConversation.update({ where: { id: conv.id }, data: { messages } }); else await db.supportConversation.create({ data: { visitorId: vid, messages } });
  return ok({ reply });
}, { limit: 20 });
