import { http, num, need } from "./http";
import { AdapterError, type SupplierAdapter, type AdapterContext, type NormalizedProduct } from "./types";

/**
 * Shopify store as a supplier through the official Storefront API (GraphQL).
 * Requires a Storefront access token granted by the store owner (e.g. a partner brand).
 * Docs: https://shopify.dev/docs/api/storefront
 */
const VERSION = "2025-10";

async function gql<T>(ctx: AdapterContext, query: string, variables: Record<string, unknown> = {}) {
  need(ctx, "storeDomain", "storefrontToken");
  const domain = ctx.credentials.storeDomain.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const r = await http<{ data?: T; errors?: { message: string }[] }>(`https://${domain}/api/${ctx.config.apiVersion || VERSION}/graphql.json`, {
    method: "POST", headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": ctx.credentials.storefrontToken }, body: JSON.stringify({ query, variables }),
  });
  if (r.errors?.length) throw new AdapterError(`Shopify: ${r.errors[0].message}`);
  return r.data as T;
}

const FIELDS = `id handle title descriptionHtml vendor productType onlineStoreUrl availableForSale totalInventory
  images(first: 10) { nodes { url } }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { maxVariantPrice { amount } }
  variants(first: 50) { nodes { id sku availableForSale quantityAvailable price { amount } image { url } selectedOptions { name value } } }`;

type SP = { id: string; handle: string; title: string; descriptionHtml: string; vendor: string; productType: string; onlineStoreUrl?: string; availableForSale: boolean; totalInventory?: number;
  images: { nodes: { url: string }[] }; priceRange: { minVariantPrice: { amount: string; currencyCode: string } }; compareAtPriceRange?: { maxVariantPrice: { amount: string } };
  variants: { nodes: { id: string; sku?: string; availableForSale: boolean; quantityAvailable?: number; price: { amount: string }; image?: { url: string }; selectedOptions: { name: string; value: string }[] }[] } };

function norm(ctx: AdapterContext, p: SP): NormalizedProduct {
  const domain = ctx.credentials.storeDomain.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return {
    externalId: p.id, title: p.title, description: p.descriptionHtml, brand: p.vendor, category: p.productType, images: p.images.nodes.map((i) => i.url),
    price: num(p.priceRange.minVariantPrice.amount) ?? 0, listPrice: num(p.compareAtPriceRange?.maxVariantPrice.amount) || undefined, currency: p.priceRange.minVariantPrice.currencyCode,
    stock: p.totalInventory ?? undefined, inStock: p.availableForSale, sellerName: p.vendor || domain,
    sourceUrl: p.onlineStoreUrl || `https://${domain}/products/${p.handle}`,
    variants: p.variants.nodes.map((v) => ({ externalId: v.id, sku: v.sku, price: num(v.price.amount), stock: v.quantityAvailable ?? (v.availableForSale ? undefined : 0), image: v.image?.url,
      options: Object.fromEntries(v.selectedOptions.filter((o) => o.name !== "Title").map((o) => [o.name, o.value])) })),
    raw: p,
  };
}

export const shopifyAdapter: SupplierAdapter = {
  key: "shopify",
  name: "Shopify Store",
  docsUrl: "https://shopify.dev/docs/api/storefront",
  accessNote: "لكل متجر Shopify مورد مستقل: يتطلب Storefront Access Token يمنحه صاحب المتجر (شراكة رسمية). أضف مورداً جديداً لكل متجر.",
  defaultMode: "BOTH",
  capabilities: ["searchKeyword", "getProduct", "bestSellers"],
  credentialFields: [{ key: "storeDomain", label: "Store domain (example.myshopify.com)", required: true }, { key: "storefrontToken", label: "Storefront Access Token", secret: true, required: true }],
  configFields: [{ key: "apiVersion", label: "API version", default: VERSION }, { key: "deeplinkTemplate", label: "قالب رابط العمولة (اختياري)", help: "مثال: {url}?ref={affiliateId}" }],
  async testConnection(ctx) { const d = await gql<{ shop: { name: string } }>(ctx, "{ shop { name } }"); return { ok: true, message: `تم الاتصال بمتجر ${d.shop.name}` }; },
  async search(ctx, p) {
    const sortKey = p.sort === "price_asc" || p.sort === "price_desc" ? "PRICE" : p.sort === "orders" ? "BEST_SELLING" : "RELEVANCE";
    const d = await gql<{ products: { nodes: SP[]; pageInfo: { hasNextPage: boolean } } }>(ctx,
      `query($q: String, $n: Int!, $s: ProductSortKeys, $r: Boolean) { products(first: $n, query: $q, sortKey: $s, reverse: $r) { nodes { ${FIELDS} } pageInfo { hasNextPage } } }`,
      { q: p.keyword || null, n: Math.min(p.pageSize || 20, 50), s: sortKey, r: p.sort === "price_desc" });
    return { items: d.products.nodes.map((x) => norm(ctx, x)), page: 1, hasMore: d.products.pageInfo.hasNextPage };
  },
  bestSellers(ctx, p) { return this.search!(ctx, { ...p, sort: "orders" }); },
  async getProduct(ctx, id) {
    const d = await gql<{ node: SP | null }>(ctx, `query($id: ID!) { node(id: $id) { ... on Product { ${FIELDS} } } }`, { id });
    return d.node ? norm(ctx, d.node) : null;
  },
};
