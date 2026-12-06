import { route, ok, fail } from "@/lib/api";
import { aiEnabled, imageToQuery } from "@/lib/ai";
export const POST = route(async (req) => {
  if (!aiEnabled()) return fail("البحث بالصورة يتطلب تفعيل الذكاء الاصطناعي", 503);
  const form = await req.formData();
  const f = form.get("image");
  if (!(f instanceof File)) return fail("لم يتم إرسال صورة");
  if (f.size > 5 * 1024 * 1024 || !/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return fail("الصورة يجب أن تكون أقل من 5MB وبصيغة JPG/PNG/WebP");
  const dataUrl = `data:${f.type};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`;
  return ok(await imageToQuery(dataUrl));
}, { limit: 10 });
