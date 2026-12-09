import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["ar", "en"];
const PUBLIC_FILE = /\.(.*)$/;

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const existingVid = req.cookies.get("rw_vid")?.value;
  const vid = existingVid || crypto.randomUUID();
  let res: NextResponse;
  const skip = pathname.startsWith("/api") || pathname.startsWith("/admin") || pathname.startsWith("/go/") || pathname.startsWith("/_next") || PUBLIC_FILE.test(pathname);
  if (!skip && !LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) {
    const pref = req.cookies.get("rw_locale")?.value || (req.headers.get("accept-language")?.toLowerCase().startsWith("en") ? "en" : "ar");
    const url = req.nextUrl.clone();
    url.pathname = `/${LOCALES.includes(pref) ? pref : "ar"}${pathname === "/" ? "" : pathname}`;
    res = NextResponse.redirect(url);
  } else {
    const headers = new Headers(req.headers);
    headers.set("x-rw-vid", vid);
    headers.set("x-pathname", pathname);
    res = NextResponse.next({ request: { headers } });
  }
  // Anonymous first-party visitor id (cart + aggregate analytics; no personal data)
  if (!existingVid) res.cookies.set("rw_vid", vid, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons).*)"] };
