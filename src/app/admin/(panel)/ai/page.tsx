import { adminGuard } from "@/lib/admin";
import { db } from "@/lib/db";
import { aiEnabled } from "@/lib/ai";
import { availableProviders, currentProvider, usageThisMonth, PROVIDER_LABEL } from "@/lib/translate";
import { getSettings } from "@/lib/settings";
import { PageHeader, Panel, StatusBadge, dt, KpiStrip, G } from "@/components/admin/ui";
import { Magnet, Languages, Radar, Crosshair, PackagePlus, TrendingUp, Lightbulb, CircleCheckBig, CircleX, FileText, Rocket, ShieldCheck, Sparkles, BadgeDollarSign, FolderTree, Megaphone, FileChartColumn } from "lucide-react";
import { ActionButton, JsonForm } from "@/components/admin/Actions";
export const dynamic = "force-dynamic";
const KIND: Record<string, string> = { discovered: "🧲 منتج مكتشف (مسودة)", demand: "📡 طلب عالمي مرتفع", unmet_search: "🔎 بحث بلا نتائج", cart_recovery: "🛒 سلات متروكة", price_drop: "📉 انخفاض سعر لمنتج مراقَب", conversion: "👀 يُشاهد ولا يُباع", new_hot: "🔥 منتج جديد مطلوب", new_cold: "🧊 منتج جديد بلا زيارات", product: "🛒 منتج مقترح", price: "💲 سعر مقترح", campaign: "📣 حملة مقترحة", supplier_warning: "⚠️ مورد/بائع منخفض التقييم", category: "🗂 تصنيف مقترح" };
const APPROVE: Record<string, string> = { discovered: "اعتماد ونشر", product: "اعتماد واستيراد", demand: "اعتماد (استيراد أو إبراز)", unmet_search: "ابحث لي عنه", cart_recovery: "أنشئ كوبون ومسودة تذكير", price_drop: "إبراز ومسودة إشعار", conversion: "حسّن الوصف والسعر", new_hot: "إبراز ومسودة إشعار", new_cold: "حسّن SEO وأبرزه" };
const REPORT: Record<string, string> = { discover: "🧲 اكتشاف المنتجات التلقائي", daily: "📄 التقرير اليومي", radar: "📡 رادار الطلب العالمي", opportunities: "🎯 صائد الفرص", new_arrivals: "🆕 متابعة المنتجات الجديدة" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; agent?: string }> }) {
  await adminGuard("ai.run");
  const sp = await searchParams; const status = sp.status || "pending";
  const agentKinds: Record<string, string[]> = { discover: ["discovered"], radar: ["demand"], opps: ["unmet_search", "cart_recovery", "price_drop", "conversion"], fresh: ["new_hot", "new_cold"] };
  const kindFilter = sp.agent && agentKinds[sp.agent] ? { kind: { in: agentKinds[sp.agent] } } : {};
  const [sugs, reports, s, sc] = await Promise.all([
    db.aiSuggestion.findMany({ where: { status, ...kindFilter }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.aiReport.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    getSettings(["ai.autoPublish", "ai.targetCountries", "ai.minMarginPercent", "ai.dailyReport", "ai.agentsAuto", "ai.radarKeywords", "ai.maxPromoPercent", "ai.autoDiscover", "ai.discoverPerRun", "ai.discoverMinScore", "translate.provider", "translate.monthlyCharLimit"]),
    db.aiSuggestion.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const [agentPending, lastRuns, radarTop, searches14] = await Promise.all([
    db.aiSuggestion.groupBy({ by: ["kind"], where: { status: "pending" }, _count: { _all: true } }),
    db.aiReport.findMany({ where: { type: { in: ["radar", "opportunities", "new_arrivals", "discover"] } }, orderBy: { createdAt: "desc" }, distinct: ["type"], select: { type: true, createdAt: true } }),
    db.demandSnapshot.findMany({ where: { capturedAt: { gte: new Date(Date.now() - 2 * 864e5) } }, orderBy: [{ volume: { sort: "desc", nulls: "last" } }], take: 40, select: { supplierId: true, externalId: true, title: true, image: true, volume: true, priceUsd: true, rating: true } }),
    db.searchQuery.count({ where: { createdAt: { gte: new Date(Date.now() - 14 * 864e5) } } }),
  ]);
  const [tProv, tUse] = await Promise.all([currentProvider(), usageThisMonth()]); const tAvail = availableProviders();
  const pend = (kinds: string[]) => agentPending.filter((x) => kinds.includes(x.kind)).reduce((a, x) => a + x._count._all, 0);
  const last = (t: string) => lastRuns.find((r) => r.type === t)?.createdAt;
  const seen = new Set<string>(); const radar = radarTop.filter((r) => { const k = `${r.supplierId}:${r.externalId}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
  const agents = [
    { id: "discover", action: "discover", report: "discover", Icon: Magnet, grad: "from-fuchsia-500 via-purple-600 to-indigo-600", title: "اكتشاف واستيراد تلقائي", desc: "يفحص الموردين المضافين كل صباح ويستورد المنتجات الأعلى طلباً والأكثر بحثاً كمسودات غير منشورة، لتعتمدها بنفسك.", kinds: ["discovered"] },
    { id: "radar", action: "radar", report: "radar", Icon: Radar, grad: "from-sky-500 via-indigo-500 to-violet-600", title: "رادار الطلب العالمي", desc: "يتابع قوائم الأكثر مبيعاً في الموردين المتصلين عبر واجهاتهم الرسمية، ويحفظ أرقام المبيعات مرتين يومياً ليقيس سرعة نموها.", kinds: agentKinds.radar },
    { id: "opps", action: "opportunities", report: "opportunities", Icon: Crosshair, grad: "from-rose-500 via-orange-500 to-amber-500", title: "صائد الفرص", desc: "يلتقط عملاء يبحثون عن منتجات غير موجودة، وسلات متروكة، وانخفاض أسعار لمنتجات يراقبها العملاء، ومنتجات تُشاهد ولا تُباع.", kinds: agentKinds.opps },
    { id: "fresh", action: "newArrivals", report: "new_arrivals", Icon: PackagePlus, grad: "from-emerald-500 via-teal-500 to-cyan-500", title: "متابعة المنتجات الجديدة", desc: "يقيس الطلب المبكر على ما أضفته خلال 14 يوماً (مشاهدات، مفضلة، سلات، عمليات بحث مطابقة، ومبيعات المورد).", kinds: agentKinds.fresh },
  ];
  const n = (st: string) => sc.find((x) => x.status === st)?._count._all ?? 0;
  return (
    <div className="space-y-6">
      <PageHeader icon="ai" title="وكيل الذكاء الاصطناعي للتجارة" desc={aiEnabled() ? "يعمل على بيانات حقيقية من الموردين المتصلين فقط. كل اقتراح يمكن اعتماده أو رفضه." : "⚠️ OPENAI_API_KEY غير مضبوط: يعمل البحث بترتيب حسابي بسيط (الهامش × التقييم)، وتتعطل إعادة الكتابة ونصوص الحملات. الترجمة تعمل عبر Google أو Azure."} />
      <KpiStrip items={[
        { label: "اقتراحات بانتظار القرار", value: n("pending"), icon: Lightbulb, grad: G.gold, href: "?status=pending" },
        { label: "اقتراحات معتمدة", value: n("applied"), icon: CircleCheckBig, grad: G.green, href: "?status=applied" },
        { label: "اقتراحات مرفوضة", value: n("rejected"), icon: CircleX, grad: G.slate, href: "?status=rejected" },
        { label: "حالة الذكاء الاصطناعي", value: aiEnabled() ? "مفعّل" : "غير مفعّل", icon: Sparkles, grad: aiEnabled() ? G.indigo : G.pink, hint: process.env.OPENAI_MODEL || "gpt-5-mini" },
      ]} />
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="admin-panel-title text-lg font-extrabold">الوكلاء الأذكياء</h2>
          <p className="text-xs text-ink-500">تعمل تلقائياً كل يوم{!s["ai.agentsAuto"] ? " (التشغيل التلقائي متوقف)" : ""} · عمليات بحث العملاء المسجلة (14 يوماً): {searches14}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {agents.map((a) => (
            <div key={a.id} className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${a.grad} p-5 text-white shadow-xl`}>
              <div className="pointer-events-none absolute -end-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
              <div className="relative flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/30 backdrop-blur"><a.Icon className="h-6 w-6" /></span>
                <div className="min-w-0"><div className="text-lg font-extrabold">{a.title}</div><p className="mt-1 text-xs leading-5 text-white/85">{a.desc}</p></div>
              </div>
              <div className="relative mt-4 flex items-center justify-between gap-2 text-xs">
                <a href={`?agent=${a.id}`} className="rounded-full bg-white/20 px-3 py-1 font-bold ring-1 ring-white/30 hover:bg-white/30">{pend(a.kinds)} اقتراح بانتظارك</a>
                <span className="text-white/75">آخر تشغيل: {last(a.report) ? dt(last(a.report)) : "لم يعمل بعد"}</span>
              </div>
              <div className="relative mt-3"><ActionButton url="/api/v1/admin/ai" body={{ action: a.action }} label={<><Rocket className="h-4 w-4" /> تشغيل الآن</>} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-ink-900 shadow-md transition hover:bg-white/90 disabled:opacity-60" /></div>
            </div>
          ))}
        </div>
      </section>
      <Panel icon={<Languages className="h-[22px] w-[22px]" />} accent={1} title="الترجمة التلقائية (عربي ↔ إنجليزي)" desc="تُترجم الحقول تلقائياً عند الاستيراد وعند كل حفظ. Google وAzure لهما حصة شهرية مجانية، والحد أدناه يوقف الترجمة قبل تجاوزها حتى لا تُحاسب.">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="gw-card space-y-1 text-sm">
            <div className="text-xs text-ink-500">الخدمة المستخدمة الآن</div>
            <div className="text-base font-extrabold">{tProv ? PROVIDER_LABEL[tProv] : "غير مفعّلة"}</div>
            <div className="text-xs text-ink-500">مفاتيح موجودة: {tAvail.length ? tAvail.map((p) => PROVIDER_LABEL[p]).join("، ") : "لا شيء"}</div>
          </div>
          <div className="gw-card space-y-2 text-sm">
            <div className="text-xs text-ink-500">الاستهلاك هذا الشهر</div>
            <div className="text-base font-extrabold">{tUse.used.toLocaleString("en")} / {tUse.limit.toLocaleString("en")} حرف</div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500" style={{ width: `${Math.min(100, tUse.limit ? (tUse.used / tUse.limit) * 100 : 0)}%` }} /></div>
            {tProv === "openai" && <div className="text-xs text-amber-600">OpenAI مدفوع ولا يُحتسب ضمن هذا الحد.</div>}
          </div>
          <JsonForm url="/api/v1/admin/settings" method="PUT" wrapId="translateSettings" initial={{ provider: s["translate.provider"], limit: s["translate.monthlyCharLimit"] }}
            fields={[{ name: "provider", label: "مزود الترجمة", type: "select", options: [["auto", "تلقائي (المجاني أولاً)"], ["google", "Google Cloud Translation"], ["azure", "Microsoft Azure Translator"], ["openai", "OpenAI (مدفوع)"]], full: true }, { name: "limit", label: "الحد الشهري (حرف)", type: "number", full: true }]} />
        </div>
      </Panel>
      {radar.length > 0 && (
        <Panel icon={<TrendingUp className="h-[22px] w-[22px]" />} accent={3} title="الأعلى مبيعاً الآن لدى الموردين" desc="أرقام المبيعات كما تُرجعها واجهات الموردين الرسمية في آخر فحص (48 ساعة).">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {radar.map((r, i) => (
              <div key={`${r.supplierId}:${r.externalId}`} className="gw-card flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-xs font-extrabold text-white">{i + 1}</span>
                {r.image ? <img src={r.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" /> : null}
                <div className="min-w-0 text-xs"><div className="line-clamp-2 font-semibold" dir="auto">{r.title}</div><div className="mt-0.5 text-ink-500">{r.volume != null ? `${r.volume.toLocaleString("en")} مبيعات` : "المبيعات غير متاحة"}{r.priceUsd ? ` · $${Number(r.priceUsd)}` : ""}</div></div>
              </div>
            ))}
          </div>
        </Panel>
      )}
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel icon={<Rocket className="h-[22px] w-[22px]" />} accent={5} title="تشغيل المهام" desc="كل مهمة تنتج اقتراحات تراجعها قبل التطبيق." className="xl:col-span-2">
          <div className="space-y-4">
            <JsonForm url="/api/v1/admin/ai" submitLabel="🔍 بحث عن منتجات رائجة وعالية الربح" wrapId="aiResearch" fields={[{ name: "keywords", label: "كلمات/مجالات البحث (اختياري، مفصولة بفاصلة)", type: "list", full: true, placeholder: "smart watch, kitchen gadgets, abaya, oud perfume" }]} />
            <div className="flex flex-wrap gap-2">
              <ActionButton url="/api/v1/admin/ai" body={{ action: "prices" }} label={<><BadgeDollarSign className="h-4 w-4 text-emerald-500" /> اقتراح أسعار البيع ومقارنة المنافسين</>} className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "categories" }} label={<><FolderTree className="h-4 w-4 text-violet-500" /> تحسين تصنيف المنتجات</>} className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "campaigns", channel: "meta" }} label={<><Megaphone className="h-4 w-4 text-blue-500" /> اقتراح حملات Meta</>} className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "campaigns", channel: "tiktok" }} label={<><Megaphone className="h-4 w-4 text-pink-500" /> اقتراح حملات TikTok</>} className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "campaigns", channel: "google" }} label={<><Megaphone className="h-4 w-4 text-amber-500" /> اقتراح حملات Google</>} className="btn-ghost" />
              <ActionButton url="/api/v1/admin/ai" body={{ action: "report" }} label={<><FileChartColumn className="h-4 w-4 text-sky-500" /> إنشاء تقرير فرص الربح الآن</>} className="btn-ghost" />
            </div>
          </div>
        </Panel>
        <Panel icon={<ShieldCheck className="h-[22px] w-[22px]" />} accent={2} title="سياسة النشر">
          <JsonForm url="/api/v1/admin/settings" method="PUT" initial={{ disc: s["ai.autoDiscover"], discN: s["ai.discoverPerRun"], discScore: s["ai.discoverMinScore"], agents: s["ai.agentsAuto"], radarKw: s["ai.radarKeywords"], promo: s["ai.maxPromoPercent"], auto: s["ai.autoPublish"], countries: s["ai.targetCountries"], margin: s["ai.minMarginPercent"], daily: s["ai.dailyReport"] }}
            wrapId="aiSettings"
            fields={[{ name: "auto", label: "النشر التلقائي للمنتجات المقترحة (بدون مراجعة)", type: "checkbox", full: true }, { name: "countries", label: "الدول المستهدفة", type: "list", full: true }, { name: "margin", label: "أقل هامش ربح مقبول %", type: "number" }, { name: "daily", label: "تقرير يومي تلقائي", type: "checkbox" }, { name: "disc", label: "اكتشاف واستيراد منتجات جديدة كمسودات كل صباح", type: "checkbox", full: true }, { name: "discN", label: "عدد المنتجات في كل مرة", type: "number" }, { name: "discScore", label: "أقل نقاط طلب (0-100)", type: "number" }, { name: "agents", label: "تشغيل الوكلاء الأذكياء تلقائياً كل يوم", type: "checkbox", full: true }, { name: "radarKw", label: "مجالات يتابعها رادار الطلب", type: "list", full: true }, { name: "promo", label: "أقصى خصم يقترحه صائد الفرص %", type: "number" }]} />
          <p className="mt-3 text-xs text-ink-500">الحملات الإعلانية المدفوعة لا تُطلق تلقائياً أبداً؛ الاعتماد يتطلب صلاحية «اعتماد الحملات».</p>
        </Panel>
      </div>
      <Panel icon={<Lightbulb className="h-[22px] w-[22px]" />} accent={0} title="الاقتراحات" actions={<div className="flex gap-1">{["pending", "applied", "rejected"].map((st) => <a key={st} href={`?status=${st}${sp.agent ? `&agent=${sp.agent}` : ""}`} className={st === status ? "btn-dark btn-sm" : "btn-ghost btn-sm"}><StatusBadge s={st} /></a>)}</div>}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sugs.map((x) => { const p = x.payload as Record<string, unknown>; return (
            <div key={x.id} className="gw-card flex flex-col gap-2 text-sm transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-fuchsia-500/10">
              <div className="text-xs text-ink-500">{KIND[x.kind] || x.kind} · {dt(x.createdAt)}</div>
              {typeof p.image === "string" && <img src={p.image} alt="" className="h-32 w-full rounded-lg object-cover" />}
              <div className="font-semibold" dir="auto">{x.title}</div>
              {x.reasoning && <p className="text-xs text-ink-600 dark:text-ink-300">{x.reasoning}</p>}
              {x.kind === "product" && <div className="flex flex-wrap gap-2 text-xs"><span>التكلفة ${String(p.costUsd)}</span><span>البيع المقترح ${String(p.suggestedPriceUsd ?? p.estSaleUsd)}</span><span>هامش {String(p.estMarginPct)}%</span>{p.rating ? <span>⭐ {String(p.rating)}</span> : null}<span>نقاط {String(p.score)}</span><span>{String(p.supplier)}</span></div>}
              {x.kind === "price" && <div className="text-xs">الحالي ${String(p.currentUsd)} ← المقترح <b>${String(p.suggestedPriceUsd)}</b></div>}
              {x.kind === "campaign" && <div className="text-xs">الميزانية اليومية ${String(p.budgetDailyUsd)} · {String(p.channel)}</div>}
              {x.kind === "discovered" && <a href={`/admin/products/${String(p.productId)}`} className="text-xs font-semibold text-fuchsia-600 hover:underline">فتح المنتج ومراجعته ←</a>}
              {(x.kind === "demand" || x.kind === "discovered") && <div className="flex flex-wrap gap-1.5 text-[11px]">{p.volume != null && <span className="rounded-full bg-sky-100 px-2 py-0.5 font-semibold text-sky-800 dark:bg-sky-900/40 dark:text-sky-200">{Number(p.volume).toLocaleString("en")} مبيعات</span>}{p.growthPerDay ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">+{String(p.growthPerDay)}/يوم</span> : null}<span className="rounded-full bg-violet-100 px-2 py-0.5 font-semibold text-violet-800 dark:bg-violet-900/40 dark:text-violet-200">هامش {String(p.estMarginPct)}%</span><span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">نقاط {String(p.score)}</span><span className="text-ink-500">{String(p.supplier)}{p.isDemo ? " (تجريبي)" : ""}</span></div>}
              {(x.kind === "new_hot" || x.kind === "new_cold") && <div className="flex flex-wrap gap-1.5 text-[11px] text-ink-600 dark:text-ink-300"><span>👁 {String(p.views)}</span><span>❤ {String(p.wishlists)}</span><span>🛒 {String(p.carts)}</span><span>💰 {String(p.sales)}</span><span>🔎 {String(p.searchHits)}</span><span>· عمره {String(p.ageDays)} يوم</span></div>}
              {typeof p.headlineAr === "string" && p.headlineAr && <div className="rounded-lg bg-gradient-to-r from-fuchsia-50 to-orange-50 p-2 text-xs dark:from-fuchsia-950/40 dark:to-orange-950/40"><b>{p.headlineAr}</b>{typeof p.textAr === "string" && p.textAr ? <div className="text-ink-600 dark:text-ink-300">{p.textAr}</div> : null}</div>}
              {x.kind === "category" && <div className="text-xs">← {String(p.categoryName)}</div>}
              {x.status === "pending" && <div className="mt-auto flex gap-2 pt-2">{x.kind !== "supplier_warning" && <ActionButton url={`/api/v1/admin/ai/suggestions/${x.id}`} body={{ decision: "approve" }} label={APPROVE[x.kind] || "اعتماد"} className="btn-primary btn-sm" />}<ActionButton url={`/api/v1/admin/ai/suggestions/${x.id}`} body={{ decision: "reject" }} label={x.kind === "supplier_warning" ? "تم الاطلاع" : x.kind === "discovered" ? "رفض وأرشفة" : "رفض"} /></div>}
            </div>); })}
          {!sugs.length && <p className="text-sm text-ink-400">لا توجد اقتراحات.</p>}
        </div>
      </Panel>
      <Panel icon={<FileText className="h-[22px] w-[22px]" />} accent={4} title="التقارير">{reports.map((r) => <details key={r.id} className="gw-card mb-2"><summary className="cursor-pointer text-sm font-semibold">{REPORT[r.type] || "📈 تحليل اتجاهات السوق"} — {dt(r.createdAt)}</summary><div className="mt-2 whitespace-pre-wrap text-sm leading-7">{r.content}</div></details>)}{!reports.length && <p className="text-sm text-ink-400">لا توجد تقارير بعد.</p>}</Panel>
    </div>
  );
}
