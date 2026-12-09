import { storeCtx } from "@/lib/store";
import { db } from "@/lib/db";
import { CheckoutForm } from "@/components/client/CheckoutForm";
import { availableProviders } from "@/lib/payments";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const ctx = await storeCtx(locale);
  const [countries, address, providers] = await Promise.all([
    db.country.findMany({ where: { isActive: true, shippingEnabled: true }, orderBy: { nameEn: "asc" } }),
    ctx.user ? db.address.findFirst({ where: { userId: ctx.user.id }, orderBy: { isDefault: "desc" } }) : null,
    availableProviders(ctx.currency),
  ]);
  return (
    <div className="container-x py-8">
      <h1 className="mb-6 text-2xl font-bold">{ctx.t.checkout}</h1>
      <CheckoutForm locale={locale} t={ctx.t} currency={ctx.currency} defaultCountry={ctx.country} email={ctx.user?.email || ""} providers={providers}
        countries={countries.map((c) => ({ code: c.code, label: locale === "ar" ? c.nameAr : c.nameEn }))}
        address={address ? { fullName: address.fullName, phone: address.phone, country: address.country, province: address.province || "", city: address.city, line1: address.line1, line2: address.line2 || "", postalCode: address.postalCode || "" } : null} />
    </div>
  );
}
