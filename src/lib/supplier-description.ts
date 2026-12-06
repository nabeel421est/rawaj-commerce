/**
 * Some suppliers (AliExpress "mobile_detail") return the product description as a
 * JSON module list instead of HTML: {"version":"2.0.0","moduleList":[{type:"text"|"image"|"html", data:{...}}]}.
 * Convert it to plain, safe HTML so it renders like on the source page.
 */
type Mod = { type?: string; data?: { content?: unknown; url?: unknown; text?: unknown; html?: unknown } ; children?: Mod[]; moduleList?: Mod[] };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function walk(mods: Mod[], out: string[]) {
  for (const m of mods) {
    if (!m || typeof m !== "object") continue;
    const d = m.data || {};
    const type = String(m.type || "").toLowerCase();
    if (type === "image" || (!type && typeof d.url === "string")) {
      const url = String(d.url || "").replace(/^\/\//, "https://");
      if (/^https:\/\/[^\s"'<>]+$/.test(url)) out.push(`<p><img src="${esc(url)}" alt="" loading="lazy" /></p>`);
    } else if (type === "html") {
      const html = String(d.content ?? d.html ?? "");
      if (html.trim()) out.push(html);
    } else {
      const text = String(d.content ?? d.text ?? "").trim();
      if (text) out.push(`<p>${esc(text).replace(/\n/g, "<br />")}</p>`);
    }
    if (Array.isArray(m.children)) walk(m.children, out);
    if (Array.isArray(m.moduleList)) walk(m.moduleList, out);
  }
}

export function normalizeSupplierDescription(raw: string | null | undefined): string {
  const s = (raw || "").trim();
  if (!s.startsWith("{") || !s.includes("moduleList")) return raw || "";
  try {
    const j = JSON.parse(s) as { moduleList?: Mod[] };
    if (!Array.isArray(j.moduleList)) return raw || "";
    const out: string[] = [];
    walk(j.moduleList, out);
    return out.join("\n");
  } catch {
    return raw || "";
  }
}
