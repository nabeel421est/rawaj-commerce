# نشر رواج على Railway

بعد هذه الخطوات يصبح للمتجر رابط عام، مثل `https://rawaj-production.up.railway.app`، ويمكنك لاحقاً ربط نطاقك الخاص به.

يتكون المشروع على Railway من أربع خدمات:

| الخدمة | المصدر | وظيفتها |
|---|---|---|
| **Postgres** | قاعدة بيانات Railway | البيانات |
| **Redis** | Redis من Railway | الطوابير والكاش |
| **web** | مستودع GitHub، ملف `Dockerfile` | المتجر ولوحة التحكم والـ API |
| **worker** | نفس المستودع، ملف `Dockerfile.worker` | يطبّق تحديثات قاعدة البيانات، ثم المزامنة والمهام الخلفية |

## الخطوات

1. **أنشئ الحساب وربط GitHub:**
   - سجّل في [railway.com](https://railway.com) بحساب GitHub.
   - فعّل خطة Hobby.
   - عند الطلب، اسمح لـ Railway بالوصول إلى مستودع `rawaj-commerce`.
2. **أنشئ مشروعاً جديداً (New Project) وأضف الخدمات:**
   - **Database ← PostgreSQL**، واتركها باسم `Postgres`.
   - **Database ← Redis**، واتركها باسم `Redis`.
   - **GitHub Repo ← rawaj-commerce**، وسمّ الخدمة `web`.
   - مرة ثانية **GitHub Repo ← rawaj-commerce**، وسمّ الخدمة `worker`.
3. **اختر الفرع:** في إعدادات `web` و`worker` ← Source، اختر الفرع `main` بعد دمج الـ PR. قبل الدمج يمكنك اختيار `feat/phase-1-platform`.
4. **أضف متغيرات خدمة `worker`** من تبويب Variables ← Raw Editor:
   ```
   RAILWAY_DOCKERFILE_PATH=Dockerfile.worker
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   REDIS_URL=${{Redis.REDIS_URL}}
   APP_URL=https://${{web.RAILWAY_PUBLIC_DOMAIN}}
   AUTH_SECRET=...
   ENCRYPTION_KEY=...
   SEED_ADMIN_EMAIL=بريدك
   SEED_ADMIN_PASSWORD=كلمة مرور قوية (10 أحرف على الأقل، فيها أحرف وأرقام)
   SEED_SANDBOX=true
   ```
   باقي المفاتيح اختيارية، وتجد شرحها في `.env.example`: OpenAI وTap وStripe وPayPal وSMTP.
5. **أضف متغيرات خدمة `web`:** نفس المتغيرات، **ما عدا** `RAILWAY_DOCKERFILE_PATH` و`SEED_*`.
   - يجب أن تكون قيمة `AUTH_SECRET` وقيمة `ENCRYPTION_KEY` متطابقتين في الخدمتين.
   - أضف أيضاً `REQUIRE_STAFF_2FA=true` بعد أن تفعّل التحقق الثنائي لحسابك.
6. **ولّد رابطاً عاماً:** في `web` ← Settings ← Networking ← Generate Domain.
7. **انشر بالترتيب:**
   - انشر `worker` أولاً، وانتظر في السجل ظهور `[worker] started`. معنى ذلك أن قاعدة البيانات أُنشئت وحساب المالك جاهز.
   - ثم انشر `web`.
8. **ادخل إلى المتجر:**
   - المتجر: `https://رابطك/ar`
   - لوحة التحكم: `https://رابطك/admin`
   - ادخل ببريد وكلمة مرور المالك، ثم فعّل التحقق الثنائي فوراً.

## توليد المفاتيح السرية

على أي جهاز فيه OpenSSL:

```bash
openssl rand -base64 48   # AUTH_SECRET
openssl rand -hex 32      # ENCRYPTION_KEY  (احفظه، ولا تغيّره بعد الإطلاق)
```

## ملاحظات

- عند كل تحديث يُدفع إلى الفرع، تعيد Railway النشر تلقائياً.
- خدمة `worker` تطبّق تحديثات قاعدة البيانات قبل أن تبدأ.
- **النسخ الاحتياطي:** فعّل Backups لخدمة Postgres من إعداداتها في Railway.
- **النطاق الخاص:** من `web` ← Settings ← Networking ← Custom Domain، ثم حدّث `APP_URL` في الخدمتين.
- **قبل الإطلاق الفعلي:** أوقف الوضع التجريبي من الإعدادات، واتبع قائمة ما قبل الإطلاق في [دليل التشغيل](دليل-التشغيل.md).
