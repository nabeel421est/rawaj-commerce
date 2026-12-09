import { crud } from "@/lib/crud";
import { couponSchema } from "@/lib/admin-schemas";
export const h = crud({ model: "coupon", perm: "marketing.manage", schema: couponSchema, entity: "coupon" });
