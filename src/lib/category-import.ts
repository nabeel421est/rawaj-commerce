/**
 * Import N products per store category under a price ceiling, from a connected supplier's official
 * best-seller feed (AliExpress DS: aliexpress.ds.recommend.feed.get filtered by category_id).
 * Products are created as PENDING_REVIEW unless `publish` is set.
 */
import { db } from "./db";
import { contextFor } from "./suppliers";
import { getAdapter } from "@/adapters/registry";
import { getRates } from "./currency";
import { convert } from "./money";
import { importProduct } from "./importer";
import { gulfSuitable } from "./ai-agents";
import { notify } from "./sync";
import type { NormalizedProduct } from "@/adapters/types";

/** Store category slug → supplier top-level category names (AliExpress), known ids, and title keywords used as a last resort. */
export const CATEGORY_MAP: Record<string, { names: string[]; ids: string[]; keywords: string[] }> = {
  electronics: { names: ["consumer electronics", "phones & telecommunications"], ids: ["44", "509"], keywords: ["earphone", "cable", "charger", "bluetooth", "led", "usb"] },
  fashion: { names: ["women's clothing", "men's clothing"], ids: ["100003109", "100003070"], keywords: ["shirt", "dress", "socks", "hat", "scarf"] },
  home: { names: ["home & garden", "home improvement"], ids: ["15", "13"], keywords: ["kitchen", "storage", "organizer", "home"] },
  beauty: { names: ["beauty & health"], ids: ["66"], keywords: ["makeup", "nail", "brush", "skin", "hair"] },
  sports: { names: ["sports & entertainment"], ids: ["18"], keywords: ["fitness", "yoga", "sport", "gym", "cycling"] },
  kids: { names: ["toys & hobbies", "mother & kids"], ids: ["26", "1501"], keywords: ["toy", "baby", "kids", "puzzle"] },
  auto: { names: ["automobiles & motorcycles", "automobiles, parts & accessories"], ids: ["34"], keywords: ["car ", "auto", "vehicle", "motorcycle"] },
  pets: { names: ["pet products"], ids: [], keywords: ["pet", "dog", "cat ", "puppy", "kitten"] },
};

export type CategoryImportResult = { category: string; imported: number; titles: string[]; note?: string };

export async function importByCategory(opts: { supplierId?: string; categoryIds: string[]; maxPriceUsd: number; perCategory: number; publish?: boolean; userId?: string | null }) {
  const supplier = opts.supplierId
    ? await db.supplier.findUniqueOrThrow({ where: { id: opts.supplierId } })
    : (await db.supplier.findMany({ where: { isActive: true, status: "CONNECTED" }, orderBy: { isDemo: "asc" } })).find((s) => getAdapter(s.adapter).bestSellers);
  if (!supplier) throw new Error("لا يوجد مورد متصل يدعم قوائم المنتجات (مثل AliExpress Dropshipping)");
  const a = getAdapter(supplier.adapter); const ctx = contextFor(supplier);
  if (!a.bestSellers) throw new Error(`المورد ${supplier.name} لا يدعم جلب قوائم المنتجات`);
  const rates = await getRates();
  const usd = (p: { price: number; currency: string }) => convert(p.price, p.currency, "USD", rates);
  const cats = await db.category.findMany({ where: { id: { in: opts.categoryIds } }, orderBy: { sortOrder: "asc" } });
  let tree: { id: string; name: string }[] = [];
  try { tree = a.categories ? await a.categories(ctx) : []; } catch { tree = []; }
  const existing = new Set((await db.offer.findMany({ where: { supplierId: supplier.id }, select: { externalId: true } })).map((o) => o.externalId));
  const results: CategoryImportResult[] = [];

  for (const cat of cats) {
    const map = CATEGORY_MAP[cat.slug] ?? { names: [cat.nameEn.toLowerCase()], ids: [], keywords: [cat.nameEn.toLowerCase()] };
    const resolved = tree.filter((t) => map.names.includes(t.name.trim().toLowerCase())).map((t) => t.id);
    const ids = [...new Set(resolved.length ? resolved : map.ids)];
    const sources: { categoryId?: string; keyword?: string }[] = ids.length ? ids.map((id) => ({ categoryId: id })) : [{ keyword: undefined }];
    const cands: NormalizedProduct[] = [];
    const seen = new Set<string>();
    const errs: string[] = []; let fetched = 0, cheap = 0;
    for (const src of sources) {
      for (let page = 1; page <= 4 && cands.length < opts.perCategory * 3; page++) {
        let items: NormalizedProduct[] = [];
        try { items = (await a.bestSellers(ctx, { categoryId: src.categoryId, pageSize: 50, page })).items; } catch (e) { errs.push((e as Error).message); break; }
        if (!items.length) break;
        fetched += items.length;
        for (const p of items) {
          if (seen.has(p.externalId) || existing.has(p.externalId)) continue;
          seen.add(p.externalId);
          const price = usd(p);
          if (!(price > 0 && price <= opts.maxPriceUsd) || !gulfSuitable(p.title)) continue;
          cheap++;
          if (!src.categoryId && !map.keywords.some((k) => p.title.toLowerCase().includes(k))) continue;
          cands.push(p);
        }
      }
    }
    cands.sort((x, y) => (y.salesVolume ?? 0) - (x.salesVolume ?? 0));
    const titles: string[] = [];
    for (const c of cands) {
      if (titles.length >= opts.perCategory) break;
      try {
        const full = (await a.getProduct?.(ctx, c.externalId)) ?? c;
        if (!full || usd(full) > opts.maxPriceUsd || usd(full) <= 0) continue; // re-check the live price
        const res = await importProduct(supplier, { ...full, salesVolume: full.salesVolume ?? c.salesVolume }, { publish: !!opts.publish, categoryId: cat.id, byUserId: opts.userId ?? null, source: "import.byCategory" });
        if (!res.created) continue;
        existing.add(c.externalId);
        titles.push(full.title);
      } catch (e) { if (errs.length < 3) errs.push(`استيراد ${c.externalId}: ${(e as Error).message}`); }
    }
    const note = titles.length >= opts.perCategory ? undefined
      : errs.length ? `خطأ: ${errs[0]}`.slice(0, 300)
      : !fetched ? "لم يُرجع المورد أي منتجات لهذا التصنيف"
      : `فُحص ${fetched} منتج، منها ${cheap} بسعر ≤ ${opts.maxPriceUsd}$`;
    results.push({ category: cat.nameAr, imported: titles.length, titles, note });
  }
  const total = results.reduce((s, r) => s + r.imported, 0);
  const msg = results.map((r) => `${r.category}: ${r.imported}${r.note ? ` (${r.note})` : ""}`).join(" · ");
  await db.syncLog.create({ data: { supplierId: supplier.id, type: "import", status: total ? "success" : "error", message: `استيراد حسب التصنيف (≤ ${opts.maxPriceUsd}$): ${total} منتج — ${msg}`.slice(0, 1000), stats: { total, results } as object, finishedAt: new Date() } });
  await notify("import", `تم استيراد ${total} منتج حسب التصنيف`, `${msg}${opts.publish ? "" : " — بانتظار مراجعتك في قسم المنتجات"}`, "/admin/products?status=PENDING_REVIEW");
  return { supplier: supplier.name, total, results };
}
