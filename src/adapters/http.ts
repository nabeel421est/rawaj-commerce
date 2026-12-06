import { AdapterError } from "./types";

/** fetch wrapper with timeout, JSON parsing and readable errors. */
export async function http<T = unknown>(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const { timeoutMs = 20000, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch (e) {
    throw new AdapterError(`تعذر الاتصال بالمورد: ${(e as Error).message}`, true);
  }
  const text = await res.text();
  let data: unknown = text;
  try { data = text ? JSON.parse(text) : null; } catch { /* keep text */ }
  if (!res.ok) {
    const msg = typeof data === "object" && data ? JSON.stringify(data).slice(0, 300) : String(text).slice(0, 300);
    throw new AdapterError(`HTTP ${res.status}: ${msg}`, res.status >= 500 || res.status === 429);
  }
  return data as T;
}

export const num = (v: unknown): number | undefined => {
  if (v == null || v === "") return undefined;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : undefined;
};

export function need(ctx: { credentials: Record<string, string> }, ...keys: string[]) {
  for (const k of keys) if (!ctx.credentials[k]) throw new AdapterError(`بيانات الاعتماد ناقصة: ${k}`);
}

/** In-memory token cache per adapter+credential */
const tokens = new Map<string, { token: string; exp: number }>();
export async function cachedToken(key: string, fetcher: () => Promise<{ token: string; expiresIn: number }>) {
  const t = tokens.get(key);
  if (t && t.exp > Date.now() + 60_000) return t.token;
  const { token, expiresIn } = await fetcher();
  tokens.set(key, { token, exp: Date.now() + expiresIn * 1000 });
  return token;
}
