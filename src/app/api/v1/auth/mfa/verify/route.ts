import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { completeMfa } from "@/lib/auth";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ code: z.string().min(6).max(8) }));
  return (await completeMfa(b.code)) ? ok(true) : fail("الرمز غير صحيح", 401);
}, { limit: 8, windowSec: 60 });
