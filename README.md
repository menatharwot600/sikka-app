<div align="center">

# سكة (Sikka)
### نوصّلها لحد بابك

</div>

---

## الحالة الحالية

المشروع دلوقتي **مش نسخة تصفح/Mock** — كل الشاشات متوصلة فعلياً بـ Supabase (قراءة/كتابة/Realtime حقيقيين):

- ✅ تسجيل دخول / حساب جديد (عميل / دليفري) — `AuthScreen`
- ✅ شاشة العميل: إنشاء أوردر + متابعة الحالة لايف — `CustomerScreen`
- ✅ شاشة الدليفري: قائمة الأوردرات المتاحة + أخد أوردر + تحديث حالته — `CourierScreen`
- ✅ نظام محفظة كامل للدليفري (شحن/سحب/خصم رسوم 2 جنيه لكل أوردر) — `WalletScreen`
- ✅ لوحة تحكم أدمن منفصلة تماماً (`admin.html`) — إحصائيات، كل الأوردرات، كل المستخدمين، مراجعة طلبات الشحن/السحب — `AdminScreen` + `UserDetailScreen`
- ✅ توجيه تلقائي حسب `role` بعد تسجيل الدخول (مش مجرد مُبدّل شاشات)
- ⬜ لسه ناقص: "نسيت كلمة السر"، PWA (manifest + service worker)، النشر (Deployment)، Tests

---

## هيكل المشروع

```
seka-app/
├── index.html                    ← نقطة دخول الأبليكيشن العادية (عميل/دليفري)
├── admin.html                    ← نقطة دخول منفصلة تماماً للوحة الأدمن
├── package.json
├── vite.config.js                ← بندلين منفصلين: main (index.html) + admin (admin.html)
├── .env.example                  ← انسخه لـ .env وحط فيه بيانات Supabase الحقيقية
├── .gitignore
│
├── public/
│   ├── seka-logo.png
│   └── seka-icon.png
│
├── src/
│   ├── main.jsx                   ← نقطة دخول React للأبليكيشن العادية
│   ├── App.jsx                    ← توجيه حسب role: auth / customer / courier
│   ├── admin-main.jsx             ← نقطة دخول React للوحة الأدمن
│   ├── AdminApp.jsx               ← حراسة الدخول (لازم role='admin') + توجيه
│   ├── components/
│   │   ├── AuthScreen.jsx         ← تسجيل دخول / حساب جديد
│   │   ├── CustomerScreen.jsx     ← شاشة العميل
│   │   ├── CourierScreen.jsx      ← شاشة الدليفري
│   │   ├── WalletScreen.jsx       ← محفظة الدليفري (شحن/سحب)
│   │   ├── AdminScreen.jsx        ← لوحة تحكم الأدمن
│   │   ├── UserDetailScreen.jsx   ← تفاصيل مستخدم من داخل لوحة الأدمن
│   │   └── PaymentLogos.jsx
│   └── lib/
│       └── supabaseClient.js      ← عميل Supabase (بيقرا من .env)
│
└── docs/
    ├── project-spec.md            ← السبيك العام للمشروع
    ├── login-screen-spec.md       ← سبيك شاشة الدخول
    ├── brand-guide.html           ← دليل الهوية البصرية
    └── supabase-schema.sql        ← كل جداول/دوال/سياسات RLS (idempotent — آمن تشغله أكتر من مرة)
```

---

## تشغيل المشروع محلياً

```bash
npm install
npm run dev
```

هيفتح على `http://localhost:5173` (الأبليكيشن العادية) و `http://localhost:5173/admin.html` (لوحة الأدمن).

قبل ما تشغّل، لازم:
1. تنسخ `.env.example` لـ `.env` وتحط فيه `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` من مشروعك على Supabase (Settings > API).
2. تشغّل `docs/supabase-schema.sql` كامل في Supabase SQL Editor (آمن تشغله أكتر من مرة لو حصل تحديث).

---

## لوحة تحكم الأدمن

`admin.html` صفحة مستقلة بالكامل عن الأبليكيشن (`index.html`) — بندل JS منفصل، مفيش أي رابط ليها من شاشة العميل/الدليفري، ومفيش فيها تسجيل حساب جديد ولا اختيار دور.

**خطوات التفعيل:**
1. شغّل `docs/supabase-schema.sql` في Supabase SQL Editor (لو لسه ما شغلتوش).
2. سجّل حساب عادي (عميل أو دليفري) من الأبليكيشن العادية بإيميل هتستخدمه كأدمن.
3. في Supabase SQL Editor شغّل (غيّر الإيميل):
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'admin@example.com');
   ```
4. ادخل على `/admin.html` بنفس الإيميل وكلمة السر.

اللوحة بتوريك: إحصائيات سريعة، كل الأوردرات مع فلترة/بحث/إلغاء/حذف، كل المستخدمين مع أرصدتهم، ومراجعة طلبات الشحن والسحب — وكله لايف (Realtime).

---

## اللي لسه ناقص

1. **"نسيت كلمة السر"** — شاشة الدخول دلوقتي فيها تسجيل دخول/حساب جديد بس، من غير مسار استرجاع الباسورد.
2. **PWA** — مفيش `manifest.json` ولا service worker لسه؛ التطبيق شغال كموقع ويب عادي مش قابل للتثبيت كأبليكيشن.
3. **النشر (Deployment)** — لسه محلي بس، مفيش رفع على Vercel/Netlify.
4. **Tests** — مفيش اختبارات آلية.
5. ملحوظة توثيق: السبيك الأصلي (`docs/project-spec.md`) بيذكر Tailwind CSS كجزء من الـ Tech Stack، لكن الشاشات فعلياً بتستخدم inline styles / `<style>` tags جوه كل component — مفيش Tailwind متثبت أو متستخدم حالياً. لو حابب تفضل الطريقة دي، يفضل تتحدث الـ Tech Stack في السبيك كذلك.

<div align="center">

**سكة** — نوصّلها لحد بابك

</div>
