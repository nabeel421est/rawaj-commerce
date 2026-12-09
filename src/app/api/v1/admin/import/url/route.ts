import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { importByUrl } from "@/lib/import-url";

export const POST = route(async (req) => {
  const u = await requirePermission("import.run");
  const b = await body(req, z.object({ url: z.string().trim().min(8).max(2000), publish: z.boolean().default(false), categoryId: z.string().nullable().optional(), rewrite: z.boolean().default(true) }));
  try {
    const r = await importByUrl(b.url, { ...b, userId: u.id });
    await audit(u.id, "product.import_url", "product", r.productId, { url: b.url });
    return ok(r);
  } catch (e) { return fail((e as Error).message); }
}, { limit: 30 });
