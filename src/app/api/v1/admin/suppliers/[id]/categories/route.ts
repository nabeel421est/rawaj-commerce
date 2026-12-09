import { route, ok, fail } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { loadSupplier } from "@/lib/suppliers";
export const GET = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  await requirePermission("import.run"); const { adapter, ctx } = await loadSupplier((await params).id);
  if (!adapter.listCategories) return fail("هذا المورد لا يوفر قائمة فئات");
  return ok(await adapter.listCategories(ctx));
});
