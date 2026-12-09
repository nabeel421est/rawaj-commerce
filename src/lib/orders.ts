import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { pricingContext, priceOffer } from "./catalog";
import { getSettings } from "./settings";
import { computeTax } from "./pricing";
import { convert, round, CURRENCY_DECIMALS } from "./money";
import { orderNumber } from "./text";
import { contextFor } from "./suppliers";
import { getAdapter } from "@/adapters/registry";
import { notify } from "./sync";
import { sendMail } from "./mail";
import { UserFacingErrorLite } from "./errors";

export type CartLineInput = { offerId: string; variantId?: string | null; quantity: number };

/** Server-side cart pricing. Client-sent prices are never trusted. Only DROPSHIP offers can be checked out here. */
export async function priceCart(lines: CartLineInput[], country: string, currency: string, couponCode?: string | null) {
  const pc = await pricingContext();
  const [c, s] = await Promise.all([db.country.findUnique({ where: { code: country } }), getSettings(["pricing.freeShippingThresholdUsd", "store.demoMode"])]);
  if (!c || !c.isActive || !c.shippingEnabled) throw new UserFacingErrorLite("الشحن غير متاح لهذه الدولة حالياً");
  const d = CURRENCY_DECIMALS[currency] ?? 2;
  const offers = await db.offer.findMany({ where: { id: { in: lines.map((l) => l.offerId) } }, include: { supplier: { select: { name: true, isDemo: true, isActive: true, countries: true } }, product: { select: { id: true, titleAr: true, titleEn: true, images: true, categoryId: true, status: true, isDemo: true } }, variants: true } });
  const out = [];
  for (const l of lines) {
    const o = offers.find((x) => x.id === l.offerId);
    if (!o || !o.isActive || o.type !== "DROPSHIP" || o.product.status !== "PUBLISHED" || !o.supplier.isActive) throw new UserFacingErrorLite("أحد المنتجات في السلة لم يعد متاحاً");
    if (o.product.isDemo && !s["store.demoMode"]) throw new UserFacingErrorLite("منتج تجريبي غير قابل للشراء");
    if (o.supplier.countries.length && !o.supplier.countries.includes(country)) throw new UserFacingErrorLite(`المنتج "${o.product.titleAr || o.product.titleEn}" لا يُشحن إلى دولتك`);
    const variant = l.variantId ? o.variants.find((v) => v.id === l.variantId) : null;
    if (l.variantId && !variant) throw new UserFacingErrorLite("الخيار المحدد غير متوفر");
    const stock = variant?.stock ?? o.stock;
    if (!o.inStock || (stock != null && stock < l.quantity)) throw new UserFacingErrorLite(`الكمية المطلوبة غير متوفرة: ${o.product.titleAr || o.product.titleEn}`);
    const offerForPrice = variant?.supplierPrice ? { ...o, supplierPrice: variant.supplierPrice } : o;
    const p = priceOffer(offerForPrice, o.product.categoryId, currency, pc);
    out.push({ offerId: o.id, variantId: variant?.id ?? null, productId: o.product.id, supplierId: o.supplierId, title: o.product.titleAr || o.product.titleEn, image: variant?.image || o.product.images[0] || null,
      options: (variant?.options as Record<string, string>) ?? null, quantity: l.quantity, unitPrice: p.price, shipping: p.shipping ?? 0, unitCostUsd: p._costUsd, shipCostUsd: p._shipUsd, isDemo: o.product.isDemo,
      externalProductId: o.externalId, externalVariantId: variant?.externalId ?? undefined, sku: variant?.sku ?? undefined });
  }
  const subtotal = round(out.reduce((s2, l) => s2 + l.unitPrice * l.quantity, 0), d);
  // Shipping: charge the max per supplier (one parcel per supplier), free above threshold
  const perSupplier = new Map<string, number>();
  for (const l of out) perSupplier.set(l.supplierId, Math.max(perSupplier.get(l.supplierId) || 0, l.shipping));
  let shipping = round([...perSupplier.values()].reduce((a, b) => a + b, 0), d);
  const freeAt = convert(Number(s["pricing.freeShippingThresholdUsd"]), "USD", currency, pc.rates);
  if (freeAt > 0 && subtotal >= freeAt) shipping = 0;

  let discount = 0, coupon: string | null = null;
  if (couponCode) {
    const cp = await db.coupon.findUnique({ where: { code: couponCode.toUpperCase().trim() } });
    const now = new Date();
    if (!cp || !cp.isActive || (cp.startsAt && cp.startsAt > now) || (cp.endsAt && cp.endsAt < now) || (cp.maxUses != null && cp.usedCount >= cp.maxUses)) throw new UserFacingErrorLite("كوبون غير صالح أو منتهي");
    const min = cp.minSubtotal ? convert(Number(cp.minSubtotal), cp.currency || "USD", currency, pc.rates) : 0;
    if (subtotal < min) throw new UserFacingErrorLite(`الحد الأدنى لاستخدام الكوبون ${round(min, d)} ${currency}`);
    if (cp.type === "percent") discount = subtotal * (Number(cp.value) / 100);
    else if (cp.type === "fixed") discount = convert(Number(cp.value), cp.currency || "USD", currency, pc.rates);
    else if (cp.type === "free_shipping") { discount = shipping; }
    discount = round(Math.min(discount, subtotal + shipping), d);
    coupon = cp.code;
  }
  const taxable = subtotal + shipping - discount;
  const tax = computeTax(taxable, Number(c.vatRate), c.pricesIncludeTax);
  const total = round(c.pricesIncludeTax ? taxable : tax.gross, d);
  return { lines: out, currency, country, subtotal, shipping, discount, tax: round(tax.tax, d), taxInclusive: c.pricesIncludeTax, vatRate: Number(c.vatRate), total, coupon, fxRateToUsd: pc.rates[currency] };
}
export type PricedCart = Awaited<ReturnType<typeof priceCart>>;

export type ShippingAddress = { fullName: string; phone: string; country: string; province?: string; city: string; line1: string; line2?: string; postalCode?: string };

export async function createOrder(input: { lines: CartLineInput[]; currency: string; address: ShippingAddress; email: string; userId?: string | null; visitorId?: string | null; couponCode?: string | null; notes?: string }) {
  const cart = await priceCart(input.lines, input.address.country, input.currency, input.couponCode);
  if (!cart.lines.length) throw new UserFacingErrorLite("السلة فارغة");
  const costUsd = cart.lines.reduce((s, l) => s + l.unitCostUsd * l.quantity, 0) + new Set(cart.lines.map((l) => l.supplierId)).size * Math.max(0, ...cart.lines.map((l) => l.shipCostUsd));
  const fees = await getSettings(["pricing.paymentFeePercent", "pricing.paymentFeeFixedUsd"]);
  const totalUsd = cart.total / cart.fxRateToUsd, taxUsd = cart.tax / cart.fxRateToUsd;
  const feeUsd = totalUsd * (Number(fees["pricing.paymentFeePercent"]) / 100) + Number(fees["pricing.paymentFeeFixedUsd"]);
  const profitUsd = totalUsd - taxUsd - costUsd - feeUsd;
  const order = await db.order.create({ data: {
    number: orderNumber(), userId: input.userId ?? null, email: input.email.toLowerCase(), phone: input.address.phone, currency: cart.currency, country: cart.country,
    subtotal: cart.subtotal, shippingTotal: cart.shipping, taxTotal: cart.tax, discountTotal: cart.discount, paymentFee: round(feeUsd * cart.fxRateToUsd, 3), total: cart.total,
    costTotalUsd: round(costUsd), profitUsd: round(profitUsd), fxRateToUsd: cart.fxRateToUsd, couponCode: cart.coupon, shippingAddress: input.address as unknown as Prisma.InputJsonValue,
    notes: input.notes, visitorId: input.visitorId,
    items: { create: cart.lines.map((l) => ({ productId: l.productId, offerId: l.offerId, variantId: l.variantId, title: l.title, image: l.image, options: l.options ?? undefined, quantity: l.quantity, unitPrice: l.unitPrice, unitCostUsd: l.unitCostUsd, shippingCostUsd: l.shipCostUsd })) },
    events: { create: { status: "PENDING_PAYMENT", message: "تم إنشاء الطلب بانتظار الدفع" } },
  } });
  return { order, cart };
}

/** Idempotent: called from payment webhooks / return URLs after verifying with the provider. */
export async function markPaid(orderId: string, provider: string, providerRef: string, amount: number, currency: string, raw?: unknown, method?: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  const existing = await db.payment.findFirst({ where: { orderId, providerRef, status: "succeeded" } });
  if (existing || order.status !== "PENDING_PAYMENT") return order;
  // A gateway may charge in another currency (e.g. PayPal in USD for BHD orders): compare with the amount we asked it to charge.
  const expected = currency === order.currency ? Number(order.total)
    : Number((await db.payment.findFirst({ where: { orderId, provider, providerRef, status: "created", currency } }))?.amount ?? NaN);
  if (!(Math.abs(amount - expected) <= 0.01)) {
    await db.payment.create({ data: { orderId, provider, providerRef, amount, currency, status: "amount_mismatch", raw: raw as Prisma.InputJsonValue } });
    await notify("order", `تحذير: مبلغ الدفع لا يطابق الطلب ${order.number}`, `${amount} ${currency} ≠ ${order.total} ${order.currency}`, `/admin/orders/${orderId}`);
    throw new Error("Payment amount mismatch");
  }
  await db.$transaction([
    db.payment.create({ data: { orderId, provider, providerRef, amount, currency, method, status: "succeeded", raw: raw as Prisma.InputJsonValue } }),
    db.order.update({ where: { id: orderId }, data: { status: "PAID", events: { create: { status: "PAID", message: "تم استلام الدفع" } } } }),
    ...(order.couponCode ? [db.coupon.update({ where: { code: order.couponCode }, data: { usedCount: { increment: 1 } } })] : []),
  ]);
  const items = await db.orderItem.findMany({ where: { orderId } });
  for (const i of items) await db.product.update({ where: { id: i.productId }, data: { salesCount: { increment: i.quantity } } });
  if (order.userId) await db.cartItem.deleteMany({ where: { cart: { userId: order.userId } } });
  else if (order.visitorId) await db.cartItem.deleteMany({ where: { cart: { visitorId: order.visitorId } } });
  await notify("order", `طلب جديد مدفوع ${order.number}`, `${order.total} ${order.currency}`, `/admin/orders/${orderId}`);
  await sendMail(order.email, `تأكيد الطلب ${order.number}`, `<p>شكراً لطلبك! رقم الطلب: <b>${order.number}</b></p><p>يمكنك تتبع الطلب من: ${process.env.APP_URL}/ar/track</p>`);
  const { enqueue } = await import("./queue");
  if (!(await enqueue("order.forward", { orderId }))) await forwardToSuppliers(orderId).catch((e) => console.error("[order.forward]", e));
  return order;
}

/** Send each supplier its part of the order automatically when the integration supports it. */
export async function forwardToSuppliers(orderId: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, supplierOrders: true } });
  if (!["PAID", "PROCESSING"].includes(order.status)) return;
  const offers = await db.offer.findMany({ where: { id: { in: order.items.map((i) => i.offerId) } }, include: { supplier: true, variants: true } });
  const groups = new Map<string, typeof order.items>();
  for (const i of order.items) { const sid = offers.find((o) => o.id === i.offerId)!.supplierId; groups.set(sid, [...(groups.get(sid) || []), i]); }
  const addr = order.shippingAddress as unknown as ShippingAddress;
  let allSent = true;
  for (const [sid, items] of groups) {
    if (order.supplierOrders.some((s) => s.supplierId === sid && s.status !== "failed")) continue;
    const supplier = offers.find((o) => o.supplierId === sid)!.supplier;
    const adapter = getAdapter(supplier.adapter);
    if (!adapter.placeOrder || !adapter.capabilities.includes("placeOrder") || supplier.status !== "CONNECTED") {
      await db.supplierOrder.create({ data: { orderId, supplierId: sid, status: "manual_required", error: "المورد لا يدعم إرسال الطلبات آلياً — يرجى تنفيذ الطلب يدوياً" } });
      await notify("order", `طلب ${order.number} يحتاج تنفيذاً يدوياً لدى ${supplier.name}`, null, `/admin/orders/${orderId}`);
      allSent = false; continue;
    }
    try {
      const res = await adapter.placeOrder(contextFor(supplier), {
        orderNumber: `${order.number}-${sid.slice(-4)}`, shipping: { ...addr, email: order.email },
        items: items.map((i) => { const o = offers.find((x) => x.id === i.offerId)!; const v = o.variants.find((x) => x.id === i.variantId); return { externalProductId: o.externalId, externalVariantId: v?.externalId ?? undefined, sku: v?.sku ?? undefined, quantity: i.quantity }; }),
      });
      await db.supplierOrder.create({ data: { orderId, supplierId: sid, externalOrderId: res.externalOrderId, status: "submitted", costUsd: res.costUsd, raw: res.raw as Prisma.InputJsonValue } });
      await db.syncLog.create({ data: { supplierId: sid, type: "order_forward", status: "success", message: `${order.number} → ${res.externalOrderId}`, finishedAt: new Date() } });
      if (res.status === "awaiting_payment") await notify("order", `ادفع طلب ${order.number} في ${supplier.name}`, `تم إنشاء الطلب ${res.externalOrderId} لدى المورد وينتظر الدفع من حسابك قبل الشحن`, `/admin/orders/${orderId}`);
    } catch (e) {
      allSent = false;
      await db.supplierOrder.create({ data: { orderId, supplierId: sid, status: "failed", error: (e as Error).message } });
      await db.syncLog.create({ data: { supplierId: sid, type: "order_forward", status: "error", message: `${order.number}: ${(e as Error).message}`, finishedAt: new Date() } });
      await notify("order", `فشل إرسال الطلب ${order.number} إلى ${supplier.name}`, (e as Error).message, `/admin/orders/${orderId}`);
    }
  }
  await db.order.update({ where: { id: orderId }, data: { status: allSent ? "SENT_TO_SUPPLIER" : "PROCESSING", events: { create: { status: allSent ? "SENT_TO_SUPPLIER" : "PROCESSING", message: allSent ? "تم إرسال الطلب للمورد" : "قيد التجهيز" } } } });
}

/** Poll suppliers for tracking updates. */
export async function trackOpenOrders() {
  const open = await db.supplierOrder.findMany({ where: { status: { in: ["submitted", "shipped"] }, externalOrderId: { not: null } }, include: { supplier: true, order: true }, take: 200 });
  let updated = 0;
  for (const so of open) {
    const adapter = getAdapter(so.supplier.adapter);
    if (!adapter.trackOrder) continue;
    try {
      const t = await adapter.trackOrder(contextFor(so.supplier), so.externalOrderId!);
      const status = t.delivered ? "delivered" : t.trackingNumber ? "shipped" : so.status;
      if (status !== so.status || t.trackingNumber !== so.trackingNumber) {
        await db.supplierOrder.update({ where: { id: so.id }, data: { status, trackingNumber: t.trackingNumber, trackingUrl: t.trackingUrl, carrier: t.carrier } });
        const siblings = await db.supplierOrder.findMany({ where: { orderId: so.orderId } });
        const orderStatus = siblings.every((s) => (s.id === so.id ? status : s.status) === "delivered") ? "DELIVERED" : t.trackingNumber ? "SHIPPED" : so.order.status;
        if (orderStatus !== so.order.status) {
          await db.order.update({ where: { id: so.orderId }, data: { status: orderStatus, events: { create: { status: orderStatus, message: t.trackingNumber ? `رقم التتبع: ${t.trackingNumber} (${t.carrier || ""})` : undefined } } } });
          await sendMail(so.order.email, `تحديث الطلب ${so.order.number}`, `<p>حالة طلبك: ${orderStatus}</p>${t.trackingNumber ? `<p>رقم التتبع: ${t.trackingNumber}</p>` : ""}`);
        }
        updated++;
      }
    } catch (e) { console.error("[track]", so.id, (e as Error).message); }
  }
  return updated;
}
