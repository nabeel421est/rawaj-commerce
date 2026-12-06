import { route, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { enqueue } from "@/lib/queue";
import { syncSupplier } from "@/lib/sync";
export const POST = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  await requirePermission("suppliers.manage"); const { id } = await params;
  if (await enqueue("sync.supplier", { supplierId: id }, { jobId: `sync-${id}-${Math.floor(Date.now() / 60000)}` })) return ok({ queued: true });
  return ok({ queued: false, result: await syncSupplier(id) });
}, { limit: 10 });
