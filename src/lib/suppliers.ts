import type { Supplier } from "@prisma/client";
import { db } from "./db";
import { decryptJson, encryptJson } from "./crypto";
import { getAdapter } from "@/adapters/registry";
import type { AdapterContext } from "@/adapters/types";

export function contextFor(s: Supplier): AdapterContext {
  const credentials = decryptJson<Record<string, string>>(s.credentialsEnc) ?? {};
  return {
    credentials,
    config: (s.config as Record<string, string>) ?? {},
    affiliateId: s.affiliateId,
    async saveCredentials(patch) {
      // re-read so concurrent edits by an admin are not overwritten
      const fresh = await db.supplier.findUnique({ where: { id: s.id }, select: { credentialsEnc: true } });
      const merged = { ...(decryptJson<Record<string, string>>(fresh?.credentialsEnc) ?? {}), ...patch };
      await db.supplier.update({ where: { id: s.id }, data: { credentialsEnc: encryptJson(merged) } });
      Object.assign(credentials, patch);
    },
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
    await db.supplier.update({ where: { id }, data: { status: "CONNECTED", statusMessage: r.message, ...(r.testEnvironment != null && supplier.adapter !== "sandbox" ? { isDemo: r.testEnvironment } : {}) } });
    await db.syncLog.create({ data: { supplierId: id, type: "test", status: "success", message: r.message, startedAt: started, finishedAt: new Date() } });
    return r;
  } catch (e) {
    const msg = (e as Error).message;
    await db.supplier.update({ where: { id }, data: { status: supplier.credentialsEnc || adapter.credentialFields.length === 0 ? "ERROR" : "NOT_CONFIGURED", statusMessage: msg } });
    await db.syncLog.create({ data: { supplierId: id, type: "test", status: "error", message: msg, startedAt: started, finishedAt: new Date() } });
    return { ok: false, message: msg };
  }
}
