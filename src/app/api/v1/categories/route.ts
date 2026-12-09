import { route, ok } from "@/lib/api";
import { db } from "@/lib/db";
export const GET = route(async () => ok(await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, slug: true, nameAr: true, nameEn: true, icon: true, parentId: true } })));
