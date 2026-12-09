/* Rawaj static preview: storefront look and flow with demo data only (no server). */
(() => {
  const D = window.RAWAJ_DATA;
  try { const h = JSON.parse(localStorage.rwHidden || "[]"); D.products = D.products.filter((p) => !h.includes(p.slug)); } catch (e) { /* ignore */ }
  const REPO = "https://github.com/nabeel421est/rawaj-commerce";
  const AR_TITLES = {
    "pet-self-cleaning-slicker-brush": "فرشاة تمشيط للحيوانات ذاتية التنظيف",
    "car-phone-holder-magnetic": "حامل جوال مغناطيسي للسيارة",
    "baby-bottle-warmer-fast": "مدفأة رضّاعات سريعة",
    "kids-magnetic-building-tiles-60pcs": "مكعبات بناء مغناطيسية للأطفال 60 قطعة",
    "adjustable-dumbbells-pair-10kg": "زوج دمبلز قابل للتعديل 10 كغ",
    "yoga-mat-non-slip-6mm": "سجادة يوغا مانعة للانزلاق 6 مم",
    "hair-straightener-brush-ceramic": "فرشاة فرد الشعر سيراميك",
    "facial-ice-roller-stainless": "رولر ثلج للوجه ستانلس",
    "silk-sleep-eye-mask": "قناع نوم حريري للعين",
    "minimalist-leather-wallet-rfid": "محفظة جلدية رفيعة بحماية RFID",
    "men-s-lightweight-running-shoes": "حذاء جري رجالي خفيف",
    "women-s-oversized-linen-shirt": "قميص كتان نسائي واسع",
    "electric-milk-frother-handheld": "خفّاقة حليب كهربائية يدوية",
    "led-strip-lights-10m-rgb-app-control": "شريط إضاءة LED ملوّن 10 م بالتطبيق",
    "stainless-steel-insulated-water-bottle-1l": "قارورة ماء حرارية ستانلس 1 لتر",
    "ergonomic-office-chair-lumbar-cushion": "وسادة ظهر مريحة لكرسي المكتب",
    "mini-projector-1080p-home-cinema": "بروجكتر صغير 1080P للسينما المنزلية",
    "portable-20000mah-power-bank-usb-c-pd": "باور بانك 20000 مللي أمبير USB-C",
    "smart-fitness-watch-with-heart-rate-monitor": "ساعة رياضية ذكية بقياس النبض",
    "wireless-noise-cancelling-headphones": "سماعات لاسلكية بعزل الضوضاء",
  };
  const T = {
    ar: {
      brand: "رواج", search: "ابحث عن منتج…", lang: "EN",
      demo: `نسخة عرض للشكل والتجربة فقط — كل المنتجات والأسعار تجريبية [DEMO]، والدفع والحسابات ولوحة التحكم تعمل في <a href="${REPO}" target="_blank" rel="noopener">النسخة الكاملة</a>.`,
      all: "الكل", heroT: "تسوّق من <em>أفضل المتاجر العالمية</em> في مكان واحد",
      heroP: "قارن الأسعار بين الموردين، واشترِ مباشرة بالدينار البحريني أو انتقل للمتجر الأصلي بأفضل عرض.",
      pills: ["🇧🇭 أسعار بالدينار شاملة الضريبة", "🚚 تتبّع الشحنات", "⚖️ مقارنة الأسعار", "🔒 دفع آمن"],
      deals: "عروض اليوم", best: "الأعلى تقييماً", allP: "كل المنتجات", seeAll: "عرض الكل",
      sort: "ترتيب", sRel: "الأكثر صلة", sLow: "السعر: من الأقل", sHigh: "السعر: من الأعلى", sRate: "التقييم",
      empty: "لا توجد نتائج مطابقة.", reviews: "تقييم", demoB: "تجريبي",
      addCart: "أضف إلى السلة", added: "أُضيف إلى السلة", wish: "المفضلة", wished: "أُضيف إلى المفضلة", unwished: "أُزيل من المفضلة",
      alert: "نبّهني عند انخفاض السعر", offers: "مقارنة العروض", supplier: "المورد", type: "النوع", priceC: "السعر", ship: "الشحن", total: "الإجمالي", days: "التوصيل",
      dropship: "شراء من رواج", affiliate: "من المتجر الأصلي", dayU: "يوم", specs: "المواصفات", color: "اللون", black: "أسود", white: "أبيض",
      cart: "سلة التسوق", cartEmpty: "سلتك فارغة.", subtotal: "المجموع الفرعي", shipping: "الشحن", vat: "يشمل ضريبة القيمة المضافة 10٪", checkout: "إتمام الشراء",
      wishT: "المفضلة", wishEmpty: "لا توجد منتجات في المفضلة.", inFull: "هذه الخاصية تعمل في النسخة الكاملة على الخادم، وليس في نسخة العرض.",
      demoPay: "دفع تجريبي: لن يُخصم أي مبلغ ولن يُشحن أي منتج.", coT: "إتمام الشراء", coShip: "بيانات الشحن", name: "الاسم الكامل", phone: "رقم الجوال", email: "البريد الإلكتروني", city: "المدينة", addr: "العنوان (مجمع، طريق، مبنى)",
      payM: "طريقة الدفع", confirm: "تأكيد الطلب التجريبي", req: "يرجى تعبئة كل الحقول بشكل صحيح", okT: "تم إنشاء طلبك التجريبي", orderNo: "رقم الطلب", trackT: "طلباتي",
      noOrders: "لا توجد طلبات بعد.", st: ["تم الدفع (تجريبي)", "قيد التجهيز لدى المورد", "تم الشحن", "تم التوصيل"], cont: "متابعة التسوق", trackBtn: "تتبع الطلب", country: "البحرين", items: "منتجات",
      perks: [["🧭", "استيراد ذكي", "من CJ وAliExpress وAmazon وeBay وغيرها عبر الواجهات الرسمية."], ["🤖", "ذكاء اصطناعي", "إعادة كتابة وترجمة وSEO واقتراح منتجات وأسعار."], ["💳", "دفع خليجي", "BENEFIT وBenefitPay وApple Pay والبطاقات وPayPal."], ["📊", "لوحة تحكم كاملة", "مبيعات وعمولات وأرباح وتقارير PDF وExcel."]],
      footAbout: "متجر متعدد الموردين يجمع الدروبشيبنغ والعمولة ومقارنة الأسعار، مصمم للبحرين ودول الخليج.",
      footFull: "في النسخة الكاملة", footPay: "طرق الدفع", footCur: "العملات",
      feats: ["حسابات العملاء", "الدفع والطلبات", "تتبع الشحنات", "الإرجاع والاسترداد", "تنبيهات الأسعار", "البحث بالصوت والصورة", "دعم بالذكاء الاصطناعي", "لوحة التحكم"],
      footNote: "© رواج — نسخة عرض. الصور من picsum.photos لأغراض العرض فقط.",
    },
    en: {
      brand: "Rawaj", search: "Search products…", lang: "ع",
      demo: `Look-and-feel preview only. All products and prices are demo [DEMO] data; checkout, accounts and the admin run in the <a href="${REPO}" target="_blank" rel="noopener">full version</a>.`,
      all: "All", heroT: "Shop <em>the world's best stores</em> in one place",
      heroP: "Compare prices across suppliers, buy directly in BHD or go to the original store with the best offer.",
      pills: ["🇧🇭 BHD prices incl. VAT", "🚚 Shipment tracking", "⚖️ Price comparison", "🔒 Secure payment"],
      deals: "Today's deals", best: "Top rated", allP: "All products", seeAll: "See all",
      sort: "Sort", sRel: "Relevance", sLow: "Price: low to high", sHigh: "Price: high to low", sRate: "Rating",
      empty: "No matching products.", reviews: "reviews", demoB: "Demo",
      addCart: "Add to cart", added: "Added to cart", wish: "Wishlist", wished: "Added to wishlist", unwished: "Removed from wishlist",
      alert: "Alert me on price drop", offers: "Compare offers", supplier: "Supplier", type: "Type", priceC: "Price", ship: "Shipping", total: "Total", days: "Delivery",
      dropship: "Buy on Rawaj", affiliate: "Original store", dayU: "days", specs: "Specifications", color: "Color", black: "Black", white: "White",
      cart: "Shopping cart", cartEmpty: "Your cart is empty.", subtotal: "Subtotal", shipping: "Shipping", vat: "Includes 10% VAT", checkout: "Checkout",
      wishT: "Wishlist", wishEmpty: "Your wishlist is empty.", inFull: "This works in the full server version, not in this preview.",
      demoPay: "Demo payment: nothing is charged and nothing ships.", coT: "Checkout", coShip: "Shipping details", name: "Full name", phone: "Mobile number", email: "Email", city: "City", addr: "Address (block, road, building)",
      payM: "Payment method", confirm: "Place demo order", req: "Please fill in all fields correctly", okT: "Your demo order was created", orderNo: "Order number", trackT: "My orders",
      noOrders: "No orders yet.", st: ["Paid (demo)", "Being prepared by supplier", "Shipped", "Delivered"], cont: "Continue shopping", trackBtn: "Track order", country: "Bahrain", items: "items",
      perks: [["🧭", "Smart import", "From CJ, AliExpress, Amazon, eBay and more via official APIs."], ["🤖", "AI built in", "Rewriting, translation, SEO, product and price suggestions."], ["💳", "GCC payments", "BENEFIT, BenefitPay, Apple Pay, cards and PayPal."], ["📊", "Full admin", "Sales, commissions, profit, PDF and Excel reports."]],
      footAbout: "A multi-supplier store combining dropshipping, affiliate and price comparison, built for Bahrain and the GCC.",
      footFull: "In the full version", footPay: "Payments", footCur: "Currencies",
      feats: ["Customer accounts", "Checkout & orders", "Shipment tracking", "Returns & refunds", "Price alerts", "Voice & image search", "AI support", "Admin dashboard"],
      footNote: "© Rawaj — preview build. Images from picsum.photos for display only.",
    },
  };

  const S = {
    lang: localStorage.rwLang || "ar",
    cart: JSON.parse(localStorage.rwCart || "[]"),
    wish: JSON.parse(localStorage.rwWish || "[]"),
    orders: JSON.parse(localStorage.rwOrders || "[]"),
    cat: "all", q: "", sort: "rel", view: "home",
  };
  const $ = (s, r = document) => r.querySelector(s);
  const t = (k) => T[S.lang][k];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v) => new Intl.NumberFormat(S.lang === "ar" ? "ar-BH" : "en-BH", { style: "currency", currency: "BHD", minimumFractionDigits: 3 }).format(v);
  const title = (p) => (S.lang === "ar" ? AR_TITLES[p.slug] || p.title : p.title);
  const catName = (c) => (S.lang === "ar" ? c.nameAr : c.nameEn);
  const bySlug = (s) => D.products.find((p) => p.slug === s);
  const off = (p) => Math.round((1 - p.price / p.listPrice) * 100);
  const save = () => { localStorage.rwCart = JSON.stringify(S.cart); localStorage.rwWish = JSON.stringify(S.wish); localStorage.rwOrders = JSON.stringify(S.orders); counts(); };
  const counts = () => { $("#cartCount").textContent = S.cart.reduce((a, l) => a + l.qty, 0); $("#wishCount").textContent = S.wish.length; };
  let toastT;
  const toast = (m) => { const el = $("#toast"); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 2400); };

  function stars(r, n) { const f = Math.round(r); return `<span class="stars">${"★".repeat(f)}${"☆".repeat(5 - f)} <small>${r.toFixed(1)} · ${n} ${t("reviews")}</small></span>`; }
  function card(p) {
    const w = S.wish.includes(p.slug);
    return `<article class="card" data-p="${p.slug}">
      <div class="img"><img src="${p.images[0]}" alt="" loading="lazy"><span class="badge">${t("demoB")}</span>${off(p) > 0 ? `<span class="badge off">-${off(p)}%</span>` : ""}
        <button class="heart ${w ? "on" : ""}" data-wish="${p.slug}" aria-label="wishlist">${w ? "♥" : "♡"}</button></div>
      <div class="body"><div class="t">${esc(title(p))}</div>${stars(p.rating, p.ratingCount)}
        <div class="price"><b>${money(p.price)}</b><s>${money(p.listPrice)}</s></div></div></article>`;
  }
  function list() {
    let r = D.products.filter((p) => (S.cat === "all" || p.category === S.cat));
    if (S.q) { const q = S.q.toLowerCase(); r = r.filter((p) => p.title.toLowerCase().includes(q) || (AR_TITLES[p.slug] || "").includes(S.q)); }
    if (S.sort === "low") r = [...r].sort((a, b) => a.price - b.price);
    if (S.sort === "high") r = [...r].sort((a, b) => b.price - a.price);
    if (S.sort === "rate") r = [...r].sort((a, b) => b.rating - a.rating);
    return r;
  }
  function renderStatic() {
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
    $("#demoBar").innerHTML = t("demo"); $("#q").placeholder = t("search"); $("#langBtn").textContent = t("lang"); $("#ordersBtn").textContent = "📦 " + t("trackT");
    $("#featList").innerHTML = t("feats").map((f) => `<li>✓ ${f}</li>`).join("");
    $("#cats").innerHTML = [`<button class="chip ${S.cat === "all" ? "on" : ""}" data-cat="all">${t("all")}</button>`]
      .concat(D.categories.map((c) => `<button class="chip ${S.cat === c.slug ? "on" : ""}" data-cat="${c.slug}">${c.icon} ${esc(catName(c))}</button>`)).join("");
  }
  function renderMain() {
    const m = $("#main");
    const filtering = S.view === "list" || S.cat !== "all" || S.q;
    if (!filtering) {
      const deals = [...D.products].sort((a, b) => off(b) - off(a)).slice(0, 5);
      const best = [...D.products].sort((a, b) => b.rating - a.rating).slice(0, 5);
      m.innerHTML = `<section class="wrap"><div class="hero"><h1>${t("heroT")}</h1><p>${t("heroP")}</p>
          <div class="pills">${t("pills").map((x) => `<span>${x}</span>`).join("")}</div></div></section>
        <section class="wrap sec"><div class="sec-h"><h2>🔥 ${t("deals")}</h2><a href="#" data-go="list">${t("seeAll")}</a></div><div class="grid">${deals.map(card).join("")}</div></section>
        <section class="wrap sec"><div class="feats">${t("perks").map(([i, h, p]) => `<div class="feat-c"><div class="ic">${i}</div><h3>${h}</h3><p>${p}</p></div>`).join("")}</div></section>
        <section class="wrap sec"><div class="sec-h"><h2>⭐ ${t("best")}</h2><a href="#" data-go="list">${t("seeAll")}</a></div><div class="grid">${best.map(card).join("")}</div></section>`;
    } else {
      const r = list();
      const head = S.cat !== "all" ? catName(D.categories.find((c) => c.slug === S.cat)) : t("allP");
      m.innerHTML = `<section class="wrap sec"><div class="sec-h"><h2>${esc(head)} <small class="muted">(${r.length})</small></h2>
        <label class="muted small">${t("sort")}: <select id="sort" class="chip">${[["rel", "sRel"], ["low", "sLow"], ["high", "sHigh"], ["rate", "sRate"]].map(([v, k]) => `<option value="${v}" ${S.sort === v ? "selected" : ""}>${t(k)}</option>`).join("")}</select></label></div>
        ${r.length ? `<div class="grid">${r.map(card).join("")}</div>` : `<div class="empty">${t("empty")}</div>`}</section>`;
      $("#sort").onchange = (e) => { S.sort = e.target.value; renderMain(); };
    }
  }
  function openLayer(el) { $("#overlay").hidden = false; el.hidden = false; document.body.style.overflow = "hidden"; }
  function closeLayers() { ["#overlay", "#drawer", "#modal"].forEach((s) => ($(s).hidden = true)); document.body.style.overflow = ""; }

  function openProduct(slug) {
    const p = bySlug(slug); let img = 0, color = "black";
    const draw = () => {
      $("#modal").innerHTML = `<div class="box"><button class="x" data-close>×</button><div class="pd">
        <div class="gal"><div class="main"><img src="${p.images[img]}" alt=""></div><div class="thumbs">${p.images.map((s, i) => `<img src="${s}" data-img="${i}" class="${i === img ? "on" : ""}" alt="">`).join("")}</div></div>
        <div><span class="tag dz">${t("demoB")} · DEMO</span><h2>${esc(title(p))}</h2>${stars(p.rating, p.ratingCount)}
          <div style="margin:12px 0"><span class="big">${money(p.price)}</span> <s class="muted">${money(p.listPrice)}</s> <span class="tag" style="background:#fee2e2;color:#b91c1c">-${off(p)}%</span></div>
          <div class="muted small">${t("color")}</div><div class="opts">${["black", "white"].map((c) => `<button class="opt ${c === color ? "on" : ""}" data-color="${c}">${t(c)}</button>`).join("")}</div>
          <div class="acts"><button class="btn" data-add="${p.slug}">🛒 ${t("addCart")}</button><button class="btn ghost" data-wish="${p.slug}">${S.wish.includes(p.slug) ? "♥" : "♡"} ${t("wish")}</button><button class="btn ghost" data-full>🔔 ${t("alert")}</button></div>
          <h3>${t("offers")}</h3><table><tr><th>${t("supplier")}</th><th>${t("type")}</th><th>${t("priceC")}</th><th>${t("ship")}</th><th>${t("total")}</th><th>${t("days")}</th></tr>
            ${p.offers.map((o) => `<tr><td>${esc(o.supplierName)}</td><td>${o.type === "DROPSHIP" ? t("dropship") : t("affiliate")}</td><td>${money(o.price)}</td><td>${money(o.shipping)}</td><td><b>${money(o.total)}</b></td><td>${o.deliveryDaysMin}–${o.deliveryDaysMax} ${t("dayU")}</td></tr>`).join("")}</table>
          <h3>${t("specs")}</h3><table>${Object.entries(p.specs || {}).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
        </div></div></div>`;
    };
    draw(); openLayer($("#modal"));
    $("#modal").onclick = (e) => {
      const i = e.target.closest("[data-img]"); if (i) { img = +i.dataset.img; draw(); }
      const c = e.target.closest("[data-color]"); if (c) { color = c.dataset.color; draw(); }
      const a = e.target.closest("[data-add]"); if (a) addToCart(p.slug, color);
      const w = e.target.closest("[data-wish]"); if (w) { toggleWish(p.slug); draw(); }
    };
  }
  function addToCart(slug, color = "black") {
    const l = S.cart.find((x) => x.slug === slug && x.color === color);
    if (l) l.qty = Math.min(20, l.qty + 1); else S.cart.push({ slug, color, qty: 1 });
    save(); toast(t("added"));
  }
  function toggleWish(slug) {
    const i = S.wish.indexOf(slug);
    if (i >= 0) { S.wish.splice(i, 1); toast(t("unwished")); } else { S.wish.push(slug); toast(t("wished")); }
    save(); if ($("#modal").hidden) renderMain();
  }
  function openCart() {
    const lines = S.cart.map((l) => ({ ...l, p: bySlug(l.slug) })).filter((l) => l.p);
    const sub = lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    const ship = lines.length ? Math.max(...lines.map((l) => l.p.offers[0].shipping)) : 0;
    $("#drawer").innerHTML = `<div class="dh"><h3>${t("cart")}</h3><button class="x" data-close>×</button></div>
      <div class="db">${lines.length ? lines.map((l, i) => `<div class="line"><img src="${l.p.images[0]}" alt=""><div class="lt">${esc(title(l.p))}<div class="muted small">${t(l.color)} · ${money(l.p.price)}</div></div>
        <div class="qty"><button data-q="${i}" data-d="-1">−</button><b>${l.qty}</b><button data-q="${i}" data-d="1">+</button></div></div>`).join("") : `<div class="empty">${t("cartEmpty")}</div>`}</div>
      ${lines.length ? `<div class="df"><div class="row"><span>${t("subtotal")}</span><b>${money(sub)}</b></div><div class="row"><span>${t("shipping")}</span><b>${money(ship)}</b></div>
        <div class="row"><span>${t("total")}</span><b>${money(sub + ship)}</b></div><div class="muted small">${t("vat")}</div>
        <button class="btn full" id="goCheckout">${t("checkout")}</button><div class="muted small">${t("demoPay")}</div></div>` : ""}`;
    openLayer($("#drawer"));
    $("#drawer").onclick = (e) => {
      if (e.target.closest("#goCheckout")) { closeLayers(); openCheckout(); return; }
      const q = e.target.closest("[data-q]"); if (!q) return;
      const l = S.cart[+q.dataset.q]; l.qty += +q.dataset.d; if (l.qty <= 0) S.cart.splice(+q.dataset.q, 1); save(); openCart();
    };
  }
  function cartTotals() {
    const lines = S.cart.map((l) => ({ ...l, p: bySlug(l.slug) })).filter((l) => l.p);
    const sub = lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    const ship = lines.length ? Math.max(...lines.map((l) => l.p.offers[0].shipping)) : 0;
    return { lines, sub, ship, total: sub + ship };
  }
  const PAY = [["benefit", "BENEFIT"], ["benefitpay", "BenefitPay"], ["applepay", "Apple Pay"], ["card", "Visa / Mastercard"], ["paypal", "PayPal"]];
  function openCheckout() {
    const c = cartTotals(); if (!c.lines.length) return;
    $("#modal").innerHTML = `<div class="box" style="max-width:720px"><button class="x" data-close>×</button><form class="co" id="coForm" novalidate>
      <h2>${t("coT")}</h2><div class="note">${t("demoPay")}</div>
      <h3>${t("coShip")}</h3>
      <div class="fg"><label>${t("name")}<input name="name" required minlength="2"></label><label>${t("phone")}<input name="phone" dir="ltr" required inputmode="tel" pattern="[+0-9 ]{8,15}" placeholder="+973"></label></div>
      <div class="fg"><label>${t("email")}<input name="email" type="email" dir="ltr" required></label><label>${t("city")}<input name="city" required></label></div>
      <label>${t("addr")}<input name="addr" required minlength="3"></label>
      <h3>${t("payM")}</h3><div class="pays">${PAY.map(([v, l], i) => `<label class="pay"><input type="radio" name="pay" value="${v}" ${i === 0 ? "checked" : ""}> ${l}</label>`).join("")}</div>
      <div class="sum">${c.lines.map((l) => `<div class="row small"><span>${esc(title(l.p))} × ${l.qty}</span><span>${money(l.p.price * l.qty)}</span></div>`).join("")}
        <div class="row"><span>${t("shipping")}</span><b>${money(c.ship)}</b></div><div class="row"><span>${t("total")}</span><b>${money(c.total)}</b></div><div class="muted small">${t("vat")}</div></div>
      <button class="btn full" type="submit">${t("confirm")}</button></form></div>`;
    openLayer($("#modal"));
    $("#modal").onclick = null;
    $("#coForm").onsubmit = (e) => {
      e.preventDefault(); const f = e.target;
      if (!f.checkValidity()) { f.classList.add("tried"); toast(t("req")); return; }
      const d = Object.fromEntries(new FormData(f));
      const num = "RW-DEMO-" + Math.random().toString(36).slice(2, 8).toUpperCase();
      S.orders.unshift({ num, at: Date.now(), name: d.name, city: d.city, pay: PAY.find((x) => x[0] === d.pay)[1], total: c.total, items: c.lines.map((l) => ({ slug: l.slug, qty: l.qty, color: l.color })) });
      S.cart = []; save(); showOrder(num, true);
    };
  }
  function stage(o) { if (o.status != null) return o.status; const mins = (Date.now() - o.at) / 60000; return mins < 2 ? 0 : mins < 10 ? 1 : mins < 30 ? 2 : 3; }
  function showOrder(num, fresh) {
    const o = S.orders.find((x) => x.num === num); const k = stage(o);
    $("#modal").innerHTML = `<div class="box" style="max-width:620px"><button class="x" data-close>×</button><div class="co">
      ${fresh ? `<div class="ok">✓</div><h2 style="text-align:center">${t("okT")}</h2>` : `<h2>${t("trackBtn")}</h2>`}
      <div class="row"><span class="muted">${t("orderNo")}</span><b dir="ltr">${o.num}</b></div>
      <div class="row"><span class="muted">${t("payM")}</span><span>${o.pay}</span></div>
      <div class="row"><span class="muted">${t("total")}</span><b>${money(o.total)}</b></div>
      <ol class="tl">${t("st").map((s, i) => `<li class="${i <= k ? "on" : ""}">${s}</li>`).join("")}</ol>
      <div class="note">${t("demoPay")}</div>
      <button class="btn full" data-close>${t("cont")}</button></div></div>`;
    openLayer($("#modal")); $("#modal").onclick = null;
  }
  function openOrders() {
    $("#drawer").innerHTML = `<div class="dh"><h3>${t("trackT")}</h3><button class="x" data-close>×</button></div>
      <div class="db">${S.orders.length ? S.orders.map((o) => `<button class="line ord" data-ord="${o.num}"><div class="lt"><b dir="ltr">${o.num}</b><div class="muted small">${new Date(o.at).toLocaleString(S.lang === "ar" ? "ar-BH" : "en-GB")} · ${o.items.reduce((a, i) => a + i.qty, 0)} ${t("items")}</div><div class="small">${t("st")[stage(o)]}</div></div><b>${money(o.total)}</b></button>`).join("") : `<div class="empty">${t("noOrders")}</div>`}</div>`;
    openLayer($("#drawer"));
    $("#drawer").onclick = (e) => { const b = e.target.closest("[data-ord]"); if (b) { closeLayers(); showOrder(b.dataset.ord); } };
  }
  function openWish() {
    const ps = S.wish.map(bySlug).filter(Boolean);
    $("#drawer").innerHTML = `<div class="dh"><h3>${t("wishT")}</h3><button class="x" data-close>×</button></div>
      <div class="db">${ps.length ? ps.map((p) => `<div class="line" data-p="${p.slug}" style="cursor:pointer"><img src="${p.images[0]}" alt=""><div class="lt">${esc(title(p))}<div class="muted small">${money(p.price)}</div></div><button class="x" data-wish="${p.slug}">×</button></div>`).join("") : `<div class="empty">${t("wishEmpty")}</div>`}</div>`;
    openLayer($("#drawer"));
    $("#drawer").onclick = (e) => {
      const w = e.target.closest("[data-wish]"); if (w) { e.stopPropagation(); toggleWish(w.dataset.wish); openWish(); return; }
      const p = e.target.closest("[data-p]"); if (p) { closeLayers(); openProduct(p.dataset.p); }
    };
  }

  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]"); if (go) { e.preventDefault(); S.view = go.dataset.go; S.cat = "all"; S.q = ""; $("#q").value = ""; renderStatic(); renderMain(); scrollTo(0, 0); return; }
    if (e.target.closest("[data-close]") || e.target.id === "overlay") { closeLayers(); return; }
    if (e.target.closest("[data-full]")) { toast(t("inFull")); return; }
    const cat = e.target.closest("[data-cat]"); if (cat) { S.cat = cat.dataset.cat; S.view = "list"; renderStatic(); renderMain(); return; }
    if (e.target.closest("#main")) {
      const w = e.target.closest("[data-wish]"); if (w) { e.stopPropagation(); toggleWish(w.dataset.wish); return; }
      const c = e.target.closest("[data-p]"); if (c) openProduct(c.dataset.p);
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLayers(); });
  $("#searchForm").onsubmit = (e) => { e.preventDefault(); S.q = $("#q").value.trim(); S.view = "list"; renderMain(); };
  $("#langBtn").onclick = () => { S.lang = S.lang === "ar" ? "en" : "ar"; localStorage.rwLang = S.lang; renderStatic(); renderMain(); };
  $("#themeBtn").onclick = () => { const d = document.documentElement.classList.toggle("dark"); localStorage.rwTheme = d ? "dark" : "light"; };
  $("#cartBtn").onclick = openCart;
  $("#wishBtn").onclick = openWish;
  $("#ordersBtn").onclick = openOrders;

  renderStatic(); renderMain(); counts();
})();
