import { adminGuard } from "@/lib/admin";
import { reportTable } from "@/lib/reports";
import { getSetting } from "@/lib/settings";
export const dynamic = "force-dynamic";
/** Print-optimised report → browser "Save as PDF" (renders Arabic correctly, unlike most server PDF libs). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await adminGuard("reports.export");
  const sp = await searchParams;
  const from = new Date(sp.from || Date.now() - 30 * 864e5), to = new Date(sp.to ? `${sp.to}T23:59:59` : Date.now());
  const [t, name] = await Promise.all([reportTable(sp.type || "orders", from, to), getSetting("store.name")]);
  return (
    <div className="mx-auto max-w-5xl bg-white p-8 text-ink-900">
      <script dangerouslySetInnerHTML={{ __html: "window.addEventListener('load',()=>setTimeout(()=>window.print(),300))" }} />
      <div className="mb-6 flex items-end justify-between border-b pb-4"><div><h1 className="text-2xl font-bold">{name.ar} — {t.name}</h1><p className="text-sm text-ink-500">{from.toISOString().slice(0, 10)} → {to.toISOString().slice(0, 10)} · {t.rows.length} سجل</p></div><p className="text-xs text-ink-400">{new Date().toISOString().slice(0, 16).replace("T", " ")}</p></div>
      <table className="w-full border-collapse text-xs"><thead><tr>{t.columns.map((c) => <th key={c.key} className="border-b-2 p-1.5 text-start">{c.header}</th>)}</tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i} className="even:bg-ink-50">{t.columns.map((c) => <td key={c.key} className="border-b p-1.5">{String(r[c.key] ?? "")}</td>)}</tr>)}</tbody></table>
      <style>{`@media print { @page { size: A4 landscape; margin: 12mm } }`}</style>
    </div>
  );
}
