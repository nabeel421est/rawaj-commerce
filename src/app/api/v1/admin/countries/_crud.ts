import { crud } from "@/lib/crud";
import { countrySchema } from "@/lib/admin-schemas";
export const h = crud({ model: "country", perm: "settings.manage", schema: countrySchema, entity: "country", idField: "code" });
