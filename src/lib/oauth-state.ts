import { createHmac } from "node:crypto";
import { safeEqual } from "./crypto";

/** Signed, short-lived OAuth `state`: binds the callback to one supplier and one admin user (CSRF protection). */
const key = () => { const s = process.env.AUTH_SECRET; if (!s) throw new Error("AUTH_SECRET missing"); return s; };

export function makeState(supplierId: string, userId: string, ttlSec = 900) {
  const payload = Buffer.from(JSON.stringify({ s: supplierId, u: userId, e: Date.now() + ttlSec * 1000 })).toString("base64url");
  return `${payload}.${createHmac("sha256", key()).update(`oauth:${payload}`).digest("base64url")}`;
}

export function readState(state: string): { supplierId: string; userId: string } | null {
  const [payload, sig] = String(state || "").split(".");
  if (!payload || !sig) return null;
  if (!safeEqual(sig, createHmac("sha256", key()).update(`oauth:${payload}`).digest("base64url"))) return null;
  try {
    const v = JSON.parse(Buffer.from(payload, "base64url").toString()) as { s: string; u: string; e: number };
    return v.e > Date.now() ? { supplierId: v.s, userId: v.u } : null;
  } catch { return null; }
}

export const oauthRedirectUri = () => `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}/api/v1/oauth/callback`;
