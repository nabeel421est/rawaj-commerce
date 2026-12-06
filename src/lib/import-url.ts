import { db } from "./db";
import { detectFromUrl, FEED_ONLY_PLATFORMS, getAdapter } from "@/adapters/registry";
import { contextFor, assertUsable } from "./suppliers";
import { importProduct } from "./importer";
import { aiEnabled, rewriteProduct } from "./ai";

export async function importByUrl(url: string, opts: { publish?: boolean; categoryId?: string | null; rewrite?: boolean; userId?: string }) {
  const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const hit = detectFromUrl(url);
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
    throw new Error(known ? `${known.name} لا يوفر API عامة للمنتجات. اربطه كمورد من نوع Feed عبر ${known.network} ثم أعد المحاولة.` : "لم يتم التعرف على المتجر من الرابط");
  }
  const supplier = await db.supplier.findFirst({ where: { adapter: hit.adapter.key, isActive: true, status: "CONNECTED" } }) ?? await db.supplier.findFirst({ where: { adapter: hit.adapter.key } });
  if (!supplier) throw new Error(`لا يوجد مورد ${hit.adapter.name} مضاف. أضفه من صفحة الموردين واربطه أولاً.`);
  assertUsable(supplier);
  const p = await hit.adapter.getProduct!(contextFor(supplier), hit.externalId);
  if (!p) throw new Error("لم يتم العثور على المنتج لدى المورد");
  const res = await importProduct(supplier, p, opts);
  if (opts.rewrite && aiEnabled() && res.created) await rewriteProduct(res.productId).catch(() => null);
  return res;
}

