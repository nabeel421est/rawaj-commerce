import { crud } from "@/lib/crud";
import { reviewSchema } from "@/lib/admin-schemas";
export const h = crud({ model: "review", perm: "products.manage", schema: reviewSchema, entity: "review", orderBy: { createdAt: "desc" } });
