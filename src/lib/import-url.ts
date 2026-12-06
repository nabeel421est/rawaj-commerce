import { db } from "./db";
import { detectAllFromUrl, FEED_ONLY_PLATFORMS, getAdapter } from "@/adapters/registry";
import { contextFor, assertUsable } from "./suppliers";
import { importProduct } from "./importer";
import { aiEnabled, rewriteProduct } from "./ai";
import { extractUrl, isShortLink, resolveShortLink } from "./short-links";

export async function importByUrl(input: string, opts: { publish?: boolean; categoryId?: string | null; rewrite?: boolean; userId?: string }) {
  let url = extractUrl(input);
  if (!url) throw new Error("لم أجد رابطاً في النص. الصق رابط المنتج (يبدأ بـ https://)");
  if (isShortLink(new URL(url))) {
    try { url = await resolveShortLink(url); }
    catch { throw new Error("تعذّر فتح الرابط المختصر. افتح المنتج في المتصفح وانسخ الرابط الكامل من شريط العنوان"); }
  }
  const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const hits = detectAllFromUrl(url);
  const hit = hits[0];
  if (!hit) {
    // Feed-based suppliers (Noon, SHEIN, Temu...) — find a configured feed supplier for this domain
    const feeds = await db.supplier.findMany({ where: { adapter: "feed", isActive: true } });
    const feed = feeds.find((f) => String((f.config as Record<string, string>).domains || "").split(",").map((d) => d.trim()).filter(Boolean).some((d) => host.endsWith(d)));
    if (feed) {
      const p = await getAdapter("feed").getProduct!(contextFor(feed), url);
      if (!p) throw new Error("المنتج غير موجود في ملف المنتجات (Feed) الخاص بهذا المورد");
      return importProduct(feed, p, opts);
    }
    const known = FEED_ONLY_PLATFORMS.find((x) => x.domains.some((d) => host.endsWith(d)));
    throw new Error(known ? `${known.name} لا يوفر API عامة للمنتجات. اربطه كمورد من نوع Feed عبر ${known.network} ثم أعد المحاولة.` : `لم يتم التعرف على المتجر من الرابط (${host || "رابط غير صالح"}). المدعوم: AliExpress وAmazon وeBay وWalmart وEtsy وCJdropshipping، أو مورد Feed مضاف لهذا النطاق.`);
  }
  // Prefer a connected supplier among every adapter that recognizes the link (Dropshipping before Affiliate for AliExpress)
  const keys = hits.map((h) => h.adapter.key);
  const candidates = await db.supplier.findMany({ where: { adapter: { in: keys } } });
  const rank = (s: (typeof candidates)[number]) => (s.isActive && s.status === "CONNECTED" ? 0 : s.isActive ? 1 : 2) * 10 + keys.indexOf(s.adapter);
  const supplier = candidates.sort((a, b) => rank(a) - rank(b))[0];
  if (!supplier) throw new Error(`لا يوجد مورد ${hits.map((h) => h.adapter.name).join(" أو ")} مضاف. أضفه من صفحة الموردين واربطه أولاً.`);
  assertUsable(supplier);
  const chosen = hits.find((h) => h.adapter.key === supplier.adapter)!;
  const p = await chosen.adapter.getProduct!(contextFor(supplier), chosen.externalId);
  if (!p) throw new Error("لم يتم العثور على المنتج لدى المورد");
  const res = await importProduct(supplier, p, opts);
  if (opts.rewrite && aiEnabled() && res.created) await rewriteProduct(res.productId).catch(() => null);
  return res;
}

