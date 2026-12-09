import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { login } from "@/lib/auth";
import { audit } from "@/lib/audit";
export const POST = route(async (req) => {
  const b = await body(req, z.object({ email: z.string().email(), password: z.string().min(1).max(200) }));
  const r = await login(b.email, b.password);
  if (!r.ok) { await audit(null, "auth.login_failed", "user", undefined, { email: b.email.toLowerCase() }, req.headers.get("x-forwarded-for")); return fail(r.error, 401); }
  // Mobile / API clients send `X-Client: app` and receive a bearer token; browsers only get the httpOnly cookie.
  const app = req.headers.get("x-client") === "app";
  return ok(app ? { needsMfa: r.needsMfa, token: r.token } : { needsMfa: r.needsMfa });
}, { limit: 10, windowSec: 60 });
