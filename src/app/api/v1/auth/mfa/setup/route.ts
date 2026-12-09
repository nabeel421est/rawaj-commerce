import { z } from "zod";
import QRCode from "qrcode";
import { cookies } from "next/headers";
import { route, ok, fail, body } from "@/lib/api";
import { requireUser, newTotpSecret, checkTotp, encryptTotp, decryptTotp } from "@/lib/auth";
import { encrypt, decrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

// GET: generate a pending secret (stored encrypted in a short-lived cookie until confirmed)
export const GET = route(async () => {
  const u = await requireUser();
  const { secret, uri } = newTotpSecret(u.email);
  (await cookies()).set("rw_mfa_pending", encrypt(secret), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" });
  return ok({ secret, qr: await QRCode.toDataURL(uri) });
});
export const POST = route(async (req) => {
  const u = await requireUser();
  const { code } = await body(req, z.object({ code: z.string().min(6).max(8) }));
  const pending = (await cookies()).get("rw_mfa_pending")?.value;
  if (!pending) return fail("انتهت صلاحية الإعداد، أعد المحاولة");
  const secret = decrypt(pending);
  if (!(await checkTotp(secret, code))) return fail("الرمز غير صحيح");
  await db.user.update({ where: { id: u.id }, data: { totpSecretEnc: encryptTotp(secret), totpEnabled: true } });
  await db.session.updateMany({ where: { userId: u.id }, data: { mfaPassed: true } });
  (await cookies()).delete("rw_mfa_pending");
  await audit(u.id, "auth.mfa_enabled", "user", u.id);
  return ok(true);
}, { limit: 10 });
export const DELETE = route(async (req) => {
  const u = await requireUser();
  const { code } = await body(req, z.object({ code: z.string().min(6).max(8) }));
  if (!u.totpSecretEnc || !(await checkTotp(decryptTotp(u.totpSecretEnc), code))) return fail("الرمز غير صحيح");
  await db.user.update({ where: { id: u.id }, data: { totpEnabled: false, totpSecretEnc: null } });
  await audit(u.id, "auth.mfa_disabled", "user", u.id);
  return ok(true);
}, { limit: 10 });
