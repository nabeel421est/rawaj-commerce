import { route, ok } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { rewriteProduct } from "@/lib/ai";
import { audit } from "@/lib/audit";
export const POST = route<{ params: Promise<{ id: string }> }>(async (_r, { params }) => {
  const u = await requirePermission("ai.run"); const { id } = await params;
  const copy = await rewriteProduct(id); await audit(u.id, "product.ai_rewrite", "product", id); return ok(copy);
}, { limit: 20 });
