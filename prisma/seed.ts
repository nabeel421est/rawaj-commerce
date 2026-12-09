/**
 * Seeds reference data only (currencies, countries, categories, legal templates, settings).
 * It never creates fake orders/sales. Optional: owner account and the clearly-labelled sandbox supplier.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { LEGAL } from "./legal";

const db = new PrismaClient();

async function main() {
  // Rates are starting values (1 USD = x); refreshed automatically by the worker (fx.refresh).
  const currencies = [
    ["BHD", "دينار بحريني", "Bahraini Dinar", "د.ب", 3, 0.376], ["SAR", "ريال سعودي", "Saudi Riyal", "ر.س", 2, 3.75], ["AED", "درهم إماراتي", "UAE Dirham", "د.إ", 2, 3.6725],
    ["KWD", "دينار كويتي", "Kuwaiti Dinar", "د.ك", 3, 0.307], ["QAR", "ريال قطري", "Qatari Riyal", "ر.ق", 2, 3.64], ["OMR", "ريال عماني", "Omani Rial", "ر.ع", 3, 0.3845],
    ["USD", "دولار أمريكي", "US Dollar", "$", 2, 1], ["EUR", "يورو", "Euro", "€", 2, 0.92],
  ] as const;
  for (const [code, nameAr, nameEn, symbol, decimals, rate] of currencies) {
    await db.currency.upsert({ where: { code }, update: {}, create: { code, nameAr, nameEn, symbol, decimals, rateToUsd: rate } });
  }
  // VAT: BH 10%, SA 15%, AE 5%, OM 5%, KW/QA none (verify before launch)
  const countries = [
    ["BH", "البحرين", "Bahrain", "BHD", 10], ["SA", "السعودية", "Saudi Arabia", "SAR", 15], ["AE", "الإمارات", "United Arab Emirates", "AED", 5], ["KW", "الكويت", "Kuwait", "KWD", 0],
    ["QA", "قطر", "Qatar", "QAR", 0], ["OM", "عُمان", "Oman", "OMR", 5], ["US", "الولايات المتحدة", "United States", "USD", 0], ["GB", "المملكة المتحدة", "United Kingdom", "USD", 0],
    ["DE", "ألمانيا", "Germany", "EUR", 19], ["FR", "فرنسا", "France", "EUR", 20],
  ] as const;
  for (const [code, nameAr, nameEn, currency, vat] of countries) {
    await db.country.upsert({ where: { code }, update: {}, create: { code, nameAr, nameEn, currency, vatRate: vat, pricesIncludeTax: true } });
  }
  for (const [code, name, dir] of [["ar", "العربية", "rtl"], ["en", "English", "ltr"]]) await db.language.upsert({ where: { code }, update: {}, create: { code, name, dir } });

  const cats = [
    ["electronics", "إلكترونيات", "Electronics", "📱"], ["fashion", "أزياء", "Fashion", "👗"], ["home", "المنزل والمطبخ", "Home & Kitchen", "🏠"], ["beauty", "الجمال والعناية", "Beauty", "💄"],
    ["sports", "رياضة ولياقة", "Sports & Fitness", "🏋️"], ["kids", "الأطفال والألعاب", "Kids & Toys", "🧸"], ["auto", "السيارات", "Automotive", "🚗"], ["pets", "الحيوانات الأليفة", "Pets", "🐾"],
  ];
  for (const [i, [slug, nameAr, nameEn, icon]] of cats.entries()) await db.category.upsert({ where: { slug }, update: {}, create: { slug, nameAr, nameEn, icon, sortOrder: i } });

  for (const [slug, v] of Object.entries(LEGAL)) {
    for (const locale of ["ar", "en"] as const) {
      const [title, content] = v[locale];
      await db.legalPage.upsert({ where: { slug_locale: { slug, locale } }, update: {}, create: { slug, locale, title, content } });
    }
  }

  await db.pricingRule.upsert({ where: { id: "default-low-cost" }, update: {}, create: { id: "default-low-cost", name: "منتجات رخيصة (أقل من 10$)", priority: 1, maxCost: 10, marginType: "percent", marginValue: 60, roundTo: 0.99 } });

  const email = process.env.SEED_ADMIN_EMAIL, password = process.env.SEED_ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 10) throw new Error("SEED_ADMIN_PASSWORD must be at least 10 characters");
    await db.user.upsert({ where: { email: email.toLowerCase() }, update: { role: "OWNER" }, create: { email: email.toLowerCase(), name: "Owner", role: "OWNER", passwordHash: await bcrypt.hash(password, 12) } });
    console.log(`✓ Owner account: ${email}`);
  }

  if (process.env.SEED_SANDBOX !== "false") {
    await db.supplier.upsert({ where: { slug: "sandbox" }, update: {}, create: { slug: "sandbox", name: "Sandbox (تجريبي)", adapter: "sandbox", mode: "BOTH", isActive: true, isDemo: true, status: "CONNECTED", statusMessage: "مورد تجريبي — بيانات اختبار فقط", deliveryDaysMin: 7, deliveryDaysMax: 15, commissionRate: 6, syncIntervalMin: 60 } });
    console.log("✓ Sandbox supplier (demo data only, hidden when demo mode is off)");
  }
  console.log("✓ Seed complete");
}
main().finally(() => db.$disconnect());
