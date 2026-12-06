import { route, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { testSupplier } from "@/lib/suppliers";
import { audit } from "@/lib/audit";
export const POST = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  const u = await requirePermission("suppliers.manage"); const { id } = await params;
  const r = await testSupplier(id); await audit(u.id, "supplier.test", "supplier", id, r); return ok(r);
}, { limit: 20 });
