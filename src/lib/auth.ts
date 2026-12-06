import "server-only";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { generateSecret, generateURI, verify } from "otplib";
import { db } from "./db";
import { randomToken, sha256, encrypt, decrypt } from "./crypto";
import { can, isStaff, type Permission } from "./rbac";
import type { User } from "@prisma/client";

export const SESSION_COOKIE = "rw_session";
const SESSION_DAYS = 30;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function hashPassword(pw: string) { return bcrypt.hash(pw, 12); }
export async function verifyPassword(pw: string, hash: string) { return bcrypt.compare(pw, hash); }

export function passwordProblems(pw: string): string | null {
  if (pw.length < 10) return "كلمة المرور يجب أن تكون 10 أحرف على الأقل";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "كلمة المرور يجب أن تحتوي على أحرف وأرقام";
  return null;
}

async function clientInfo() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null, ua: h.get("user-agent") ?? null };
}

export async function createSession(userId: string, mfaPassed: boolean) {
  const token = randomToken();
  const { ip, ua } = await clientInfo();
  await db.session.create({
    data: { id: sha256(token), userId, mfaPassed, ip, userAgent: ua, expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5) },
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
  });
  return token;
}

/** Session token from the httpOnly cookie (web) or `Authorization: Bearer <token>` (mobile / API clients). */
async function sessionToken(): Promise<string | undefined> {
  const fromCookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (fromCookie) return fromCookie;
  const h = (await headers()).get("authorization");
  const m = h?.match(/^Bearer\s+([A-Za-z0-9_-]{20,200})$/);
  return m?.[1];
}

export async function destroySession() {
  const c = await cookies();
  const t = await sessionToken();
  if (t) await db.session.deleteMany({ where: { id: sha256(t) } });
  c.delete(SESSION_COOKIE);
}

export async function getSession() {
  const t = await sessionToken();
  if (!t) return null;
  const s = await db.session.findUnique({ where: { id: sha256(t) }, include: { user: true } });
  if (!s || s.expiresAt < new Date() || !s.user.isActive) return null;
  return s;
}

/** Fully authenticated user (2FA passed if enabled). */
export async function getCurrentUser(): Promise<User | null> {
  const s = await getSession();
  if (!s) return null;
  if (s.user.totpEnabled && !s.mfaPassed) return null;
  return s.user;
}

export class AuthError extends Error {
  constructor(public status: 401 | 403, msg: string) { super(msg); }
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new AuthError(401, "يجب تسجيل الدخول");
  return u;
}

export async function requirePermission(perm: Permission) {
  const u = await requireUser();
  if (!can(u.role, perm)) throw new AuthError(403, "ليست لديك صلاحية لهذا الإجراء");
  // Staff with admin powers must use 2FA once the store enforces it
  if (isStaff(u.role) && process.env.REQUIRE_STAFF_2FA === "true" && !u.totpEnabled) {
    throw new AuthError(403, "يجب تفعيل المصادقة الثنائية لحسابات الإدارة");
  }
  return u;
}

export type LoginResult = { ok: true; needsMfa: boolean; token: string } | { ok: false; error: string };

export async function login(email: string, password: string): Promise<LoginResult> {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  const generic = { ok: false as const, error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" };
  if (!user || !user.isActive) { await bcrypt.compare(password, "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv"); return generic; }
  if (user.lockedUntil && user.lockedUntil > new Date()) return { ok: false, error: "تم قفل الحساب مؤقتاً بسبب محاولات فاشلة، حاول لاحقاً" };
  if (!(await verifyPassword(password, user.passwordHash))) {
    const failed = user.failedLogins + 1;
    await db.user.update({
      where: { id: user.id },
      data: { failedLogins: failed >= MAX_FAILED ? 0 : failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 6e4) : null },
    });
    return generic;
  }
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  const token = await createSession(user.id, !user.totpEnabled);
  return { ok: true, needsMfa: user.totpEnabled, token };
}

// ── 2FA (TOTP) ──
export function newTotpSecret(email: string) {
  const secret = generateSecret();
  return { secret, uri: generateURI({ issuer: "Rawaj", label: email, secret }) };
}
export async function checkTotp(secret: string, token: string) {
  try { return (await verify({ secret, token: token.replace(/\s/g, "") })).valid; } catch { return false; }
}
export const encryptTotp = (s: string) => encrypt(s);
export const decryptTotp = (s: string) => decrypt(s);

export async function completeMfa(token: string) {
  const s = await getSession();
  if (!s || !s.user.totpSecretEnc) return false;
  const ok = await checkTotp(decrypt(s.user.totpSecretEnc), token);
  if (ok) await db.session.update({ where: { id: s.id }, data: { mfaPassed: true } });
  return ok;
}
