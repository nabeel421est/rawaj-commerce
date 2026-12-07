import type { Prisma, Supplier } from "@prisma/client";
import { db } from "./db";
import { dedupeKey, slugify, similarity } from "./text";
import { getSetting } from "./settings";
import type { NormalizedProduct } from "@/adapters/types";
import { normalizeSupplierDescription } from "./supplier-description";

export type ImportOptions = { categoryId?: string | null; publish?: boolean; byUserId?: string | null; source?: string };
export type ImportOutcome = { productId: string; offerId: string; created: boolean; duplicateOf?: string; status: string };

async function uniqueSlug(base: string) {
  const slug = slugify(base);
  for (let i = 0; i < 50; i++) {
    const s = i ? `${slug}-${i + 1}` : slug;
    if (!(await db.product.findUnique({ where: { slug: s }, select: { id: true } }))) return s;
  }
  return `${slug}-${Date.now().toString(36)}`;
}

async function matchCategory(name?: string) {
  if (!name) return null;
  const leaf = name.split(/>|\//).map((s) => s.trim()).filter(Boolean);
  for (const part of [...leaf].reverse()) {
    const c = await db.category.findFirst({ where: { OR: [{ nameEn: { equals: part, mode: "insensitive" } }, { slug: slugify(part) }] }, select: { id: true } });
    if (c) return c.id;
  }
  return null;
}

/**
 * Upserts one supplier listing. If an offer already exists it is refreshed.
 * If another supplier already sells a near-identical product, the new offer is attached to that
 * product (→ price comparison) instead of creating a duplicate.
 */
export async function importProduct(supplier: Supplier, p: NormalizedProduct, opts: ImportOptions = {}): Promise<ImportOutcome> {
  if (supplier.blockedKeywords.some((k) => k && p.title.toLowerCase().includes(k.toLowerCase()))) throw new Error("المنتج يحتوي كلمة محظورة لهذا المورد");
  const existing = await db.offer.findUnique({ where: { supplierId_externalId: { supplierId: supplier.id, externalId: p.externalId } } });
  const offerType = supplier.mode === "DROPSHIP" ? "DROPSHIP" : supplier.mode === "AFFILIATE" ? "AFFILIATE" : (p.variants?.length || supplier.adapter === "cjdropshipping" ? "DROPSHIP" : "AFFILIATE");
  const offerData = {
    sourceUrl: p.sourceUrl, affiliateUrl: p.affiliateUrl, currency: p.currency, supplierPrice: p.price, supplierListPrice: p.listPrice,
    shippingCost: p.shippingCost, deliveryDaysMin: p.deliveryDaysMin ?? supplier.deliveryDaysMin, deliveryDaysMax: p.deliveryDaysMax ?? supplier.deliveryDaysMax,
    stock: p.stock, inStock: p.inStock, commissionRate: p.commissionRate ?? supplier.commissionRate, sellerName: p.sellerName, sellerRating: p.sellerRating,
    rawData: (p.raw ?? undefined) as Prisma.InputJsonValue | undefined, lastCheckedAt: new Date(),
  };

  if (existing) {
    await db.offer.update({ where: { id: existing.id }, data: offerData });
    return { productId: existing.productId, offerId: existing.id, created: false, status: "updated" };
  }

  const key = dedupeKey(p.title);
  let productId: string | null = null;
  let duplicateOf: string | undefined;
  if (key) {
    const candidates = await db.product.findMany({ where: { dedupeKey: { not: null }, OR: key.split(" ").slice(0, 3).map((t) => ({ dedupeKey: { contains: t } })) }, select: { id: true, dedupeKey: true }, take: 50 });
    const best = candidates.map((c) => ({ id: c.id, s: similarity(key, c.dedupeKey!) })).sort((a, b) => b.s - a.s)[0];
    if (best && best.s >= 0.8) { productId = best.id; duplicateOf = best.id; }
  }

  const autoPublish = opts.publish ?? false;
  if (!productId) {
    const categoryId = opts.categoryId ?? (await matchCategory(p.category));
    const product = await db.product.create({
      data: {
        slug: await uniqueSlug(p.title.replace(/^\[DEMO\]\s*/, "")), titleEn: p.title, originalDescription: p.description, descriptionEn: normalizeSupplierDescription(p.description) || null,
        specs: p.specs as Prisma.InputJsonValue | undefined, images: p.images.slice(0, 12), videos: p.videos ?? [], brand: p.brand, categoryId,
        status: autoPublish ? "PUBLISHED" : "PENDING_REVIEW", isDemo: supplier.isDemo, dedupeKey: key,
        ratingAvg: p.rating, ratingCount: p.ratingCount ?? 0, countries: supplier.countries,
      },
    });
    productId = product.id;
    await queueTranslation(productId);
  }

  const offer = await db.offer.create({ data: { ...offerData, productId, supplierId: supplier.id, externalId: p.externalId, type: offerType } });
  await db.priceHistory.create({ data: { offerId: offer.id, price: p.price, currency: p.currency } });
  if (p.variants?.length) {
    await db.variant.createMany({ data: p.variants.slice(0, 100).map((v) => ({ productId: productId!, offerId: offer.id, externalId: v.externalId, sku: v.sku, options: v.options, image: v.image, supplierPrice: v.price, stock: v.stock })) });
  }
  return { productId, offerId: offer.id, created: !duplicateOf, duplicateOf, status: duplicateOf ? "merged" : autoPublish ? "published" : "pending_review" };
}

/** Arabic copy is produced automatically after import (background job; inline when Redis is absent). */
async function queueTranslation(productId: string) {
  const { translationEnabled } = await import("./translate");
  if (!translationEnabled()) return;
  try {
    const { enqueue } = await import("./queue");
    if (await enqueue("ai.translate", { productId })) return;
    const { syncTranslations } = await import("./ai");
    await syncTranslations(productId);
  } catch { /* translation is best-effort; the product stays importable */ }
}

export async function defaultPublish() { return !!(await getSetting("ai.autoPublish")); }
