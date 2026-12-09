/* Rawaj admin preview: the admin panel's layout and main flows on demo data stored in this browser. */
(() => {
  const D = window.RAWAJ_DATA;
  const BHD = 0.376; // USD -> BHD, same starting rate as the seed data
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v) => new Intl.NumberFormat("ar-BH", { style: "currency", currency: "BHD", minimumFractionDigits: 3 }).format(v);
  const usd = (v) => "$" + v.toFixed(2);
  let toastT;
  const toast = (m) => { const el = $("#toast"); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 2600); };
  const load = (k, d) => { try { return JSON.parse(localStorage[k] || "null") ?? d; } catch { return d; } };
  const store = (k, v) => (localStorage[k] = JSON.stringify(v));
  const AR = { "pet-self-cleaning-slicker-brush": "فرشاة تمشيط للحيوانات", "car-phone-holder-magnetic": "حامل جوال مغناطيسي للسيارة", "baby-bottle-warmer-fast": "مدفأة رضّاعات سريعة", "kids-magnetic-building-tiles-60pcs": "مكعبات بناء مغناطيسية", "adjustable-dumbbells-pair-10kg": "زوج دمبلز 10 كغ", "yoga-mat-non-slip-6mm": "سجادة يوغا 6 مم", "hair-straightener-brush-ceramic": "فرشاة فرد الشعر", "facial-ice-roller-stainless": "رولر ثلج للوجه", "silk-sleep-eye-mask": "قناع نوم حريري", "minimalist-leather-wallet-rfid": "محفظة جلدية RFID", "men-s-lightweight-running-shoes": "حذاء جري رجالي", "women-s-oversized-linen-shirt": "قميص كتان نسائي", "electric-milk-frother-handheld": "خفّاقة حليب كهربائية", "led-strip-lights-10m-rgb-app-control": "شريط إضاءة LED 10 م", "stainless-steel-insulated-water-bottle-1l": "قارورة ماء حرارية 1 لتر", "ergonomic-office-chair-lumbar-cushion": "وسادة ظهر لكرسي المكتب", "mini-projector-1080p-home-cinema": "بروجكتر صغير 1080P", "portable-20000mah-power-bank-usb-c-pd": "باور بانك 20000", "smart-fitness-watch-with-heart-rate-monitor": "ساعة رياضية ذكية", "wireless-noise-cancelling-headphones": "سماعات لاسلكية بعزل الضوضاء" };
  const title = (p) => AR[p.slug] || p.title;
  const catName = (slug) => (D.categories.find((c) => c.slug === slug) || {}).nameAr || "—";
  const STATUS = ["تم الدفع (تجريبي)", "قيد التجهيز لدى المورد", "تم الشحن", "تم التوصيل"];
  const orders = () => load("rwOrders", []);
  const stage = (o) => (o.status != null ? o.status : (() => { const m = (Date.now() - o.at) / 60000; return m < 2 ? 0 : m < 10 ? 1 : m < 30 ? 2 : 3; })());
  const hidden = () => load("rwHidden", []);

  /* Same formula as src/lib/pricing.ts (computeSalePrice), USD in, USD out. */
  function computeSalePrice(i) {
    const landed = i.costUsd + (i.includeShippingInPrice ? i.shippingUsd : 0);
    const margin = i.marginType === "fixed" ? i.marginValue : landed * (i.marginValue / 100);
    const pct = i.paymentFeePercent / 100;
    const shipFee = i.includeShippingInPrice ? 0 : i.shippingUsd * pct;
    let price = (landed + Math.max(margin, i.minProfitUsd) + i.paymentFeeFixedUsd + shipFee) / (1 - pct);
    if (i.roundTo > 0 && i.roundTo < 1) { const b = Math.floor(price); price = b + i.roundTo >= price ? b + i.roundTo : b + 1 + i.roundTo; }
    const shippingCharge = i.includeShippingInPrice ? 0 : i.shippingUsd;
    const fees = (price + shippingCharge) * pct + i.paymentFeeFixedUsd;
    const profit = price + shippingCharge - i.costUsd - i.shippingUsd - fees;
    return { price, shippingCharge, fees, profit };
  }

  const SUPPLIERS = [
    ["Sandbox (تجريبي)", "مورد تجريبي", "BOTH", "demo"],
    ["CJdropshipping", "API v2 — بحث، طلبات، تتبع", "DROPSHIP", "off"],
    ["AliExpress", "Affiliate API", "AFFILIATE", "off"],
    ["Amazon", "Creators API", "AFFILIATE", "off"],
    ["eBay", "Browse API + EPN", "AFFILIATE", "off"],
    ["Walmart", "Affiliate API", "AFFILIATE", "off"],
    ["Etsy", "Open API v3 + Awin", "AFFILIATE", "off"],
    ["Shopify", "Storefront API", "DROPSHIP", "off"],
    ["Noon / SHEIN / Temu / Banggood / Alibaba", "ملف منتجات من شبكة العمولة", "AFFILIATE", "off"],
  ];
  const FULL = {
    import: ["استيراد بالرابط من أي مورد مربوط", "البحث بالكلمة والفئة والصورة", "الأكثر مبيعاً لدى المورد", "استيراد بالجملة في الخلفية", "دمج المكرر في مقارنة الأسعار", "إعادة كتابة وترجمة وSEO بالذكاء الاصطناعي"],
    sync: ["مزامنة الأسعار والمخزون كل 15 دقيقة", "إخفاء المنتجات النافدة تلقائياً", "تنبيه عند تغيّر سعر المورد", "فحص الروابط المعطلة يومياً", "تحديث أسعار الصرف كل 6 ساعات", "سجل كامل لكل عملية"],
    affiliate: ["روابط تتبع لكل عرض مع رقم نقرة", "استقبال العمولات من الشبكات تلقائياً (Postback)", "استيراد تقارير CSV", "الأرباح حسب المورد والمنتج والدولة", "حالات العمولة: معلقة، مؤكدة، مدفوعة"],
    ai: ["وكيل بحث عن منتجات رائجة", "وكيل تسعير", "اقتراح حملات تحتاج موافقتك", "تقرير يومي", "اختيار النشر التلقائي أو الموافقة أولاً"],
    marketing: ["خلاصة Google Merchant", "كتالوج Meta", "بكسلات Meta وTikTok وGoogle وSnapchat بعد موافقة الزائر", "تسجيل مصاريف الإعلانات وحساب ROAS", "حملات تحتاج موافقة قبل الإنفاق"],
    reports: ["الطلبات والعمولات والنقرات والمنتجات", "المصاريف الإعلانية والإرجاعات", "تصدير CSV وExcel وPDF"],
    legal: ["الخصوصية والشروط", "الشحن والإرجاع", "إفصاح العمولة والكوكيز", "هوية البائع والتواصل", "تعديل بالعربية والإنجليزية"],
    users: ["الأدوار: مالك، مدير عام، مدير، محرر، دعم", "التحقق الثنائي إلزامي للموظفين", "قفل الحساب بعد 5 محاولات فاشلة", "سجل تدقيق لكل تعديل"],
  };
  const NAV = [
    ["dashboard", "📊", "لوحة المعلومات"], ["products", "📦", "المنتجات"], ["import", "⬇️", "استيراد المنتجات"], ["suppliers", "🏭", "الموردون والتكاملات"],
    ["sync", "🔄", "المزامنة والسجلات"], ["orders", "🧾", "الطلبات والمرتجعات"], ["affiliate", "🔗", "العمولات والنقرات"], ["ai", "🤖", "وكيل الذكاء الاصطناعي"],
    ["marketing", "📣", "التسويق والحملات"], ["reports", "📑", "التقارير والتصدير"], ["pricing", "⚙️", "التسعير والإعدادات"], ["legal", "⚖️", "السياسات القانونية"], ["users", "👥", "المستخدمون والصلاحيات"],
  ];

  function fullOnly(key) {
    return `<div class="panel"><div class="note" style="margin-bottom:14px">هذا القسم يعمل في النسخة الكاملة لأنه يحتاج خادماً واتصالاً حقيقياً بالموردين أو الخدمات. هذه قائمة بما يتضمنه:</div>
      <ul class="feature-list">${FULL[key].map((f) => `<li>✓ ${f}</li>`).join("")}</ul></div>`;
  }

  const VIEWS = {
    dashboard() {
      const os = orders(); const sales = os.reduce((a, o) => a + o.total, 0);
      const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return d; });
      const per = days.map((d) => os.filter((o) => o.at >= +d && o.at < +d + 864e5).reduce((a, o) => a + o.total, 0));
      const max = Math.max(...per, 0.001);
      const pub = D.products.length - hidden().length;
      return `<div class="kpis">
          <div class="kpi"><div class="l">المبيعات</div><div class="v">${money(sales)}</div><div class="s">من طلباتك التجريبية</div></div>
          <div class="kpi"><div class="l">الطلبات</div><div class="v">${os.length}</div><div class="s">متوسط ${money(os.length ? sales / os.length : 0)}</div></div>
          <div class="kpi"><div class="l">المنتجات المنشورة</div><div class="v">${pub}</div><div class="s">من ${D.products.length} (تجريبية)</div></div>
          <div class="kpi"><div class="l">الموردون المتصلون</div><div class="v">1</div><div class="s">تجريبي فقط — ${SUPPLIERS.length - 1} بانتظار المفاتيح</div></div>
          <div class="kpi"><div class="l">العمولات</div><div class="v">${money(0)}</div><div class="s">لا توجد شبكات مربوطة بعد</div></div>
        </div>
        <div class="cols"><div class="panel"><h2>المبيعات آخر 7 أيام</h2><div class="bars">${per.map((v, i) => `<div style="height:${Math.max(2, (v / max) * 100)}%" title="${money(v)}"><span>${days[i].toLocaleDateString("ar-BH", { weekday: "short" })}</span></div>`).join("")}</div><div style="height:22px"></div></div>
          <div class="panel"><h2>آخر الطلبات</h2>${os.length ? os.slice(0, 5).map((o) => `<div class="row small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span dir="ltr">${o.num}</span><b>${money(o.total)}</b></div>`).join("") : `<div class="muted small">لا توجد طلبات بعد. جرّب الشراء من <a href="index.html" style="color:var(--b600)">المتجر</a> وسيظهر الطلب هنا.</div>`}</div></div>
        <div class="note">الأرقام هنا محسوبة فقط من الطلبات التجريبية التي أنشأتها في هذا المتصفح. لا توجد أي أرقام مختلقة.</div>`;
    },
    products() {
      const h = hidden();
      return `<div class="panel"><div class="panel-h"><h2>المنتجات (${D.products.length})</h2><input class="in" id="pq" placeholder="بحث…"></div>
        <table class="tbl"><thead><tr><th></th><th>المنتج</th><th>الفئة</th><th>المورد</th><th>السعر</th><th>الحالة</th><th>منشور</th></tr></thead><tbody id="prows">
        ${D.products.map((p) => `<tr data-name="${esc((title(p) + " " + p.title).toLowerCase())}"><td><img src="${p.images[0]}" alt=""></td><td>${esc(title(p))}<div class="muted small">${esc(p.title)}</div></td><td>${esc(catName(p.category))}</td><td>${esc(p.offers[0].supplierName)}</td><td>${money(p.price)}</td>
          <td><span class="st demo">تجريبي</span></td><td><button class="sw ${h.includes(p.slug) ? "" : "on"}" data-toggle="${p.slug}" aria-label="publish"></button></td></tr>`).join("")}</tbody></table>
        <div class="muted small" style="margin-top:10px">إيقاف "منشور" يُخفي المنتج من المتجر فوراً في نسخة العرض.</div></div>`;
    },
    suppliers() {
      return `<div class="panel"><h2>الموردون والتكاملات</h2><table><thead><tr><th>المورد</th><th>طريقة الربط</th><th>النموذج</th><th>الحالة</th><th></th></tr></thead><tbody>
        ${SUPPLIERS.map(([n, how, mode, st]) => `<tr><td><b>${esc(n)}</b></td><td class="muted">${esc(how)}</td><td>${mode === "BOTH" ? "دروبشيبنغ + عمولة" : mode === "DROPSHIP" ? "دروبشيبنغ" : "عمولة"}</td>
          <td>${st === "demo" ? `<span class="st demo">متصل (تجريبي)</span>` : `<span class="st off">غير متصل</span>`}</td>
          <td><button class="mini" data-test="${esc(n)}" data-st="${st}">اختبار الاتصال</button></td></tr>`).join("")}</tbody></table>
        <div class="note" style="margin-top:12px">لا يظهر أي مورد كـ"متصل" إلا بعد نجاح اختبار حقيقي على واجهته الرسمية. هذا يتطلب مفاتيح API والنسخة الكاملة على خادم.</div></div>`;
    },
    orders() {
      const os = orders();
      return `<div class="panel"><h2>الطلبات (${os.length})</h2>${os.length ? `<table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>المدينة</th><th>الدفع</th><th>الإجمالي</th><th>الحالة</th><th>تحديث</th></tr></thead><tbody>
        ${os.map((o, i) => `<tr><td dir="ltr" style="text-align:start"><b>${o.num}</b><div class="muted small">${new Date(o.at).toLocaleString("ar-BH")}</div></td><td>${esc(o.name)}</td><td>${esc(o.city)}</td><td>${esc(o.pay)}</td><td>${money(o.total)}</td>
          <td><span class="st ${stage(o) === 3 ? "ok" : "warn"}">${STATUS[stage(o)]}</span></td>
          <td><select class="in" data-ord="${i}">${STATUS.map((s, k) => `<option value="${k}" ${k === stage(o) ? "selected" : ""}>${s}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>
        <div class="muted small" style="margin-top:10px">تغيير الحالة هنا يظهر للعميل في صفحة "طلباتي" في المتجر.</div>`
        : `<div class="muted">لا توجد طلبات بعد. أنشئ طلباً تجريبياً من <a href="index.html" style="color:var(--b600)">المتجر</a>.</div>`}</div>`;
    },
    pricing() {
      const s = load("rwPricing", { marginType: "percent", marginValue: 35, minProfitUsd: 3, paymentFeePercent: 2.9, paymentFeeFixedUsd: 0.3, includeShippingInPrice: false, roundTo: 0.99, costUsd: 20, shippingUsd: 5 });
      return `<div class="panel"><h2>حاسبة التسعير</h2><p class="muted small" style="margin-top:0">نفس معادلة التسعير في المنصة: هامش الربح، والحد الأدنى للربح، ورسوم الدفع (بما فيها رسوم الشحن) والتقريب.</p>
        <form class="form" id="pf">
          <label>تكلفة المنتج من المورد ($)<input class="in" type="number" step="0.01" name="costUsd" value="${s.costUsd}"></label>
          <label>تكلفة الشحن ($)<input class="in" type="number" step="0.01" name="shippingUsd" value="${s.shippingUsd}"></label>
          <label>نوع الهامش<select class="in" name="marginType"><option value="percent" ${s.marginType === "percent" ? "selected" : ""}>نسبة %</option><option value="fixed" ${s.marginType === "fixed" ? "selected" : ""}>مبلغ ثابت $</option></select></label>
          <label>قيمة الهامش<input class="in" type="number" step="0.1" name="marginValue" value="${s.marginValue}"></label>
          <label>الحد الأدنى للربح ($)<input class="in" type="number" step="0.1" name="minProfitUsd" value="${s.minProfitUsd}"></label>
          <label>رسوم الدفع %<input class="in" type="number" step="0.1" name="paymentFeePercent" value="${s.paymentFeePercent}"></label>
          <label>رسوم دفع ثابتة ($)<input class="in" type="number" step="0.01" name="paymentFeeFixedUsd" value="${s.paymentFeeFixedUsd}"></label>
          <label>التقريب (مثل 0.99)<input class="in" type="number" step="0.01" name="roundTo" value="${s.roundTo}"></label>
          <label>الشحن مشمول في السعر<select class="in" name="includeShippingInPrice"><option value="false" ${!s.includeShippingInPrice ? "selected" : ""}>لا، يظهر منفصلاً</option><option value="true" ${s.includeShippingInPrice ? "selected" : ""}>نعم</option></select></label>
        </form><div class="calc" id="calc"></div></div>`;
    },
    import: () => fullOnly("import"), sync: () => fullOnly("sync"), affiliate: () => fullOnly("affiliate"), ai: () => fullOnly("ai"),
    marketing: () => fullOnly("marketing"), reports: () => fullOnly("reports"), legal: () => fullOnly("legal"), users: () => fullOnly("users"),
  };

  function calc() {
    const f = $("#pf"); if (!f) return;
    const v = Object.fromEntries(new FormData(f));
    const s = { ...v, marginValue: +v.marginValue || 0, minProfitUsd: +v.minProfitUsd || 0, paymentFeePercent: Math.min(50, +v.paymentFeePercent || 0), paymentFeeFixedUsd: +v.paymentFeeFixedUsd || 0, roundTo: +v.roundTo || 0, costUsd: +v.costUsd || 0, shippingUsd: +v.shippingUsd || 0, includeShippingInPrice: v.includeShippingInPrice === "true" };
    store("rwPricing", s);
    const r = computeSalePrice(s);
    $("#calc").innerHTML = `<div><span class="muted small">سعر البيع</span><b>${usd(r.price)}</b><span class="muted small">${money(r.price * BHD)}</span></div>
      <div><span class="muted small">الشحن على العميل</span><b>${usd(r.shippingCharge)}</b><span class="muted small">${money(r.shippingCharge * BHD)}</span></div>
      <div><span class="muted small">رسوم الدفع</span><b>${usd(r.fees)}</b></div>
      <div><span class="muted small">صافي الربح</span><b style="color:${r.profit >= 0 ? "#16a34a" : "#dc2626"}">${usd(r.profit)}</b><span class="muted small">${money(r.profit * BHD)}</span></div>`;
  }

  function route() {
    const key = (location.hash.slice(1) || "dashboard");
    const v = VIEWS[key] ? key : "dashboard";
    $("#nav").innerHTML = NAV.map(([k, i, l]) => `<a href="#${k}" class="${k === v ? "on" : ""}">${i} ${l}</a>`).join("");
    $("#pageTitle").textContent = NAV.find((n) => n[0] === v)[2];
    $("#view").innerHTML = VIEWS[v]();
    $("#side").classList.remove("open");
    if (v === "pricing") { calc(); $("#pf").oninput = calc; }
    const pq = $("#pq"); if (pq) pq.oninput = () => document.querySelectorAll("#prows tr").forEach((tr) => (tr.hidden = !tr.dataset.name.includes(pq.value.toLowerCase())));
  }

  document.addEventListener("click", (e) => {
    const tg = e.target.closest("[data-toggle]");
    if (tg) { const h = hidden(); const i = h.indexOf(tg.dataset.toggle); i >= 0 ? h.splice(i, 1) : h.push(tg.dataset.toggle); store("rwHidden", h); tg.classList.toggle("on"); toast(i >= 0 ? "نُشر المنتج في المتجر" : "أُخفي المنتج من المتجر"); return; }
    const ts = e.target.closest("[data-test]");
    if (ts) { toast(ts.dataset.st === "demo" ? "المورد التجريبي يعمل (بيانات تجريبية فقط)" : `غير متصل: أضف مفاتيح ${ts.dataset.test} في النسخة الكاملة ثم اختبر الاتصال`); return; }
  });
  document.addEventListener("change", (e) => {
    const s = e.target.closest("[data-ord]");
    if (s) { const os = orders(); os[+s.dataset.ord].status = +s.value; store("rwOrders", os); toast("تم تحديث حالة الطلب"); route(); }
  });
  $("#menuBtn").onclick = () => $("#side").classList.toggle("open");
  $("#themeBtn").onclick = () => { const d = document.documentElement.classList.toggle("dark"); localStorage.rwTheme = d ? "dark" : "light"; };
  addEventListener("hashchange", route);
  route();
})();
