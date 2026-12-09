/**
 * Supplier adapter contract. To add a new supplier: create a file implementing SupplierAdapter
 * and register it in registry.ts. Nothing else in the system needs to change.
 */
export type CredentialField = { key: string; label: string; secret?: boolean; required?: boolean; help?: string };
export type ConfigField = { key: string; label: string; type?: "text" | "select" | "textarea" | "number"; options?: string[]; default?: string; help?: string };

export type Capability =
  | "searchKeyword" | "searchImage" | "searchCategory" | "getProduct" | "bestSellers"
  | "affiliateLinks" | "placeOrder" | "trackOrder" | "shippingQuote" | "feedImport";

export type NormalizedVariant = {
  externalId: string; sku?: string; options: Record<string, string>; image?: string; price?: number; stock?: number;
};

export type NormalizedProduct = {
  externalId: string;
  title: string;
  description?: string; // may contain HTML
  specs?: Record<string, string>;
  images: string[];
  videos?: string[];
  brand?: string;
  category?: string;
  price: number;
  listPrice?: number;
  currency: string;
  shippingCost?: number;
  deliveryDaysMin?: number;
  deliveryDaysMax?: number;
  stock?: number;
  inStock: boolean;
  rating?: number;
  ratingCount?: number;
  /** units sold as reported by the supplier's official API (not estimated) */
  salesVolume?: number;
  sellerName?: string;
  sellerRating?: number;
  commissionRate?: number;
  sourceUrl: string;
  affiliateUrl?: string;
  variants?: NormalizedVariant[];
  raw?: unknown;
};

export type SearchParams = { keyword?: string; categoryId?: string; imageUrl?: string; page?: number; pageSize?: number; country?: string; sort?: "relevance" | "price_asc" | "price_desc" | "orders"; /** supplier-specific product list (e.g. AliExpress DS feed name) */ feed?: string };
export type SearchResult = { items: NormalizedProduct[]; total?: number; page: number; hasMore: boolean };

export type OrderRequest = {
  orderNumber: string;
  shipping: { fullName: string; phone: string; country: string; province?: string; city: string; line1: string; line2?: string; postalCode?: string; email?: string };
  items: { externalProductId: string; externalVariantId?: string; sku?: string; quantity: number }[];
  shippingMethod?: string;
};
export type OrderResult = { externalOrderId: string; status: string; costUsd?: number; raw?: unknown };
export type TrackingResult = { status: string; trackingNumber?: string; trackingUrl?: string; carrier?: string; delivered?: boolean };

export type AdapterContext = {
  credentials: Record<string, string>;
  config: Record<string, string>;
  affiliateId?: string | null;
  /** Persists updated credentials (e.g. refreshed OAuth tokens). Provided by the platform for saved suppliers. */
  saveCredentials?(patch: Record<string, string>): Promise<void>;
};

export interface SupplierAdapter {
  key: string;
  name: string;
  /** Official API / program documentation used by this adapter */
  docsUrl: string;
  /** honest note on what access is required (approval, partner program...) */
  accessNote: string;
  defaultMode: "AFFILIATE" | "DROPSHIP" | "BOTH";
  capabilities: Capability[];
  credentialFields: CredentialField[];
  configFields?: ConfigField[];
  /** URL patterns this adapter recognizes (for "import by link") */
  matchUrl?(url: URL): string | null; // returns externalId or null

  testConnection(ctx: AdapterContext): Promise<{ ok: boolean; message: string; testEnvironment?: boolean }>;
  search?(ctx: AdapterContext, p: SearchParams): Promise<SearchResult>;
  getProduct?(ctx: AdapterContext, externalId: string): Promise<NormalizedProduct | null>;
  getProducts?(ctx: AdapterContext, externalIds: string[]): Promise<NormalizedProduct[]>;
  bestSellers?(ctx: AdapterContext, p: SearchParams): Promise<SearchResult>;
  /** supplier category tree (id + English name) */
  categories?(ctx: AdapterContext): Promise<{ id: string; name: string; parentId?: string }[]>;
  buildAffiliateUrl?(ctx: AdapterContext, sourceUrl: string, subId?: string): Promise<string> | string;
  placeOrder?(ctx: AdapterContext, o: OrderRequest): Promise<OrderResult>;
  trackOrder?(ctx: AdapterContext, externalOrderId: string): Promise<TrackingResult>;
  listCategories?(ctx: AdapterContext): Promise<{ id: string; name: string }[]>;
  /** OAuth (seller/buyer authorization) — adapters that need a user token implement these. */
  oauth?: {
    authorizeUrl(ctx: AdapterContext, redirectUri: string, state: string): string;
    exchangeCode(ctx: AdapterContext, code: string, redirectUri: string): Promise<Record<string, string>>;
    /** Human-readable token status for the admin page */
    status(ctx: AdapterContext): { connected: boolean; message: string };
  };
}

export class AdapterError extends Error {
  constructor(message: string, public retryable = false) { super(message); }
}
