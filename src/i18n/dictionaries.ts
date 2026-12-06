/** Storefront dictionaries. To add a language: copy `en`, translate, add to LOCALES and the Language table. */
const ar = {
  dir: "rtl", search: "ابحث عن منتج، ماركة أو فئة...", searchBtn: "بحث", voiceSearch: "بحث صوتي", imageSearch: "بحث بالصورة",
  categories: "الأقسام", deals: "عروض اليوم", bestSellers: "الأكثر مبيعاً", trending: "الرائج الآن", compare: "مقارنة الأسعار", wishlist: "المفضلة",
  cart: "السلة", account: "حسابي", login: "تسجيل الدخول", register: "إنشاء حساب", logout: "تسجيل الخروج", track: "تتبع الطلب", orders: "طلباتي",
  addToCart: "أضف إلى السلة", buyAt: "اشترِ من", buyNow: "اشترِ الآن", outOfStock: "غير متوفر", inStock: "متوفر", from: "من", offers: "عروض",
  shipping: "الشحن", freeShipping: "شحن مجاني", delivery: "التوصيل", days: "يوم", seller: "البائع", soldBy: "يباع ويُشحن بواسطة",
  soldByUs: "يُباع عبر متجرنا ويُشحن من المورد", soldExternal: "يتم الشراء من المتجر الأصلي — قد نحصل على عمولة",
  description: "الوصف", specs: "المواصفات", reviews: "التقييمات والمراجعات", writeReview: "اكتب مراجعة", noReviews: "لا توجد مراجعات بعد",
  priceAlert: "نبّهني عند انخفاض السعر", priceAlertSet: "سنرسل لك تنبيهاً عند انخفاض السعر", email: "البريد الإلكتروني", password: "كلمة المرور", name: "الاسم",
  subtotal: "المجموع الفرعي", tax: "ضريبة القيمة المضافة", discount: "الخصم", total: "الإجمالي", coupon: "كوبون الخصم", apply: "تطبيق", checkout: "إتمام الطلب",
  emptyCart: "سلتك فارغة", continueShopping: "متابعة التسوق", remove: "حذف", quantity: "الكمية", payWith: "الدفع عبر",
  fullName: "الاسم الكامل", phone: "رقم الهاتف", country: "الدولة", city: "المدينة", province: "المحافظة / المنطقة", address: "العنوان", address2: "تفاصيل إضافية", postalCode: "الرمز البريدي",
  placeOrder: "تأكيد والدفع", orderNumber: "رقم الطلب", status: "الحالة", trackOrder: "تتبع", demo: "تجريبي", demoNotice: "هذا منتج تجريبي لأغراض الاختبار وليس منتجاً حقيقياً",
  all: "الكل", sortBy: "ترتيب حسب", relevance: "الأكثر صلة", priceLow: "السعر: من الأقل", priceHigh: "السعر: من الأعلى", newest: "الأحدث", rating: "التقييم",
  noResults: "لا توجد نتائج", viewAll: "عرض الكل", heroTitle: "تسوّق من أفضل المتاجر العالمية في مكان واحد", heroSub: "قارن الأسعار، اكتشف الرائج، واحصل على أفضل عرض مع شحن إلى الخليج",
  shopNow: "تسوّق الآن", bestOffer: "أفضل عرض", totalWithShipping: "الإجمالي مع الشحن", merchant: "التاجر", source: "المصدر", goToStore: "اذهب للمتجر",
  support: "خدمة العملاء", supportHello: "مرحباً! كيف يمكنني مساعدتك؟ لتتبع طلب أرسل رقم الطلب والبريد الإلكتروني.", send: "إرسال", typeMessage: "اكتب رسالتك...",
  newsletter: "اشترك في النشرة البريدية", subscribe: "اشترك", subscribed: "تم الاشتراك بنجاح", cookies: "نستخدم ملفات تعريف الارتباط لتحسين تجربتك وقياس الإعلانات بعد موافقتك.",
  accept: "موافق", reject: "رفض", legal: "السياسات", privacy: "سياسة الخصوصية", terms: "الشروط والأحكام", shippingPolicy: "سياسة الشحن", returnsPolicy: "سياسة الاسترجاع",
  affiliateDisclosure: "الإفصاح عن روابط العمولة", cookiePolicy: "سياسة ملفات الارتباط", contact: "تواصل معنا", sellerIdentity: "هوية البائع",
  darkMode: "الوضع الليلي", language: "English", currency: "العملة", added: "تمت الإضافة", saved: "تم الحفظ", error: "حدث خطأ", loading: "جارٍ التحميل...",
  requestReturn: "طلب استرجاع", reason: "السبب", submit: "إرسال", twoFactor: "المصادقة الثنائية", code: "الرمز", verify: "تحقق",
  install: "ثبّت التطبيق", priceHistory: "سجل الأسعار", options: "الخيارات", lowestPrice: "أقل سعر", compareTitle: "قارن الأسعار بين المتاجر",
  compareHint: "اختر منتجاً لمقارنة سعره بين المتاجر المختلفة مع تكلفة الشحن ومدة التوصيل.", footerAbout: "منصة تسوق مستقلة تجمع منتجات من متاجر عالمية موثوقة.",
};
type Dict = { [K in keyof typeof ar]: string };
const en: Dict = {
  dir: "ltr", search: "Search products, brands or categories...", searchBtn: "Search", voiceSearch: "Voice search", imageSearch: "Search by image",
  categories: "Categories", deals: "Today's deals", bestSellers: "Best sellers", trending: "Trending now", compare: "Compare prices", wishlist: "Wishlist",
  cart: "Cart", account: "My account", login: "Sign in", register: "Create account", logout: "Sign out", track: "Track order", orders: "My orders",
  addToCart: "Add to cart", buyAt: "Buy at", buyNow: "Buy now", outOfStock: "Out of stock", inStock: "In stock", from: "From", offers: "offers",
  shipping: "Shipping", freeShipping: "Free shipping", delivery: "Delivery", days: "days", seller: "Seller", soldBy: "Sold & shipped by",
  soldByUs: "Sold by our store, shipped from the supplier", soldExternal: "Purchased on the original store — we may earn a commission",
  description: "Description", specs: "Specifications", reviews: "Ratings & reviews", writeReview: "Write a review", noReviews: "No reviews yet",
  priceAlert: "Alert me when the price drops", priceAlertSet: "We'll email you when the price drops", email: "Email", password: "Password", name: "Name",
  subtotal: "Subtotal", tax: "VAT", discount: "Discount", total: "Total", coupon: "Coupon code", apply: "Apply", checkout: "Checkout",
  emptyCart: "Your cart is empty", continueShopping: "Continue shopping", remove: "Remove", quantity: "Quantity", payWith: "Pay with",
  fullName: "Full name", phone: "Phone", country: "Country", city: "City", province: "Governorate / Region", address: "Address", address2: "Address details", postalCode: "Postal code",
  placeOrder: "Confirm & pay", orderNumber: "Order number", status: "Status", trackOrder: "Track", demo: "Demo", demoNotice: "This is a demo product for testing — not a real listing",
  all: "All", sortBy: "Sort by", relevance: "Most relevant", priceLow: "Price: low to high", priceHigh: "Price: high to low", newest: "Newest", rating: "Rating",
  noResults: "No results", viewAll: "View all", heroTitle: "Shop the world's best stores in one place", heroSub: "Compare prices, discover trends and get the best deal shipped to the Gulf",
  shopNow: "Shop now", bestOffer: "Best offer", totalWithShipping: "Total incl. shipping", merchant: "Merchant", source: "Source", goToStore: "Go to store",
  support: "Customer service", supportHello: "Hi! How can I help? To track an order send the order number and email.", send: "Send", typeMessage: "Type your message...",
  newsletter: "Subscribe to our newsletter", subscribe: "Subscribe", subscribed: "Subscribed!", cookies: "We use cookies to improve your experience and, with your consent, measure ads.",
  accept: "Accept", reject: "Reject", legal: "Policies", privacy: "Privacy policy", terms: "Terms & conditions", shippingPolicy: "Shipping policy", returnsPolicy: "Returns & refunds",
  affiliateDisclosure: "Affiliate disclosure", cookiePolicy: "Cookie policy", contact: "Contact us", sellerIdentity: "Seller identity",
  darkMode: "Dark mode", language: "العربية", currency: "Currency", added: "Added", saved: "Saved", error: "Something went wrong", loading: "Loading...",
  requestReturn: "Request a return", reason: "Reason", submit: "Submit", twoFactor: "Two-factor authentication", code: "Code", verify: "Verify",
  install: "Install app", priceHistory: "Price history", options: "Options", lowestPrice: "Lowest price", compareTitle: "Compare prices across stores",
  compareHint: "Pick a product to compare its price across stores including shipping and delivery time.", footerAbout: "An independent shopping platform bringing together products from trusted global stores.",
};

export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DICTS: Record<Locale, Dict> = { ar, en };
export const getDict = (l: string): Dict => DICTS[(LOCALES as readonly string[]).includes(l) ? (l as Locale) : "ar"];
export const isLocale = (l: string): l is Locale => (LOCALES as readonly string[]).includes(l);
export type { Dict };
