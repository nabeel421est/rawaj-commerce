import { crud } from "@/lib/crud";
import { currencySchema } from "@/lib/admin-schemas";
export const h = crud({ model: "currency", perm: "settings.manage", schema: currencySchema, entity: "currency", idField: "code" });
