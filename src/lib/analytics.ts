import { db } from "./db";
import { getRates } from "./currency";
import { convert } from "./money";

const PAID = ["PAID", "PROCESSING", "SENT_TO_SUPPLIER", "SHIPPED", "DELIVERED", "PARTIALLY_REFUNDED"] as const;

/** All dashboard KPIs computed from real database records. Amounts in USD. */
export async function dashboardMetrics(days = 30) {
  const since = new Date(Date.now() - days * 864e5);
  const rates = await getRates();
  const usd = (amount: number, cur: string) => { try { return convert(amount, cur, "USD", rates); } catch { return 0; } };

  const [orders, commissions, clicks, visitorsRows, productsCount, suppliersCount, adSpend, returns, items, ordersByCountry, allCommissions] = await Promise.all([
    db.order.findMany({ where: { createdAt: { gte: since }, status: { in: [...PAID] } }, select: { id: true, total: true, currency: true, fxRateToUsd: true, profitUsd: true, country: true } }),
    db.commission.findMany({ where: { occurredAt: { gte: since }, status: { not: "CANCELLED" } }, select: { amount: true, currency: true, status: true, supplierId: true, productId: true, country: true } }),
    db.affiliateClick.count({ where: { createdAt: { gte: since } } }),
    db.pageView.groupBy({ by: ["visitorId"], where: { createdAt: { gte: since } } }),
    db.product.count({ where: { status: "PUBLISHED" } }),
    db.supplier.count({ where: { isActive: true } }),
    db.adSpend.aggregate({ where: { date: { gte: since } }, _sum: { amountUsd: true, revenueUsd: true } }),
    db.returnRequest.count({ where: { createdAt: { gte: since } } }),
    db.orderItem.findMany({ where: { order: { createdAt: { gte: since }, status: { in: [...PAID] } } }, select: { productId: true, title: true, quantity: true, unitPrice: true, unitCostUsd: true, offerId: true, order: { select: { fxRateToUsd: true } } } }),
    db.order.groupBy({ by: ["country"], where: { createdAt: { gte: since }, status: { in: [...PAID] } }, _count: true }),
    db.commission.groupBy({ by: ["status", "currency"], _sum: { amount: true } }),
  ]);

  const sales = orders.reduce((s, o) => s + Number(o.total) / Number(o.fxRateToUsd), 0);
  const orderProfit = orders.reduce((s, o) => s + Number(o.profitUsd), 0);
  const commissionTotal = commissions.reduce((s, c) => s + usd(Number(c.amount), c.currency), 0);
  const confirmedCommission = commissions.filter((c) => c.status !== "PENDING").reduce((s, c) => s + usd(Number(c.amount), c.currency), 0);
  const spend = Number(adSpend._sum.amountUsd || 0);
  const visitors = visitorsRows.length;
  const netProfit = orderProfit + confirmedCommission - spend;
  const revenueForRoas = sales + commissionTotal;

  // Product profitability
  const byProduct = new Map<string, { title: string; profit: number; units: number }>();
  for (const i of items) {
    const rev = Number(i.unitPrice) / Number(i.order.fxRateToUsd);
    const e = byProduct.get(i.productId) || { title: i.title, profit: 0, units: 0 };
    e.profit += (rev - Number(i.unitCostUsd)) * i.quantity; e.units += i.quantity;
    byProduct.set(i.productId, e);
  }
  for (const c of commissions) if (c.productId) {
    const e = byProduct.get(c.productId) || { title: c.productId, profit: 0, units: 0 };
    e.profit += usd(Number(c.amount), c.currency);
    byProduct.set(c.productId, e);
  }
  const missingTitles = [...byProduct.entries()].filter(([id, v]) => v.title === id).map(([id]) => id);
  if (missingTitles.length) for (const p of await db.product.findMany({ where: { id: { in: missingTitles } }, select: { id: true, titleEn: true, titleAr: true } })) byProduct.get(p.id)!.title = p.titleAr || p.titleEn;

  // Supplier performance (dropship sales + commissions)
  const offerIds = [...new Set(items.map((i) => i.offerId))];
  const offerSup = new Map((await db.offer.findMany({ where: { id: { in: offerIds } }, select: { id: true, supplierId: true } })).map((o) => [o.id, o.supplierId]));
  const bySupplier = new Map<string, number>();
  for (const i of items) { const sid = offerSup.get(i.offerId); if (sid) bySupplier.set(sid, (bySupplier.get(sid) || 0) + (Number(i.unitPrice) / Number(i.order.fxRateToUsd)) * i.quantity); }
  for (const c of commissions) if (c.supplierId) bySupplier.set(c.supplierId, (bySupplier.get(c.supplierId) || 0) + usd(Number(c.amount), c.currency));
  const supNames = new Map((await db.supplier.findMany({ where: { id: { in: [...bySupplier.keys()] } }, select: { id: true, name: true } })).map((s) => [s.id, s.name]));

  const countrySales = new Map<string, number>();
  for (const o of orders) countrySales.set(o.country, (countrySales.get(o.country) || 0) + Number(o.total) / Number(o.fxRateToUsd));
  for (const c of commissions) if (c.country) countrySales.set(c.country, (countrySales.get(c.country) || 0) + usd(Number(c.amount), c.currency));

  const sumStatus = (st: string) => allCommissions.filter((g) => g.status === st).reduce((s, g) => s + usd(Number(g._sum.amount || 0), g.currency), 0);

  return {
    days, sales, commissions: commissionTotal, netProfit, orders: orders.length, products: productsCount, suppliers: suppliersCount,
    visitors, conversionRate: visitors ? (orders.length / visitors) * 100 : 0, affiliateClicks: clicks,
    affiliateCtr: visitors ? (clicks / visitors) * 100 : 0,
    adSpend: spend, roi: spend ? (netProfit / spend) * 100 : null, roas: spend ? revenueForRoas / spend : null,
    returns, commissionsDue: sumStatus("CONFIRMED") + sumStatus("PENDING"), commissionsPending: sumStatus("PENDING"), commissionsCollected: sumStatus("PAID"),
    topProducts: [...byProduct.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.profit - a.profit).slice(0, 10),
    topSuppliers: [...bySupplier.entries()].map(([id, v]) => ({ id, name: supNames.get(id) || id, revenue: v })).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    salesByCountry: [...countrySales.entries()].map(([country, v]) => ({ country, revenue: v, orders: ordersByCountry.find((x) => x.country === country)?._count ?? 0 })).sort((a, b) => b.revenue - a.revenue),
  };
}
export type DashboardMetrics = Awaited<ReturnType<typeof dashboardMetrics>>;

/** Daily series for charts */
export async function dailySeries(days = 30) {
  const since = new Date(Date.now() - days * 864e5);
  const rows = await db.$queryRaw<{ d: Date; sales: number; orders: number }[]>`
    SELECT date_trunc('day', "createdAt") AS d, SUM(total / "fxRateToUsd")::float AS sales, COUNT(*)::int AS orders
    FROM "Order" WHERE "createdAt" >= ${since} AND status IN ('PAID','PROCESSING','SENT_TO_SUPPLIER','SHIPPED','DELIVERED','PARTIALLY_REFUNDED')
    GROUP BY 1 ORDER BY 1`;
  const clicks = await db.$queryRaw<{ d: Date; n: number }[]>`SELECT date_trunc('day', "createdAt") AS d, COUNT(*)::int AS n FROM "AffiliateClick" WHERE "createdAt" >= ${since} GROUP BY 1`;
  const out: { date: string; sales: number; orders: number; clicks: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    const r = rows.find((x) => x.d.toISOString().slice(0, 10) === day);
    const c = clicks.find((x) => x.d.toISOString().slice(0, 10) === day);
    out.push({ date: day, sales: r?.sales ?? 0, orders: r?.orders ?? 0, clicks: c?.n ?? 0 });
  }
  return out;
}
