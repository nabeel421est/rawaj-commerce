import { adminGuard } from "@/lib/admin";
import { REPORT_TYPES } from "@/lib/reports";
import { PageHeader, Panel } from "@/components/admin/ui";
export const dynamic = "force-dynamic";
export default async function Page() {
  await adminGuard("reports.export");
  const to = new Date().toISOString().slice(0, 10), from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  return (
    <div><PageHeader icon="reports" title="التقارير والتصدير" desc="تصدير بصيغة CSV أو Excel أو PDF (من نافذة الطباعة اختر «حفظ كـ PDF»)." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{REPORT_TYPES.map(([type, label]) => (
        <Panel key={type} title={label}>
          <form className="space-y-3" action="/api/v1/admin/reports" target="_blank">
            <input type="hidden" name="type" value={type} />
            <div className="grid grid-cols-2 gap-2"><input type="date" name="from" defaultValue={from} className="input" /><input type="date" name="to" defaultValue={to} className="input" /></div>
            <div className="flex flex-wrap gap-2">
              <button name="format" value="csv" className="btn-ghost btn-sm">CSV</button>
              <button name="format" value="xlsx" className="btn-ghost btn-sm">Excel</button>
              <button formAction="/admin/print/reports" className="btn-ghost btn-sm">PDF</button>
            </div>
          </form>
        </Panel>))}</div>
    </div>
  );
}
