import { route, fail } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { reportTable } from "@/lib/reports";
import { toCsv, toXlsx } from "@/lib/exporter";
import { audit } from "@/lib/audit";
/** GET ?type=orders&format=csv|xlsx&from=YYYY-MM-DD&to=YYYY-MM-DD  (PDF: /admin/reports/print) */
export const GET = route(async (req) => {
  const u = await requirePermission("reports.export");
  const s = req.nextUrl.searchParams;
  const from = new Date(s.get("from") || Date.now() - 30 * 864e5), to = new Date(s.get("to") ? `${s.get("to")}T23:59:59` : Date.now());
  const type = s.get("type") || "orders", format = s.get("format") || "csv";
  const t = await reportTable(type, from, to);
  await audit(u.id, "report.export", type, undefined, { format });
  const name = `rawaj-${type}-${from.toISOString().slice(0, 10)}_${to.toISOString().slice(0, 10)}`;
  if (format === "csv") return new Response(toCsv(t), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` } });
  if (format === "xlsx") return new Response(new Uint8Array(await toXlsx([t])), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}.xlsx"` } });
  return fail("صيغة غير مدعومة");
});
