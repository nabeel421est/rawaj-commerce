import { crud } from "@/lib/crud";
import { adSpendSchema } from "@/lib/admin-schemas";
export const h = crud({ model: "adSpend", perm: "marketing.manage", schema: adSpendSchema, entity: "ad_spend", orderBy: { date: "desc" } });
