import { createCipheriv, createDecipheriv, randomBytes, createHash, timingSafeEqual } from "node:crypto";

function key(): Buffer {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error("ENCRYPTION_KEY missing or invalid (64 hex chars)");
  return Buffer.from(hex, "hex");
}

/** AES-256-GCM. Output: base64(iv | tag | ciphertext) */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

export function decrypt(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

export function encryptJson(v: unknown) { return encrypt(JSON.stringify(v)); }
export function decryptJson<T = Record<string, string>>(v: string | null | undefined): T | null {
  if (!v) return null;
  return JSON.parse(decrypt(v)) as T;
}

export function sha256(s: string) { return createHash("sha256").update(s).digest("hex"); }
export function randomToken(bytes = 32) { return randomBytes(bytes).toString("base64url"); }
export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a), bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Mask a secret for display in admin: "sk_live_****abcd" */
export function mask(s?: string | null) {
  if (!s) return "";
  return s.length <= 8 ? "****" : `${s.slice(0, 4)}****${s.slice(-4)}`;
}
