import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { ROLE_PERMISSIONS } from "@/lib/rbac";
import { PageHeader, Panel, dt } from "@/components/admin/ui";
import { ActionButton, JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
const ROLES = ["OWNER", "ADMIN", "MANAGER", "EDITOR", "SUPPORT", "CUSTOMER"];
export default async function Page() {
  const me = await adminGuard("users.manage");
  const [staff, customers] = await Promise.all([db.user.findMany({ where: { role: { not: "CUSTOMER" } }, orderBy: { createdAt: "asc" } }), db.user.count({ where: { role: "CUSTOMER" } })]);
  return (
    <div className="space-y-6">
      <PageHeader icon="users" title="المستخدمون والصلاحيات (RBAC)" desc={`${customers} عميل مسجل`} />
      <Panel title="فريق الإدارة">
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>المستخدم</th><th>الدور</th><th>2FA</th><th>آخر دخول</th><th>الحالة</th><th /></tr></thead><tbody>
          {staff.map((u) => <tr key={u.id}><td>{u.name}<div className="text-xs text-ink-400">{u.email}</div></td>
            <td>{u.id === me.id ? u.role : <form className="flex gap-1">{ROLES.map((r) => r !== u.role && ["ADMIN", "MANAGER", "EDITOR", "SUPPORT"].includes(r) ? <ActionButton key={r} url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ role: r }} label={r} /> : r === u.role ? <b key={r} className="px-2 text-xs">{r}</b> : null)}</form>}</td>
            <td>{u.totpEnabled ? "✓" : <span className="text-red-600">✗</span>}</td><td className="text-xs">{dt(u.lastLoginAt)}</td><td>{u.isActive ? "نشط" : "معطل"}</td>
            <td className="flex gap-1">{u.id !== me.id && <><ActionButton url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ isActive: !u.isActive }} label={u.isActive ? "تعطيل" : "تفعيل"} />{u.totpEnabled && <ActionButton url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ resetMfa: true }} label="إعادة ضبط 2FA" confirm="إعادة ضبط المصادقة الثنائية؟" />}<ActionButton url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ role: "CUSTOMER" }} label="إزالة من الفريق" confirm="إزالة صلاحيات الإدارة؟" /></>}</td></tr>)}
        </tbody></table></div>
      </Panel>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="إضافة عضو"><JsonForm url="/api/v1/admin/users" resetOnDone initial={{ role: "EDITOR" }} fields={[{ name: "name", label: "الاسم", required: true }, { name: "email", label: "البريد", required: true, dir: "ltr" }, { name: "password", label: "كلمة مرور مؤقتة (10+ أحرف وأرقام)", type: "password", required: true }, { name: "role", label: "الدور", type: "select", options: ["ADMIN", "MANAGER", "EDITOR", "SUPPORT"] }]} /></Panel>
        <Panel title="مصفوفة الصلاحيات"><div className="space-y-2 text-xs">{Object.entries(ROLE_PERMISSIONS).filter(([r]) => r !== "CUSTOMER").map(([r, p]) => <div key={r}><b>{r}:</b> <span className="text-ink-500" dir="ltr">{p.join(", ")}</span></div>)}</div></Panel>
      </div>
    </div>
  );
}
