import type { Supplier } from "@prisma/client";
import { db } from "./db";
import { decryptJson } from "./crypto";
import { getAdapter } from "@/adapters/registry";
import type { AdapterContext } from "@/adapters/types";

export function contextFor(s: Supplier): AdapterContext {
  return {
    credentials: decryptJson<Record<string, string>>(s.credentialsEnc) ?? {},
    config: (s.config as Record<string, string>) ?? {},
    affiliateId: s.affiliateId,
  };
}

export async function loadSupplier(id: string) {
  const s = await db.supplier.findUnique({ where: { id } });
  if (!s) throw new Error("المورد غير موجود");
  return { supplier: s, adapter: getAdapter(s.adapter), ctx: contextFor(s) };
}

/** Throws a clear error rather than pretending a supplier is connected. */
export function assertUsable(s: Supplier) {
  if (!s.isActive) throw new Error(`المورد "${s.name}" غير مفعّل`);
  if (s.status === "NOT_CONFIGURED") throw new Error(`المورد "${s.name}" غير مربوط بعد — أدخل بيانات API واختبر الاتصال`);
}

export async function testSupplier(id: string) {
  const { supplier, adapter, ctx } = await loadSupplier(id);
  const started = new Date();
  try {
    const r = await adapter.testConnection(ctx);
    await db.supplier.update({ where: { id }, data: { status: "CONNECTED", statusMessage: r.message } });
    await db.syncLog.create({ data: { supplierId: id, type: "test", status: "success", message: r.message, startedAt: started, finishedAt: new Date() } });
    return r;
  } catch (e) {
    const msg = (e as Error).message;
    await db.supplier.update({ where: { id }, data: { status: supplier.credentialsEnc || adapter.credentialFields.length === 0 ? "ERROR" : "NOT_CONFIGURED", statusMessage: msg } });
    await db.syncLog.create({ data: { supplierId: id, type: "test", status: "error", message: msg, startedAt: started, finishedAt: new Date() } });
    return { ok: false, message: msg };
  }
}
