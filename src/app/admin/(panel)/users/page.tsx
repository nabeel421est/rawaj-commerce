import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { ROLE_PERMISSIONS } from "@/lib/rbac";
import { PageHeader, Panel, dt, KpiStrip, G } from "@/components/admin/ui";
import { UsersRound, ShieldCheck, ShieldAlert, UserCheck, UserPlus, KeySquare } from "lucide-react";
import { ActionButton, JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
const ROLES = ["OWNER", "ADMIN", "MANAGER", "EDITOR", "SUPPORT", "CUSTOMER"];
export default async function Page() {
  const me = await adminGuard("users.manage");
  const [staff, customers] = await Promise.all([db.user.findMany({ where: { role: { not: "CUSTOMER" } }, orderBy: { createdAt: "asc" } }), db.user.count({ where: { role: "CUSTOMER" } })]);
  return (
    <div className="space-y-6">
      <PageHeader icon="users" title="المستخدمون والصلاحيات (RBAC)" desc={`${customers} عميل مسجل`} />
      <KpiStrip items={[
        { label: "أعضاء الفريق", value: staff.length, icon: UsersRound, grad: G.blue },
        { label: "حسابات نشطة", value: staff.filter((u) => u.isActive).length, icon: UserCheck, grad: G.green },
        { label: "مفعّل لهم 2FA", value: staff.filter((u) => u.totpEnabled).length, icon: ShieldCheck, grad: G.violet, hint: staff.some((u) => !u.totpEnabled) ? `${staff.filter((u) => !u.totpEnabled).length} بدون حماية` : "الكل محمي" },
        { label: "العملاء المسجلون", value: customers, icon: UsersRound, grad: G.orange },
      ]} />
      <Panel icon={<UsersRound className="h-[22px] w-[22px]" />} accent={4} title="فريق الإدارة">
        <div className="overflow-x-auto"><table className="table"><thead><tr><th>المستخدم</th><th>الدور</th><th>2FA</th><th>آخر دخول</th><th>الحالة</th><th /></tr></thead><tbody>
          {staff.map((u) => <tr key={u.id}><td><div className="flex items-center gap-2.5"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-400 via-violet-500 to-fuchsia-500 text-sm font-bold text-white shadow">{(u.name || u.email).slice(0, 1).toUpperCase()}</span><div>{u.name}<div className="text-xs text-ink-400" dir="ltr">{u.email}</div></div></div></td>
            <td>{u.id === me.id ? <span className="badge bg-gradient-to-l from-amber-400 to-orange-500 text-white">{u.role}</span> : <form className="flex gap-1">{ROLES.map((r) => r !== u.role && ["ADMIN", "MANAGER", "EDITOR", "SUPPORT"].includes(r) ? <ActionButton key={r} url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ role: r }} label={r} /> : r === u.role ? <span key={r} className="badge bg-gradient-to-l from-violet-500 to-fuchsia-500 text-white">{r}</span> : null)}</form>}</td>
            <td>{u.totpEnabled ? <span className="badge bg-gradient-to-l from-emerald-400 to-teal-500 text-white"><ShieldCheck className="h-3 w-3" /> مفعّل</span> : <span className="badge bg-gradient-to-l from-rose-400 to-red-500 text-white"><ShieldAlert className="h-3 w-3" /> غير مفعّل</span>}</td><td className="text-xs">{dt(u.lastLoginAt)}</td><td>{u.isActive ? <span className="badge bg-emerald-100 text-emerald-800">نشط</span> : <span className="badge bg-slate-100 text-slate-500">معطل</span>}</td>
            <td className="flex gap-1">{u.id !== me.id && <><ActionButton url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ isActive: !u.isActive }} label={u.isActive ? "تعطيل" : "تفعيل"} />{u.totpEnabled && <ActionButton url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ resetMfa: true }} label="إعادة ضبط 2FA" confirm="إعادة ضبط المصادقة الثنائية؟" />}<ActionButton url={`/api/v1/admin/users/${u.id}`} method="PATCH" body={{ role: "CUSTOMER" }} label="إزالة من الفريق" confirm="إزالة صلاحيات الإدارة؟" /></>}</td></tr>)}
        </tbody></table></div>
      </Panel>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel icon={<UserPlus className="h-[22px] w-[22px]" />} accent={2} title="إضافة عضو"><JsonForm url="/api/v1/admin/users" resetOnDone initial={{ role: "EDITOR" }} fields={[{ name: "name", label: "الاسم", required: true }, { name: "email", label: "البريد", required: true, dir: "ltr" }, { name: "password", label: "كلمة مرور مؤقتة (10+ أحرف وأرقام)", type: "password", required: true }, { name: "role", label: "الدور", type: "select", options: ["ADMIN", "MANAGER", "EDITOR", "SUPPORT"] }]} /></Panel>
        <Panel icon={<KeySquare className="h-[22px] w-[22px]" />} accent={1} title="مصفوفة الصلاحيات"><div className="space-y-3 text-xs">{Object.entries(ROLE_PERMISSIONS).filter(([r]) => r !== "CUSTOMER").map(([r, p]) => <div key={r} className="gw-card !p-3"><span className="badge mb-2 bg-gradient-to-l from-violet-500 to-fuchsia-500 text-white">{r}</span><div className="flex flex-wrap gap-1" dir="ltr">{p.map((x) => <span key={x} className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[10px] text-violet-700 dark:bg-white/5 dark:text-violet-300">{x}</span>)}</div></div>)}</div></Panel>
      </div>
    </div>
  );
}
