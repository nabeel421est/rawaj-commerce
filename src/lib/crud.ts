import "server-only";
import type { ZodObject, ZodRawShape } from "zod";
import { route, ok, fail, body } from "./api";
import { requirePermission } from "./auth";
import type { Permission } from "./rbac";
import { audit } from "./audit";
import { db } from "./db";

type Delegate = {
  findMany: (a?: unknown) => Promise<unknown[]>;
  create: (a: { data: unknown }) => Promise<{ [k: string]: unknown }>;
  update: (a: { where: unknown; data: unknown }) => Promise<unknown>;
  delete: (a: { where: unknown }) => Promise<unknown>;
};

/** Generic admin CRUD endpoints with RBAC, validation and audit logging. */
export function crud<S extends ZodRawShape>(opts: { model: keyof typeof db; perm: Permission; schema: ZodObject<S>; entity: string; idField?: string; orderBy?: unknown }) {
  const m = () => db[opts.model] as unknown as Delegate;
  const idf = opts.idField || "id";
  const collection = {
    GET: route(async () => { await requirePermission(opts.perm); return ok(await m().findMany({ orderBy: opts.orderBy ?? { [idf]: "asc" }, take: 1000 })); }),
    POST: route(async (req) => {
      const u = await requirePermission(opts.perm);
      const data = await body(req, opts.schema);
      const row = await m().create({ data });
      await audit(u.id, `${opts.entity}.create`, opts.entity, String(row[idf]), data as never);
      return ok(row);
    }),
  };
  type C = { params: Promise<{ id: string }> };
  const item = {
    PATCH: route<C>(async (req, { params }) => {
      const u = await requirePermission(opts.perm);
      const { id } = await params;
      const data = await body(req, opts.schema.partial());
      try { const row = await m().update({ where: { [idf]: id }, data }); await audit(u.id, `${opts.entity}.update`, opts.entity, id, data as never); return ok(row); }
      catch { return fail("غير موجود", 404); }
    }),
    DELETE: route<C>(async (_req, { params }) => {
      const u = await requirePermission(opts.perm);
      const { id } = await params;
      try { await m().delete({ where: { [idf]: id } }); await audit(u.id, `${opts.entity}.delete`, opts.entity, id); return ok(true); }
      catch { return fail("لا يمكن الحذف (غير موجود أو مرتبط ببيانات أخرى)", 409); }
    }),
  };
  return { collection, item };
}
