import { type SupplierAdapter, type NormalizedProduct } from "./types";

/**
 * SANDBOX supplier — clearly-labelled demo data for testing the full flow (import → sync → order)
 * without real integrations. Everything it produces is flagged isDemo=true and hidden from the
 * storefront when "demo mode" is turned off in settings. It never claims to be a real supplier.
 */
const CATALOG: [string, string, number, string][] = [
  ["Wireless Noise-Cancelling Headphones", "electronics", 39.5, "Audio"],
  ["Smart Fitness Watch with Heart Rate Monitor", "electronics", 24.9, "Wearables"],
  ["Portable 20000mAh Power Bank USB-C PD", "electronics", 15.2, "Accessories"],
  ["Mini Projector 1080P Home Cinema", "electronics", 62.0, "Video"],
  ["Ergonomic Office Chair Lumbar Cushion", "home", 12.8, "Office"],
  ["Stainless Steel Insulated Water Bottle 1L", "home", 6.4, "Kitchen"],
  ["LED Strip Lights 10m RGB App Control", "home", 9.9, "Lighting"],
  ["Electric Milk Frother Handheld", "home", 4.3, "Kitchen"],
  ["Women's Oversized Linen Shirt", "fashion", 11.5, "Women"],
  ["Men's Lightweight Running Shoes", "fashion", 21.0, "Shoes"],
  ["Minimalist Leather Wallet RFID", "fashion", 7.6, "Accessories"],
  ["Silk Sleep Eye Mask", "beauty", 3.2, "Wellness"],
  ["Facial Ice Roller Stainless", "beauty", 4.9, "Skincare"],
  ["Hair Straightener Brush Ceramic", "beauty", 16.4, "Hair"],
  ["Yoga Mat Non-Slip 6mm", "sports", 10.1, "Fitness"],
  ["Adjustable Dumbbells Pair 10kg", "sports", 33.0, "Fitness"],
  ["Kids Magnetic Building Tiles 60pcs", "kids", 18.7, "Toys"],
  ["Baby Bottle Warmer Fast", "kids", 13.3, "Baby"],
  ["Car Phone Holder Magnetic", "auto", 3.9, "Accessories"],
  ["Pet Self-Cleaning Slicker Brush", "pets", 4.1, "Grooming"],
];

function seeded(n: number) { const x = Math.sin(n) * 10000; return x - Math.floor(x); }

function product(i: number, drift = 0): NormalizedProduct {
  const [title, cat, base, sub] = CATALOG[i % CATALOG.length];
  const id = `DEMO-${String(i + 1).padStart(4, "0")}`;
  const price = Math.round(base * (1 + drift) * 100) / 100;
  const stock = Math.floor(seeded(i + 7) * 400);
  return {
    externalId: id, title: `[DEMO] ${title}`,
    description: `<p>منتج تجريبي لاختبار النظام فقط — ليس منتجاً حقيقياً.</p><p>Demo product used to test the platform. Not a real listing.</p>`,
    specs: { Category: sub, Material: "Demo", Warranty: "N/A (demo)" },
    images: [1, 2, 3].map((k) => `https://picsum.photos/seed/rawaj-${i}-${k}/800/800`),
    category: cat, price, listPrice: Math.round(price * 1.4 * 100) / 100, currency: "USD", shippingCost: 3 + Math.round(seeded(i) * 5),
    deliveryDaysMin: 7, deliveryDaysMax: 15, stock, inStock: stock > 5, rating: 3.8 + Math.round(seeded(i + 3) * 12) / 10, ratingCount: Math.floor(seeded(i + 9) * 900),
    salesVolume: Math.floor(seeded(i + 11) * 2000 + (Date.now() / 864e5) * seeded(i + 13) * 3) % 50000,
    sellerName: "Sandbox Supplier (Demo)", commissionRate: 6, sourceUrl: `https://sandbox.rawaj.local/product/${id}`,
    variants: [{ externalId: `${id}-A`, options: { Color: "Black" }, price, stock: Math.floor(stock / 2) }, { externalId: `${id}-B`, options: { Color: "White" }, price, stock: Math.ceil(stock / 2) }],
  };
}

export const sandboxAdapter: SupplierAdapter = {
  key: "sandbox",
  name: "Sandbox (وضع تجريبي)",
  docsUrl: "https://github.com/",
  accessNote: "مورد تجريبي لاختبار النظام بالكامل. جميع منتجاته موسومة بأنها تجريبية وتُخفى تلقائياً عند إيقاف الوضع التجريبي.",
  defaultMode: "BOTH",
  capabilities: ["searchKeyword", "searchCategory", "getProduct", "bestSellers", "affiliateLinks", "placeOrder", "trackOrder"],
  credentialFields: [],
  matchUrl(u) { return u.hostname === "sandbox.rawaj.local" ? u.pathname.split("/").pop() ?? null : null; },
  async testConnection() { return { ok: true, message: "المورد التجريبي يعمل (بيانات تجريبية فقط)" }; },
  async search(_ctx, p) {
    const kw = (p.keyword || "").toLowerCase();
    const all = CATALOG.map((_, i) => product(i)).filter((x) => (!kw || x.title.toLowerCase().includes(kw)) && (!p.categoryId || x.category === p.categoryId));
    const size = p.pageSize || 20, page = p.page || 1;
    return { items: all.slice((page - 1) * size, page * size), total: all.length, page, hasMore: page * size < all.length };
  },
  async bestSellers(ctx, p) { const r = await this.search!(ctx, p); r.items.sort((a, b) => (b.ratingCount || 0) - (a.ratingCount || 0)); return r; },
  async getProduct(_ctx, id) {
    const i = parseInt(id.replace("DEMO-", ""), 10) - 1;
    if (!(i >= 0 && i < CATALOG.length)) return null;
    // Simulate supplier price movement (±6%) so the sync engine can be tested
    const drift = (seeded(Math.floor(Date.now() / 3.6e6) + i) - 0.5) * 0.12;
    return product(i, drift);
  },
  buildAffiliateUrl(ctx, url, subId) { const u = new URL(url); u.searchParams.set("aff", ctx.affiliateId || "demo"); if (subId) u.searchParams.set("sub", subId); return u.toString(); },
  async placeOrder(_ctx, o) { return { externalOrderId: `DEMO-ORD-${o.orderNumber}`, status: "submitted", costUsd: undefined }; },
  async trackOrder(_ctx, id) { return { status: "IN_TRANSIT (demo)", trackingNumber: `DEMO${id.slice(-6)}`, carrier: "Demo Post", delivered: false }; },
};
