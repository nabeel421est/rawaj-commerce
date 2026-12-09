import { NextResponse, type NextRequest } from "next/server";
import { requirePermission } from "@/lib/auth";
import { loadSupplier, testSupplier } from "@/lib/suppliers";
import { readState, oauthRedirectUri } from "@/lib/oauth-state";
import { audit } from "@/lib/audit";

/** OAuth redirect target for suppliers (register this exact URL as the app's Callback URL). */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const st = readState(q.get("state") || "");
  const base = process.env.APP_URL || req.url;
  if (!st) return NextResponse.redirect(new URL("/admin/suppliers?oauth_error=" + encodeURIComponent("طلب تفويض غير صالح أو منتهي — أعد المحاولة"), base));
  const back = new URL(`/admin/suppliers/${st.supplierId}`, base);
  try {
    const u = await requirePermission("suppliers.manage");
    if (u.id !== st.userId) throw new Error("التفويض بدأ من حساب آخر");
    const code = q.get("code");
    if (!code) throw new Error(q.get("error_description") || q.get("error") || "لم يتم منح التفويض");
    const { adapter, ctx } = await loadSupplier(st.supplierId);
    if (!adapter.oauth || !ctx.saveCredentials) throw new Error("هذا المورد لا يستخدم التفويض");
    const tokens = await adapter.oauth.exchangeCode(ctx, code, oauthRedirectUri());
    await ctx.saveCredentials(tokens);
    await audit(u.id, "supplier.oauth_connected", "supplier", st.supplierId, { account: tokens.account || null });
    const t = await testSupplier(st.supplierId);
    back.searchParams.set(t.ok ? "oauth_ok" : "oauth_error", t.message.slice(0, 200));
  } catch (e) {
    back.searchParams.set("oauth_error", (e as Error).message.slice(0, 200));
  }
  return NextResponse.redirect(back);
}
