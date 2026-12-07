/**
 * Machine translation through official APIs with a free monthly tier:
 *  - Google Cloud Translation (Basic v2): first 500,000 characters / month free.   env GOOGLE_TRANSLATE_API_KEY
 *  - Microsoft Azure AI Translator (F0):  2,000,000 characters / month free.       env AZURE_TRANSLATOR_KEY (+ AZURE_TRANSLATOR_REGION)
 *  - OpenAI (paid) is kept as an optional fallback.
 * A monthly character cap (setting translate.monthlyCharLimit) stops calls before the free tier is exceeded.
 */
import { getSettings, setSetting } from "./settings";
import { UserFacingErrorLite } from "./errors";

export type Provider = "google" | "azure" | "openai";
export const PROVIDER_LABEL: Record<Provider, string> = { google: "Google Cloud Translation", azure: "Microsoft Azure Translator", openai: "OpenAI" };

export function availableProviders(): Provider[] {
  const out: Provider[] = [];
  if (process.env.GOOGLE_TRANSLATE_API_KEY) out.push("google");
  if (process.env.AZURE_TRANSLATOR_KEY) out.push("azure");
  if (process.env.OPENAI_API_KEY) out.push("openai");
  return out;
}

/** Resolve the provider: an explicit choice if its key exists, otherwise the first free one, otherwise OpenAI. */
export function pickProvider(pref: string, available: Provider[] = availableProviders()): Provider | null {
  if (pref !== "auto" && available.includes(pref as Provider)) return pref as Provider;
  return (["google", "azure", "openai"] as Provider[]).find((p) => available.includes(p)) ?? null;
}

export function translationEnabled() { return availableProviders().length > 0; }

export async function currentProvider() {
  const s = await getSettings(["translate.provider"]);
  return pickProvider(String(s["translate.provider"]));
}

/** Replace <img …> tags with short placeholders so image URLs are neither sent nor billed; restore afterwards. */
export function protectImages(html: string) {
  const imgs: string[] = [];
  const text = html.replace(/<img\b[^>]*>/gi, (m) => { imgs.push(m); return `<i data-k="${imgs.length - 1}"></i>`; });
  return { text, restore: (s: string) => s.replace(/<i\s+data-k="(\d+)"\s*>\s*<\/i>/gi, (_m, i) => imgs[Number(i)] ?? "") };
}

const month = () => new Date().toISOString().slice(0, 7);

async function reserve(chars: number, provider: Provider) {
  if (provider === "openai") return;
  const s = await getSettings(["translate.usage", "translate.monthlyCharLimit"]);
  const u = s["translate.usage"] as { month: string; chars: number };
  const used = u.month === month() ? u.chars : 0;
  const limit = Number(s["translate.monthlyCharLimit"]);
  if (limit > 0 && used + chars > limit) throw new UserFacingErrorLite(`تم الوصول إلى حد الترجمة المجاني لهذا الشهر (${used.toLocaleString("en")} من ${limit.toLocaleString("en")} حرف). يمكنك رفع الحد من صفحة وكيل الذكاء الاصطناعي، أو الانتظار حتى بداية الشهر.`);
  await setSetting("translate.usage", { month: month(), chars: used + chars });
}

async function google(texts: string[], from: string, to: string, format: "html" | "text") {
  const r = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(process.env.GOOGLE_TRANSLATE_API_KEY!)}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: texts, source: from, target: to, format }),
  });
  const j = (await r.json().catch(() => ({}))) as { data?: { translations?: { translatedText: string }[] }; error?: { message?: string; status?: string } };
  if (!r.ok) throw new UserFacingErrorLite(`Google Translate: ${j.error?.message || r.status}${r.status === 403 ? " — تأكد من تفعيل Cloud Translation API وربط حساب الفوترة في Google Cloud" : ""}`);
  return (j.data?.translations || []).map((t) => t.translatedText);
}

async function azure(texts: string[], from: string, to: string, format: "html" | "text") {
  const headers: Record<string, string> = { "Content-Type": "application/json", "Ocp-Apim-Subscription-Key": process.env.AZURE_TRANSLATOR_KEY! };
  if (process.env.AZURE_TRANSLATOR_REGION) headers["Ocp-Apim-Subscription-Region"] = process.env.AZURE_TRANSLATOR_REGION;
  const r = await fetch(`https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=${from}&to=${to}&textType=${format === "html" ? "html" : "plain"}`, { method: "POST", headers, body: JSON.stringify(texts.map((Text) => ({ Text }))) });
  const j = (await r.json().catch(() => ({}))) as { translations?: { text: string }[] }[] | { error?: { message?: string } };
  if (!r.ok || !Array.isArray(j)) throw new UserFacingErrorLite(`Azure Translator: ${(j as { error?: { message?: string } }).error?.message || r.status}`);
  return j.map((x) => x.translations?.[0]?.text ?? "");
}

const HTML_FIELDS = /^description/;

/** Translate a set of named fields with a free-tier provider. HTML fields keep their markup. */
export async function translateWithProvider(provider: "google" | "azure", src: Record<string, string>, to: "ar" | "en"): Promise<Record<string, string>> {
  const from = to === "ar" ? "en" : "ar";
  const call = provider === "google" ? google : azure;
  const keys = Object.keys(src);
  const htmlKeys = keys.filter((k) => HTML_FIELDS.test(k)), textKeys = keys.filter((k) => !HTML_FIELDS.test(k));
  const out: Record<string, string> = {};
  if (textKeys.length) {
    const t = textKeys.map((k) => src[k]);
    await reserve(t.join("").length, provider);
    (await call(t, from, to, "text")).forEach((v, i) => { if (v?.trim()) out[textKeys[i]] = v; });
  }
  for (const k of htmlKeys) {
    const p = protectImages(src[k]);
    await reserve(p.text.length, provider);
    const [v] = await call([p.text], from, to, "html");
    if (v?.trim()) out[k] = p.restore(v);
  }
  return out;
}

export async function usageThisMonth() {
  const s = await getSettings(["translate.usage", "translate.monthlyCharLimit"]);
  const u = s["translate.usage"] as { month: string; chars: number };
  return { used: u.month === month() ? u.chars : 0, limit: Number(s["translate.monthlyCharLimit"]) };
}
