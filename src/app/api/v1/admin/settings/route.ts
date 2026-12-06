import { z } from "zod";
import { route, ok, fail, body } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { DEFAULT_SETTINGS, getSettings, setSetting, type SettingKey } from "@/lib/settings";
import { audit } from "@/lib/audit";
export const GET = route(async () => { await requirePermission("settings.manage"); return ok(await getSettings(Object.keys(DEFAULT_SETTINGS) as SettingKey[])); });
export const PUT = route(async (req) => {
  const u = await requirePermission("settings.manage");
  const b = await body(req, z.object({ values: z.record(z.string(), z.unknown()) }));
  for (const [k, v] of Object.entries(b.values)) {
    if (!(k in DEFAULT_SETTINGS)) return fail(`إعداد غير معروف: ${k}`);
    const def = DEFAULT_SETTINGS[k as SettingKey] as unknown;
    if (typeof def !== (Array.isArray(v) ? "object" : typeof v) && !(typeof def === "object" && typeof v === "object")) return fail(`نوع قيمة غير صحيح: ${k}`);
    await setSetting(k as SettingKey, v);
  }
  await audit(u.id, "settings.update", "settings", undefined, { keys: Object.keys(b.values) });
  return ok(true);
});
