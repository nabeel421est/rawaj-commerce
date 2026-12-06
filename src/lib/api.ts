import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AuthError } from "./auth";
import { rateLimit } from "./ratelimit";
import { UserFacingErrorLite } from "./errors";

export const ok = (data: unknown, init?: ResponseInit) => NextResponse.json({ ok: true, data }, init);
export const fail = (error: string, status = 400, extra?: Record<string, unknown>) => NextResponse.json({ ok: false, error, ...extra }, { status });

export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

/** Same-origin check for cookie-authenticated mutations (CSRF defence in addition to SameSite=Lax). */
function sameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return true;
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (mobile apps) — they authenticate with bearer tokens / no cookies
  try {
    const o = new URL(origin).host;
    // Behind a proxy (Railway, Codespaces, Nginx) the public host arrives in x-forwarded-host; APP_URL is the configured public origin.
    const allowed = [req.headers.get("host"), req.headers.get("x-forwarded-host")?.split(",")[0].trim()];
    if (process.env.APP_URL) allowed.push(new URL(process.env.APP_URL).host);
    return allowed.includes(o);
  } catch { return false; }
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

export function route<C = { params: Promise<Record<string, string>> }>(handler: Handler<C>, opts: { limit?: number; windowSec?: number; csrf?: boolean } = {}): Handler<C> {
  return async (req, ctx) => {
    try {
      if (opts.csrf !== false && !sameOrigin(req)) return fail("طلب غير مسموح (Origin)", 403);
      if (opts.limit) {
        const rl = await rateLimit(`${req.nextUrl.pathname}:${clientIp(req)}`, opts.limit, opts.windowSec ?? 60);
        if (!rl.ok) return fail("عدد كبير من الطلبات، حاول بعد قليل", 429);
      }
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof AuthError) return fail(e.message, e.status);
      if (e instanceof ZodError) return fail("بيانات غير صالحة", 422, { issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
      if (e instanceof UserFacingError || e instanceof UserFacingErrorLite) return fail(e.message, (e as UserFacingError).status);
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}`, e);
      return fail("حدث خطأ داخلي", 500);
    }
  };
}

export class UserFacingError extends Error {
  constructor(msg: string, public status = 400) { super(msg); }
}

export async function body<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => ({}));
  return schema.parse(json);
}
