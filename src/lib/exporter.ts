import ExcelJS from "exceljs";

export type Table = { name: string; columns: { key: string; header: string }[]; rows: Record<string, unknown>[] };

export function toCsv(t: Table) {
  const esc = (v: unknown) => { const s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "﻿" + [t.columns.map((c) => esc(c.header)).join(","), ...t.rows.map((r) => t.columns.map((c) => esc(r[c.key])).join(","))].join("\n");
}

export async function toXlsx(tables: Table[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Rawaj";
  for (const t of tables) {
    const ws = wb.addWorksheet(t.name.slice(0, 31), { views: [{ rightToLeft: true }] });
    ws.columns = t.columns.map((c) => ({ header: c.header, key: c.key, width: Math.max(12, c.header.length + 4) }));
    ws.getRow(1).font = { bold: true };
    t.rows.forEach((r) => ws.addRow(r));
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
