import { route, ok } from "@/lib/api";
import { listProducts } from "@/lib/listing";
/** Public catalog API (for mobile apps). GET /api/v1/products?q=&category=&preset=&sort=&page=&currency=&locale= */
export const GET = route(async (req) => {
  const s = req.nextUrl.searchParams;
  const preset = s.get("preset") as "deals" | "best" | "trending" | "new" | "compare" | null;
  const r = await listProducts({ q: s.get("q") || undefined, category: s.get("category") || undefined, preset: preset || undefined, sort: s.get("sort") || undefined, page: +(s.get("page") || 1), pageSize: Math.min(60, +(s.get("pageSize") || 30)) },
    (s.get("currency") || "USD").toUpperCase(), s.get("locale") === "en" ? "en" : "ar", s.get("country") || undefined);
  return ok(r);
}, { limit: 120 });
