import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { contextFor } from "./suppliers";
import { getSettings } from "./settings";
import { getAdapter } from "@/adapters/registry";
import type { NormalizedProduct } from "@/adapters/types";
import { sendMail } from "./mail";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sync all offers of one supplier: prices, stock, shipping, availability, alerts, logs. */
export async function syncSupplier(supplierId: string) {
  const supplier = await db.supplier.findUniqueOrThrow({ where: { id: supplierId } });
  const log = await db.syncLog.create({ data: { supplierId, type: "sync", status: "running" } });
  const stats = { checked: 0, updated: 0, priceChanges: 0, outOfStock: 0, backInStock: 0, missing: 0, errors: 0 };
  const errors: string[] = [];
  try {
    if (!supplier.isActive || supplier.status !== "CONNECTED") throw new Error("المورد غير مفعّل أو غير متصل");
    const adapter = getAdapter(supplier.adapter);
    const ctx = contextFor(supplier);
    const cfg = await getSettings(["sync.priceChangeAlertPercent", "sync.autoHideOutOfStock"]);
    const offers = await db.offer.findMany({ where: { supplierId }, select: { id: true, externalId: true, productId: true, supplierPrice: true, inStock: true, currency: true } });
    const delay = Math.ceil(60_000 / Math.max(1, supplier.rateLimitPerMin));

    const fetchMany = async (ids: string[]): Promise<Map<string, NormalizedProduct | null>> => {
      const m = new Map<string, NormalizedProduct | null>();
      if (adapter.getProducts) {
        const res = await adapter.getProducts(ctx, ids);
        for (const id of ids) m.set(id, res.find((r) => r.externalId === id) ?? null);
      } else if (adapter.getProduct) {
        for (const id of ids) { try { m.set(id, await adapter.getProduct(ctx, id)); } catch (e) { errors.push(`${id}: ${(e as Error).message}`); stats.errors++; } await sleep(delay); }
      }
      return m;
    };

    const batch = adapter.getProducts ? 20 : 1;
    for (let i = 0; i < offers.length; i += batch) {
      const chunk = offers.slice(i, i + batch);
      let fresh: Map<string, NormalizedProduct | null>;
      try { fresh = await fetchMany(chunk.map((c) => c.externalId)); } catch (e) { errors.push((e as Error).message); stats.errors++; await sleep(delay * 3); continue; }
      for (const o of chunk) {
        stats.checked++;
        if (!fresh.has(o.externalId)) continue;
        const p = fresh.get(o.externalId);
        if (!p) {
          stats.missing++;
          await db.offer.update({ where: { id: o.id }, data: { inStock: false, linkStatus: "broken", lastCheckedAt: new Date() } });
          await notify("broken_link", `منتج لم يعد متوفراً لدى ${supplier.name}`, o.externalId, `/admin/products?offer=${o.id}`);
          continue;
        }
        const old = Number(o.supplierPrice);
        const changed = Math.abs(p.price - old) > 0.001;
        await db.offer.update({ where: { id: o.id }, data: {
          supplierPrice: p.price, supplierListPrice: p.listPrice, shippingCost: p.shippingCost, stock: p.stock, inStock: p.inStock,
          deliveryDaysMin: p.deliveryDaysMin ?? undefined, deliveryDaysMax: p.deliveryDaysMax ?? undefined, affiliateUrl: p.affiliateUrl ?? undefined,
          linkStatus: "ok", lastCheckedAt: new Date(), rawData: (p.raw ?? undefined) as Prisma.InputJsonValue | undefined,
        } });
        stats.updated++;
        if (changed) {
          stats.priceChanges++;
          await db.priceHistory.create({ data: { offerId: o.id, price: p.price, currency: p.currency } });
          const pct = old ? ((p.price - old) / old) * 100 : 100;
          if (Math.abs(pct) >= Number(cfg["sync.priceChangeAlertPercent"])) {
            await notify("price_change", `تغير سعر المورد ${pct > 0 ? "▲" : "▼"} ${pct.toFixed(1)}%`, `${p.title}: ${old} → ${p.price} ${p.currency}`, `/admin/products/${o.productId}`);
          }
        }
        if (o.inStock && !p.inStock) stats.outOfStock++;
        if (!o.inStock && p.inStock) stats.backInStock++;
      }
    }
    if (cfg["sync.autoHideOutOfStock"]) await reconcileVisibility(supplierId);
    await processPriceAlerts();
    const status = stats.errors ? (stats.updated ? "partial" : "error") : "success";
    await db.syncLog.update({ where: { id: log.id }, data: { status, finishedAt: new Date(), stats, message: errors.slice(0, 20).join("\n") || null } });
    await db.supplier.update({ where: { id: supplierId }, data: { lastSyncAt: new Date(), ...(status === "error" ? { status: "ERROR", statusMessage: errors[0] } : {}) } });
    if (status === "error") await notify("sync_error", `فشل مزامنة ${supplier.name}`, errors[0], `/admin/suppliers/${supplierId}`);
    return { status, stats };
  } catch (e) {
    await db.syncLog.update({ where: { id: log.id }, data: { status: "error", finishedAt: new Date(), message: (e as Error).message, stats } });
    throw e;
  }
}

/** Hide published products with no purchasable offer; restore auto-hidden ones that came back. */
export async function reconcileVisibility(supplierId?: string) {
  const where = supplierId ? { offers: { some: { supplierId } } } : {};
  const hidden = await db.product.updateMany({ where: { ...where, status: "PUBLISHED", offers: { none: { inStock: true, isActive: true, linkStatus: { not: "broken" } } } }, data: { status: "HIDDEN" } });
  const restored = await db.product.updateMany({ where: { ...where, status: "HIDDEN", offers: { some: { inStock: true, isActive: true, linkStatus: "ok" } } }, data: { status: "PUBLISHED" } });
  return { hidden: hidden.count, restored: restored.count };
}

/** Broken link detection: HEAD/GET each offer URL. */
export async function checkLinks(limit = 200) {
  const offers = await db.offer.findMany({ where: { isActive: true, supplier: { isDemo: false } }, orderBy: { lastCheckedAt: { sort: "asc", nulls: "first" } }, take: limit, select: { id: true, sourceUrl: true, affiliateUrl: true, productId: true } });
  let broken = 0;
  for (const o of offers) {
    const url = o.affiliateUrl || o.sourceUrl;
    let status = "ok";
    try {
      let r = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(15000) });
      if (r.status === 405 || r.status === 403) r = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000) });
      if (r.status === 404 || r.status === 410) status = "broken";
      else if (r.status >= 400) status = "unknown"; // anti-bot pages etc. — do not hide on uncertainty
    } catch { status = "unknown"; }
    if (status === "broken") { broken++; await notify("broken_link", "رابط منتج معطل", url, `/admin/products/${o.productId}`); }
    await db.offer.update({ where: { id: o.id }, data: { linkStatus: status, lastCheckedAt: new Date() } });
    await sleep(500);
  }
  await db.syncLog.create({ data: { type: "link_check", status: "success", message: `فحص ${offers.length} رابط، معطل: ${broken}`, finishedAt: new Date() } });
  return { checked: offers.length, broken };
}

/** Customer price-drop alerts (compares best USD-converted price against target). */
export async function processPriceAlerts() {
  const { pricingContext, priceOffer } = await import("./catalog");
  const pc = await pricingContext();
  const alerts = await db.priceAlert.findMany({ where: { isActive: true }, include: { product: { include: { offers: { where: { isActive: true, inStock: true }, include: { supplier: { select: { name: true, isDemo: true } } } } } } }, take: 1000 });
  let sent = 0;
  for (const a of alerts) {
    const prices = a.product.offers.map((o) => priceOffer(o, a.product.categoryId, a.currency, pc).total);
    if (!prices.length) continue;
    const best = Math.min(...prices);
    const target = a.targetPrice ? Number(a.targetPrice) : a.lastPrice ? Number(a.lastPrice) * 0.999 : null;
    if (target != null && best <= target && (!a.notifiedAt || Date.now() - a.notifiedAt.getTime() > 864e5)) {
      const url = `${process.env.APP_URL}/ar/p/${a.product.slug}`;
      await sendMail(a.email, `انخفض سعر ${a.product.titleAr || a.product.titleEn}`, `<p>السعر الآن ${best} ${a.currency}.</p><p><a href="${url}">عرض المنتج</a></p>`);
      await db.priceAlert.update({ where: { id: a.id }, data: { notifiedAt: new Date(), lastPrice: best } });
      sent++;
    } else if (!a.lastPrice) await db.priceAlert.update({ where: { id: a.id }, data: { lastPrice: best } });
  }
  return sent;
}

export async function notify(type: string, title: string, body?: string | null, link?: string) {
  await db.notification.create({ data: { type, title, body: body ?? undefined, link } });
}
