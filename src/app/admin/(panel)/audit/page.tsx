import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { PageHeader, dt } from "@/components/admin/ui";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await adminGuard("audit.view");
  const sp = await searchParams;
  const rows = await db.auditLog.findMany({ where: sp.q ? { action: { contains: sp.q } } : {}, orderBy: { createdAt: "desc" }, take: 200, include: { user: { select: { email: true } } } });
  return (
    <div><PageHeader icon="audit" title="سجل العمليات الإدارية (Audit Log)" desc="كل تغيير على الأسعار، الموردين، الطلبات، الصلاحيات والإعدادات يُسجل هنا ولا يمكن تعديله من اللوحة." />
      <form className="mb-3"><input name="q" defaultValue={sp.q} className="input max-w-xs" placeholder="تصفية بالإجراء (مثال: offer.update)" /></form>
      <div className="card overflow-x-auto"><table className="table"><thead><tr><th>الوقت</th><th>المستخدم</th><th>الإجراء</th><th>الكيان</th><th>التفاصيل</th><th>IP</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap text-xs">{dt(r.createdAt)}</td><td className="text-xs">{r.user?.email || "—"}</td><td className="font-mono text-xs">{r.action}</td><td className="text-xs">{r.entity} {r.entityId?.slice(-8)}</td><td className="max-w-md truncate text-xs" dir="ltr">{r.details ? JSON.stringify(r.details) : ""}</td><td className="text-xs">{r.ip}</td></tr>)}</tbody></table></div>
    </div>
  );
}
