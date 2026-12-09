import { db } from "./db";
import type { Table } from "./exporter";

/** Report datasets used by CSV / Excel / PDF exports. */
export async function reportTable(type: string, from: Date, to: Date): Promise<Table> {
  const range = { gte: from, lte: to };
  switch (type) {
    case "orders": {
      const rows = await db.order.findMany({ where: { createdAt: range }, orderBy: { createdAt: "desc" } });
      return { name: "Orders", columns: [{ key: "number", header: "رقم الطلب" }, { key: "createdAt", header: "التاريخ" }, { key: "status", header: "الحالة" }, { key: "country", header: "الدولة" }, { key: "currency", header: "العملة" }, { key: "total", header: "الإجمالي" }, { key: "tax", header: "الضريبة" }, { key: "totalUsd", header: "الإجمالي USD" }, { key: "costUsd", header: "التكلفة USD" }, { key: "profitUsd", header: "الربح USD" }],
        rows: rows.map((o) => ({ number: o.number, createdAt: o.createdAt.toISOString().slice(0, 16).replace("T", " "), status: o.status, country: o.country, currency: o.currency, total: Number(o.total), tax: Number(o.taxTotal), totalUsd: +(Number(o.total) / Number(o.fxRateToUsd)).toFixed(2), costUsd: Number(o.costTotalUsd), profitUsd: Number(o.profitUsd) })) };
    }
    case "commissions": {
      const rows = await db.commission.findMany({ where: { occurredAt: range }, orderBy: { occurredAt: "desc" } });
      return { name: "Commissions", columns: [{ key: "network", header: "الشبكة" }, { key: "externalId", header: "رقم العملية" }, { key: "occurredAt", header: "التاريخ" }, { key: "status", header: "الحالة" }, { key: "country", header: "الدولة" }, { key: "orderAmount", header: "قيمة البيع" }, { key: "amount", header: "العمولة" }, { key: "currency", header: "العملة" }],
        rows: rows.map((c) => ({ ...c, occurredAt: c.occurredAt.toISOString().slice(0, 10), orderAmount: Number(c.orderAmount), amount: Number(c.amount) })) };
    }
    case "clicks": {
      const rows = await db.$queryRaw<{ day: string; supplier: string | null; clicks: number }[]>`SELECT to_char(c."createdAt",'YYYY-MM-DD') AS day, s.name AS supplier, COUNT(*)::int AS clicks FROM "AffiliateClick" c LEFT JOIN "Supplier" s ON s.id=c."supplierId" WHERE c."createdAt" BETWEEN ${from} AND ${to} GROUP BY 1,2 ORDER BY 1 DESC`;
      return { name: "Clicks", columns: [{ key: "day", header: "اليوم" }, { key: "supplier", header: "المورد" }, { key: "clicks", header: "النقرات" }], rows };
    }
    case "products": {
      const rows = await db.product.findMany({ include: { offers: { include: { supplier: { select: { name: true } } } }, category: true }, take: 10000 });
      return { name: "Products", columns: [{ key: "title", header: "المنتج" }, { key: "status", header: "الحالة" }, { key: "category", header: "الفئة" }, { key: "suppliers", header: "الموردون" }, { key: "minCost", header: "أقل تكلفة" }, { key: "sales", header: "المبيعات" }, { key: "views", header: "المشاهدات" }, { key: "demo", header: "تجريبي" }],
        rows: rows.map((p) => ({ title: p.titleAr || p.titleEn, status: p.status, category: p.category?.nameAr || "", suppliers: p.offers.map((o) => o.supplier.name).join(" | "), minCost: p.offers.length ? Math.min(...p.offers.map((o) => Number(o.supplierPrice))) : "", sales: p.salesCount, views: p.viewCount, demo: p.isDemo ? "نعم" : "" })) };
    }
    case "adspend": {
      const rows = await db.adSpend.findMany({ where: { date: range }, include: { campaign: { select: { name: true } } }, orderBy: { date: "desc" } });
      return { name: "Ad spend", columns: [{ key: "date", header: "التاريخ" }, { key: "channel", header: "القناة" }, { key: "campaign", header: "الحملة" }, { key: "amountUsd", header: "الإنفاق USD" }, { key: "clicks", header: "النقرات" }, { key: "conversions", header: "التحويلات" }, { key: "revenueUsd", header: "الإيراد USD" }, { key: "roas", header: "ROAS" }],
        rows: rows.map((r) => ({ date: r.date.toISOString().slice(0, 10), channel: r.channel, campaign: r.campaign?.name || "", amountUsd: Number(r.amountUsd), clicks: r.clicks, conversions: r.conversions, revenueUsd: Number(r.revenueUsd || 0), roas: Number(r.amountUsd) ? +(Number(r.revenueUsd || 0) / Number(r.amountUsd)).toFixed(2) : "" })) };
    }
    case "returns": {
      const rows = await db.returnRequest.findMany({ where: { createdAt: range }, include: { order: { select: { number: true, currency: true } } } });
      return { name: "Returns", columns: [{ key: "order", header: "الطلب" }, { key: "createdAt", header: "التاريخ" }, { key: "reason", header: "السبب" }, { key: "status", header: "الحالة" }, { key: "refundAmount", header: "المبلغ المسترد" }],
        rows: rows.map((r) => ({ order: r.order.number, createdAt: r.createdAt.toISOString().slice(0, 10), reason: r.reason, status: r.status, refundAmount: r.refundAmount ? `${r.refundAmount} ${r.order.currency}` : "" })) };
    }
    case "subscribers": {
      const rows = await db.newsletterSubscriber.findMany({ where: { consent: true }, orderBy: { createdAt: "desc" } });
      return { name: "Subscribers", columns: [{ key: "email", header: "البريد" }, { key: "locale", header: "اللغة" }, { key: "createdAt", header: "تاريخ الاشتراك" }], rows: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString().slice(0, 10) })) };
    }
    default: throw new Error("نوع تقرير غير معروف");
  }
}
export const REPORT_TYPES = [["orders", "الطلبات والأرباح"], ["commissions", "العمولات"], ["clicks", "نقرات العمولة"], ["products", "المنتجات"], ["adspend", "الإنفاق الإعلاني"], ["returns", "المرتجعات"], ["subscribers", "مشتركو النشرة البريدية"]] as const;
