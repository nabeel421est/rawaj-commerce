"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/client/toast";
export function CommissionImport() {
  const [network, setNetwork] = useState(""); const [file, setFile] = useState<File | null>(null); const router = useRouter();
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (!file) return; const fd = new FormData(); fd.append("file", file); fd.append("network", network);
      const r = await fetch("/api/v1/admin/commissions/import", { method: "POST", body: fd }); const j = await r.json(); if (j.ok) { toast(`تم استيراد ${j.data.imported} (تخطي ${j.data.skipped})`); router.refresh(); } else toast(j.error, "err"); }}>
      <input className="input w-40" required placeholder="اسم الشبكة (admitad)" value={network} onChange={(e) => setNetwork(e.target.value)} />
      <input type="file" accept=".csv,text/csv" required className="input w-64" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      <button className="btn-dark">استيراد</button>
      <p className="w-full text-[11px] text-ink-400">الأعمدة: transaction_id, amount (إلزامية) — sub_id, status, sale_amount, currency, date, country (اختيارية)</p>
    </form>
  );
}
