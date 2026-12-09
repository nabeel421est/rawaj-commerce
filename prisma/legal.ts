/** Starter legal templates (AR/EN). Must be reviewed by a lawyer for each target country before launch. */
export const LEGAL: Record<string, { ar: [string, string]; en: [string, string] }> = {
  privacy: {
    ar: ["سياسة الخصوصية", `<p>يلتزم {{legalName}} ("{{storeName}}") بحماية بياناتك الشخصية وفق قانون حماية البيانات الشخصية في مملكة البحرين (القانون رقم 30 لسنة 2018) والأنظمة المعمول بها في دول الخليج.</p>
<h2>البيانات التي نجمعها</h2><ul><li>بيانات الحساب: الاسم، البريد الإلكتروني، رقم الهاتف.</li><li>بيانات الطلب والشحن: العنوان وتفاصيل المنتجات.</li><li>بيانات تقنية: معرّف زائر مجهول، الصفحات التي تمت زيارتها، نوع المتصفح.</li></ul>
<h2>بيانات الدفع</h2><p>لا نخزّن بيانات البطاقات البنكية. تتم المدفوعات عبر بوابات دفع مرخصة ومتوافقة مع معيار PCI-DSS.</p>
<h2>كيف نستخدم البيانات</h2><ul><li>تنفيذ الطلبات وتسليمها عبر الموردين وشركات الشحن.</li><li>خدمة العملاء والإشعارات المتعلقة بالطلب.</li><li>التسويق، فقط بعد موافقتك، ويمكنك إلغاء الاشتراك في أي وقت.</li></ul>
<h2>مشاركة البيانات</h2><p>نشارك الحد الأدنى من البيانات اللازمة مع الموردين وشركات الشحن وبوابات الدفع لتنفيذ طلبك. لا نبيع بياناتك.</p>
<h2>حقوقك</h2><p>يحق لك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها بالتواصل معنا على {{email}}.</p>`],
    en: ["Privacy Policy", `<p>{{legalName}} ("{{storeName}}") protects your personal data in accordance with Bahrain's Personal Data Protection Law (Law No. 30 of 2018) and applicable GCC regulations.</p><h2>Data we collect</h2><ul><li>Account data: name, email, phone.</li><li>Order and shipping data.</li><li>Technical data: anonymous visitor id, pages visited, browser type.</li></ul><h2>Payment data</h2><p>We never store card details. Payments are processed by licensed, PCI-DSS compliant gateways.</p><h2>Sharing</h2><p>We share only the minimum data needed with suppliers, carriers and payment providers to fulfil your order. We do not sell your data.</p><h2>Your rights</h2><p>Contact {{email}} to access, correct or delete your data.</p>`],
  },
  terms: {
    ar: ["الشروط والأحكام", `<p>باستخدامك لموقع {{storeName}} فإنك توافق على هذه الشروط.</p>
<h2>طبيعة المنصة</h2><p>تعرض المنصة نوعين من المنتجات: (1) منتجات تُباع عبر متجرنا ويُشحن الطلب من المورد مباشرة إليك (دروب شيبنج)، و(2) منتجات يتم شراؤها من متاجر خارجية عبر روابط تسويق بالعمولة، وفي هذه الحالة يكون التاجر الخارجي هو البائع والمسؤول عن الطلب.</p>
<h2>الأسعار</h2><p>الأسعار المعروضة بالعملة المختارة وتشمل/لا تشمل ضريبة القيمة المضافة حسب الدولة كما هو موضح عند الدفع. قد تتغير أسعار المتاجر الخارجية دون إشعار.</p>
<h2>الطلبات</h2><p>يُعتبر الطلب مؤكداً بعد نجاح الدفع. نحتفظ بحق إلغاء الطلب واسترداد المبلغ كاملاً في حال عدم توفر المنتج لدى المورد.</p>
<h2>القانون الواجب التطبيق</h2><p>تخضع هذه الشروط لقوانين مملكة البحرين، بما فيها قانون حماية المستهلك وقانون الخطابات والمعاملات الإلكترونية.</p>`],
    en: ["Terms & Conditions", `<p>By using {{storeName}} you agree to these terms.</p><h2>Nature of the platform</h2><p>We list (1) products sold by our store and shipped directly from the supplier (dropshipping) and (2) products purchased on external stores via affiliate links, where the external merchant is the seller of record.</p><h2>Prices</h2><p>Prices are shown in your selected currency; VAT treatment per country is shown at checkout. External store prices may change without notice.</p><h2>Orders</h2><p>An order is confirmed once payment succeeds. We may cancel and fully refund if the supplier cannot fulfil it.</p><h2>Governing law</h2><p>These terms are governed by the laws of the Kingdom of Bahrain.</p>`],
  },
  shipping: {
    ar: ["سياسة الشحن", `<p>تُشحن منتجات الدروب شيبنج مباشرة من مستودعات الموردين الدوليين إلى عنوانك.</p><ul><li>مدة التوصيل التقديرية تظهر في صفحة كل منتج، وتتراوح عادة بين 7 و20 يوم عمل.</li><li>تكلفة الشحن تُحسب عند الدفع، ويُقدَّم شحن مجاني فوق حد معين إن كان مفعّلاً.</li><li>قد تُشحن الطلبات متعددة المنتجات في أكثر من طرد.</li><li>رسوم الجمارك: نوضح للعميل أي رسوم جمركية محتملة وفق أنظمة دولته.</li><li>رقم التتبع يُرسل بالبريد ويظهر في صفحة "تتبع الطلب".</li></ul>`],
    en: ["Shipping Policy", `<p>Dropship items ship directly from international supplier warehouses.</p><ul><li>Estimated delivery is shown on each product (typically 7–20 business days).</li><li>Shipping is calculated at checkout; free shipping may apply above a threshold.</li><li>Multi-item orders may arrive in separate parcels.</li><li>Tracking numbers are emailed and shown on the Track Order page.</li></ul>`],
  },
  returns: {
    ar: ["سياسة الاسترجاع والاسترداد", `<p>يحق لك طلب الاسترجاع خلال 14 يوماً من استلام المنتج وفق قانون حماية المستهلك، بشرط أن يكون المنتج بحالته الأصلية.</p><ul><li>المنتجات التالفة أو المخالفة للوصف: استرداد كامل يشمل الشحن.</li><li>يتم الاسترداد بنفس وسيلة الدفع خلال 7–14 يوم عمل من الموافقة.</li><li>لتقديم طلب: من "حسابي" ← "طلباتي" ← "طلب استرجاع".</li><li>منتجات روابط العمولة تخضع لسياسة المتجر الخارجي البائع.</li></ul>`],
    en: ["Returns & Refunds", `<p>You may request a return within 14 days of delivery if the item is in its original condition.</p><ul><li>Damaged or not-as-described items: full refund including shipping.</li><li>Refunds go to the original payment method within 7–14 business days of approval.</li><li>Request from My Account → Orders → Request a return.</li><li>Affiliate products follow the external seller's policy.</li></ul>`],
  },
  "affiliate-disclosure": {
    ar: ["الإفصاح عن روابط التسويق بالعمولة", `<p>بعض المنتجات المعروضة في {{storeName}} مرتبطة بروابط تسويق بالعمولة لمتاجر خارجية مثل Amazon وAliExpress وeBay وغيرها. عند الشراء عبر هذه الروابط قد نحصل على عمولة من المتجر دون أي تكلفة إضافية عليك.</p><p>في هذه الحالة يتم الشراء والدفع وخدمة ما بعد البيع لدى المتجر الخارجي وهو البائع المسؤول عن الطلب. نوضح ذلك بجانب كل منتج بعبارة "اشترِ من..." ورمز ↗.</p><p>بصفتنا مشاركاً في برنامج Amazon Associates وغيره، نحصل على عمولة من المشتريات المؤهلة.</p>`],
    en: ["Affiliate Disclosure", `<p>Some products on {{storeName}} link to external stores (Amazon, AliExpress, eBay and others) through affiliate links. If you buy through them we may earn a commission at no extra cost to you.</p><p>For those products the external store is the seller responsible for payment, delivery and after-sales service; this is indicated next to each product ("Buy at ..." ↗).</p><p>As an Amazon Associate and member of other affiliate programs we earn from qualifying purchases.</p>`],
  },
  cookies: {
    ar: ["سياسة ملفات تعريف الارتباط", `<ul><li><b>ضرورية:</b> الجلسة، السلة، اللغة والعملة، معرّف زائر مجهول — لا يمكن تعطيلها.</li><li><b>تسويقية وتحليلية:</b> Meta Pixel، TikTok Pixel، Google Analytics/Ads، Snapchat Pixel — لا تُحمَّل إلا بعد موافقتك عبر شريط الموافقة.</li></ul><p>يمكنك سحب الموافقة بمسح ملفات الارتباط من المتصفح.</p>`],
    en: ["Cookie Policy", `<ul><li><b>Essential:</b> session, cart, language/currency, anonymous visitor id.</li><li><b>Marketing & analytics:</b> Meta, TikTok, Google, Snapchat pixels — loaded only after you consent.</li></ul><p>You can withdraw consent by clearing cookies in your browser.</p>`],
  },
  "seller-identity": {
    ar: ["هوية البائع والمسؤول عن تنفيذ الطلب", `<p><b>البائع:</b> {{legalName}}<br><b>السجل التجاري:</b> {{cr}}<br><b>الرقم الضريبي:</b> {{vat}}<br><b>العنوان:</b> {{address}}</p><p><b>منتجات الدروب شيبنج</b> (زر "أضف إلى السلة"): البائع هو {{legalName}} ويُشحن المنتج من المورد. نحن مسؤولون عن الطلب والاسترجاع.</p><p><b>منتجات العمولة</b> (زر "اشترِ من..."): البائع هو المتجر الخارجي الظاهر اسمه، وهو المسؤول عن تنفيذ الطلب.</p>`],
    en: ["Seller Identity", `<p><b>Seller:</b> {{legalName}}<br><b>CR:</b> {{cr}}<br><b>VAT:</b> {{vat}}<br><b>Address:</b> {{address}}</p><p><b>Dropship products</b> ("Add to cart"): sold by {{legalName}}, shipped by the supplier; we are responsible for the order and returns.</p><p><b>Affiliate products</b> ("Buy at ..."): sold by the named external store, which is responsible for fulfilment.</p>`],
  },
  contact: {
    ar: ["تواصل معنا", `<p>البريد الإلكتروني: {{email}}<br>الهاتف: {{phone}}<br>واتساب: {{whatsapp}}<br>العنوان: {{address}}</p><p>ساعات العمل: الأحد – الخميس، 9 صباحاً – 6 مساءً (بتوقيت البحرين).</p>`],
    en: ["Contact Us", `<p>Email: {{email}}<br>Phone: {{phone}}<br>WhatsApp: {{whatsapp}}<br>Address: {{address}}</p><p>Hours: Sun–Thu, 9am–6pm (Bahrain time).</p>`],
  },
};
