/** Text utilities: slugs and duplicate-detection keys. Pure, unit tested. */
export function slugify(s: string, max = 80) {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max) || "item";
}

const STOP = new Set(["the", "a", "an", "for", "with", "and", "of", "new", "hot", "sale", "2024", "2025", "2026", "free", "shipping", "pcs", "pc", "set"]);
/** Normalized key: lowercase alnum tokens, stop-words removed, sorted & deduped. Same product from 2 suppliers → same key. */
export function dedupeKey(title: string) {
  const tokens = title.toLowerCase().replace(/[^a-z0-9؀-ۿ ]+/g, " ").split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t));
  return [...new Set(tokens)].sort().slice(0, 12).join(" ");
}

/** Jaccard similarity between two dedupe keys (0..1). */
export function similarity(a: string, b: string) {
  const A = new Set(a.split(" ")), B = new Set(b.split(" "));
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / (A.size + B.size - inter || 1);
}

export function stripHtml(html: string) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

export function orderNumber() {
  const d = new Date();
  const ymd = `${d.getUTCFullYear().toString().slice(2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `RW-${ymd}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

/** Normalized storefront search term (lowercase, letters/digits only, max 80 chars). */
export function normalizeTerm(q: string) {
  return q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}
