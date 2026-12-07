import { db } from "./db";
import { syncSupplier, checkLinks, processPriceAlerts } from "./sync";
import { refreshRates } from "./currency";
import { forwardToSuppliers, trackOpenOrders } from "./orders";
import { researchProducts, dailyReport, rewriteProduct, suggestPrices, syncTranslations } from "./ai";
import { importProduct } from "./importer";
import { contextFor } from "./suppliers";
import { getAdapter } from "@/adapters/registry";

/** Shared job runner used by the BullMQ worker and the cron HTTP endpoint. */
export async function runJob(name: string, data: Record<string, unknown> = {}): Promise<unknown> {
  switch (name) {
    case "sync.supplier": return syncSupplier(String(data.supplierId));
    case "sync.all": {
      const due = await db.supplier.findMany({ where: { isActive: true, status: "CONNECTED" } });
      const out: Record<string, unknown> = {};
      for (const s of due) {
        if (s.lastSyncAt && Date.now() - s.lastSyncAt.getTime() < s.syncIntervalMin * 6e4) continue;
        try { out[s.name] = await syncSupplier(s.id); } catch (e) { out[s.name] = (e as Error).message; }
      }
      return out;
    }
    case "links.check": return checkLinks(Number(data.limit) || 200);
    case "alerts.price": return processPriceAlerts();
    case "fx.refresh": return refreshRates();
    case "order.forward": return forwardToSuppliers(String(data.orderId));
    case "order.track": return trackOpenOrders();
    case "ai.research": return researchProducts({ keywords: data.keywords as string[] | undefined, byUserId: data.userId as string | undefined });
    case "ai.dailyReport": { await suggestPrices().catch(() => 0); return dailyReport(); }
    case "ai.radar": case "ai.opportunities": case "ai.newArrivals": {
      const { getSettings } = await import("./settings");
      if (data.scheduled && !(await getSettings(["ai.agentsAuto"]))["ai.agentsAuto"]) return { skipped: true };
      const ag = await import("./ai-agents");
      return name === "ai.radar" ? ag.demandRadar() : name === "ai.opportunities" ? ag.opportunityHunter() : ag.newArrivalsWatch();
    }
    case "ai.discover": {
      const { getSettings } = await import("./settings");
      if (data.scheduled && !(await getSettings(["ai.autoDiscover"]))["ai.autoDiscover"]) return { skipped: true };
      const ag = await import("./ai-agents");
      return ag.autoDiscover({ keywords: data.keywords as string[] | undefined });
    }
    case "ai.rewrite": return rewriteProduct(String(data.productId));
    case "ai.translate": return syncTranslations(String(data.productId));
    case "import.byCategory": {
      const { importByCategory } = await import("./category-import");
      return importByCategory(data as unknown as Parameters<typeof importByCategory>[0]);
    }
    case "import.bulk": {
      const s = await db.supplier.findUniqueOrThrow({ where: { id: String(data.supplierId) } });
      const a = getAdapter(s.adapter); const ctx = contextFor(s);
      const ids = (data.externalIds as string[]) || [];
      let ok = 0, failed = 0;
      const items = a.getProducts ? await a.getProducts(ctx, ids) : [];
      for (const id of ids) {
        try {
          const p = items.find((x) => x.externalId === id) ?? (await a.getProduct?.(ctx, id));
          if (!p) { failed++; continue; }
          await importProduct(s, p, { publish: !!data.publish, categoryId: data.categoryId as string | undefined }); ok++;
        } catch { failed++; }
      }
      await db.syncLog.create({ data: { supplierId: s.id, type: "import", status: failed ? (ok ? "partial" : "error") : "success", message: `استيراد دفعة: ${ok} نجح، ${failed} فشل`, stats: { ok, failed }, finishedAt: new Date() } });
      return { ok, failed };
    }
    default: throw new Error(`Unknown job ${name}`);
  }
}
