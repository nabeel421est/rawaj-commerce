import { NextResponse, type NextRequest } from "next/server";
import { requirePermission, AuthError } from "@/lib/auth";
import { loadSupplier } from "@/lib/suppliers";
import { makeState, oauthRedirectUri } from "@/lib/oauth-state";
import { audit } from "@/lib/audit";

/** Starts the supplier's OAuth authorization (e.g. AliExpress Dropshipping) — a top-level navigation from the admin page. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = new URL(`/admin/suppliers/${id}`, process.env.APP_URL || req.url);
  try {
    const u = await requirePermission("suppliers.manage");
    const { adapter, ctx } = await loadSupplier(id);
    if (!adapter.oauth) throw new Error("هذا المورد لا يستخدم التفويض");
    await audit(u.id, "supplier.oauth_start", "supplier", id);
    return NextResponse.redirect(adapter.oauth.authorizeUrl(ctx, oauthRedirectUri(), makeState(id, u.id)));
  } catch (e) {
    if (e instanceof AuthError && e.status === 401) return NextResponse.redirect(new URL("/admin/login", back));
    back.searchParams.set("oauth_error", (e as Error).message.slice(0, 200));
    return NextResponse.redirect(back);
  }
}
