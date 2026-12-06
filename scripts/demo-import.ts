/**
 * Preview helper: imports and publishes the 20 sandbox products so a fresh preview store isn't empty.
 * Every product is flagged isDemo and titled "[DEMO]"; they disappear as soon as demo mode is turned off.
 * Usage: npx tsx scripts/demo-import.ts
 */
import { db } from "@/lib/db";
import { runJob } from "@/lib/jobs";

async function main() {
  const s = await db.supplier.findUnique({ where: { slug: "sandbox" } });
  if (!s) { console.log("[demo-import] no sandbox supplier (SEED_SANDBOX=false) — skipping"); return; }
  const existing = await db.product.count({ where: { isDemo: true } });
  if (existing > 0) { console.log(`[demo-import] ${existing} demo products already present — skipping`); return; }
  const externalIds = Array.from({ length: 20 }, (_, i) => `DEMO-${String(i + 1).padStart(4, "0")}`);
  const r = await runJob("import.bulk", { supplierId: s.id, externalIds, publish: true });
  console.log("[demo-import]", JSON.stringify(r));
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
