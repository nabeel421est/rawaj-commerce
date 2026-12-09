import { crud } from "@/lib/crud";
import { categorySchema } from "@/lib/admin-schemas";
export const h = crud({ model: "category", perm: "products.manage", schema: categorySchema, entity: "category", orderBy: { sortOrder: "asc" } });
