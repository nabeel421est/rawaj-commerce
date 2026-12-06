import { z } from "zod";

const dec = z.coerce.number();
export const couponSchema = z.object({ code: z.string().min(2).max(40).transform((s) => s.toUpperCase().trim()), type: z.enum(["percent", "fixed", "free_shipping"]), value: dec.min(0), currency: z.string().length(3).nullable().optional(),
  minSubtotal: dec.nullable().optional(), maxUses: z.coerce.number().int().nullable().optional(), startsAt: z.coerce.date().nullable().optional(), endsAt: z.coerce.date().nullable().optional(), isActive: z.boolean().default(true) });
export const pricingRuleSchema = z.object({ name: z.string().min(1), priority: z.coerce.number().int().default(0), supplierId: z.string().nullable().optional(), categoryId: z.string().nullable().optional(), minCost: dec.nullable().optional(), maxCost: dec.nullable().optional(),
  marginType: z.enum(["percent", "fixed"]), marginValue: dec, roundTo: dec.nullable().optional(), isActive: z.boolean().default(true) });
export const categorySchema = z.object({ slug: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/), nameAr: z.string().min(1), nameEn: z.string().min(1), icon: z.string().max(8).nullable().optional(), parentId: z.string().nullable().optional(), sortOrder: z.coerce.number().int().default(0) });
export const currencySchema = z.object({ code: z.string().length(3), nameAr: z.string(), nameEn: z.string(), symbol: z.string(), decimals: z.coerce.number().int().min(0).max(3), rateToUsd: dec.positive(), isActive: z.boolean() });
export const countrySchema = z.object({ code: z.string().length(2), nameAr: z.string(), nameEn: z.string(), currency: z.string().length(3), vatRate: dec.min(0).max(50), pricesIncludeTax: z.boolean(), isActive: z.boolean(), shippingEnabled: z.boolean() });
export const legalSchema = z.object({ slug: z.string(), locale: z.string(), title: z.string().min(1), content: z.string().max(100000) });
export const reviewSchema = z.object({ isApproved: z.boolean(), authorName: z.string().optional(), body: z.string().optional() });
export const adSpendSchema = z.object({ campaignId: z.string().nullable().optional(), channel: z.string().min(1), date: z.coerce.date(), amountUsd: dec.min(0), impressions: z.coerce.number().int().nullable().optional(), clicks: z.coerce.number().int().nullable().optional(), conversions: z.coerce.number().int().nullable().optional(), revenueUsd: dec.nullable().optional() });
export const campaignSchema = z.object({ name: z.string().min(1), channel: z.enum(["meta", "tiktok", "google", "snapchat", "email", "whatsapp", "push"]), objective: z.string().optional(), budgetDaily: dec.nullable().optional(), currency: z.string().length(3).default("USD"),
  audience: z.any().optional(), creative: z.any().optional(), productIds: z.array(z.string()).default([]), startsAt: z.coerce.date().nullable().optional(), endsAt: z.coerce.date().nullable().optional() });
