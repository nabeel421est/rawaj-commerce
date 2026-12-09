import { db } from "./db";
import type { Prisma } from "@prisma/client";

export async function audit(userId: string | null | undefined, action: string, entity?: string, entityId?: string, details?: Prisma.InputJsonValue, ip?: string | null) {
  try {
    await db.auditLog.create({ data: { userId: userId ?? null, action, entity, entityId, details, ip: ip ?? undefined } });
  } catch (e) {
    console.error("[audit] failed", e);
  }
}
