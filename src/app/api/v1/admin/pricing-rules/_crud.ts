import { crud } from "@/lib/crud";
import { pricingRuleSchema } from "@/lib/admin-schemas";
export const h = crud({ model: "pricingRule", perm: "settings.manage", schema: pricingRuleSchema, entity: "pricing_rule", orderBy: { priority: "desc" } });
