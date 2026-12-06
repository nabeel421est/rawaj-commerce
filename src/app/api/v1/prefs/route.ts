import { z } from "zod";
import { cookies } from "next/headers";
import { route, ok, body } from "@/lib/api";
import { db } from "@/lib/db";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ country: z.string().length(2).optional(), currency: z.string().length(3).optional(), locale: z.enum(["ar", "en"]).optional() }));
  const c = await cookies(); const opts = { path: "/", maxAge: 31536000, sameSite: "lax" as const };
  if (b.country && (await db.country.findFirst({ where: { code: b.country, isActive: true } }))) {
    c.set("rw_country", b.country, opts);
    if (!b.currency) { const ct = await db.country.findUnique({ where: { code: b.country } }); if (ct) c.set("rw_currency", ct.currency, opts); }
  }
  if (b.currency && (await db.currency.findFirst({ where: { code: b.currency, isActive: true } }))) c.set("rw_currency", b.currency, opts);
  if (b.locale) c.set("rw_locale", b.locale, opts);
  return ok(true);
});
