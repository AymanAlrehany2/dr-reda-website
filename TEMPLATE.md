# تمبلت موقع دكتور (MEDVO)

موقع أسترو ثابت، كل بيانات الدكتور فيه في ملف واحد، ومعاه لوحة تحكم للسيو على `/admin/`.

## موقع لعميل جديد

1. اعمل ريبو جديد من الريبو ده (أو انسخه)، وغيّر اسم الفرع الأساسي لـ `main`.
2. عدّل `src/content/settings/doctor.json`: الاسم واللقب، النصوص، الصور، التليفونات، الواتساب، الفروع والمواعيد، السوشيال، الألوان (`theme`)، الدومين (`site.url`)، وبيانات الحجز (`booking`). سيب `hmcApi` فاضي لو العميل مش على السيستم، والحجز هيروح للشيت بس.
3. عدّل `site.cmsRepo` لاسم الريبو الجديد.
4. محتوى التخصص في ملفات منفصلة: `src/data/specialties.ts` و`src/data/specialty-content.json` و`src/data/cases.ts` و`src/data/videos.json` والمقالات في `src/content/blog/`.
5. حط الصور في `public/images/` بنفس الأسماء اللي في `doctor.json`.
6. عدّل `src/content/settings/seo.json` (عناوين وأوصاف الصفحات) أو سيبها للي شغال سيو من اللوحة.
7. `npm ci && npm run build` للتجربة.

## النشر على Hostinger

- ملف `.github/workflows/deploy.yml` بيبني الموقع مع كل تعديل على `main` ويحط الناتج في فرع `deploy`.
- في Hostinger: Git deployment من فرع `deploy` مع تفعيل النشر التلقائي (Auto deployment / webhook).

## لوحة التحكم (Decap CMS)

اللوحة على `https://الدومين/admin/`. اللي شغال سيو بيدخل بحساب GitHub، ويقدر:
- يكتب مقالات جديدة ويعدّلها ويحفظها كمسودة.
- يعدّل عنوان ووصف كل صفحة في جوجل.
- يحط كود Search Console وGoogle Analytics وMeta Pixel.

كل حفظ بيعمل commit على `main`، والموقع بيتحدث لوحده بعد دقيقتين تقريبًا.

### إعداد مرة واحدة لكل MEDVO

1. اعمل GitHub OAuth App من حساب MEDVO:
   - Homepage URL: `https://cms-auth.medvosolutions.com`
   - Authorization callback URL: `https://cms-auth.medvosolutions.com/callback.php`
2. اعمل ساب دومين `cms-auth.medvosolutions.com` على Hostinger، وارفع ملفات `tools/cms-auth/` فيه.
3. انسخ `config.sample.php` لـ `config.php` على السيرفر، وحط فيه Client ID وClient Secret، وضيف دومين كل عميل في `allowed_origins`.

### لكل عميل

1. ضيف دومين العميل في `allowed_origins` في `config.php`.
2. ضيف حساب GitHub بتاع اللي شغال سيو كـ collaborator (Write) على ريبو العميل.

## ملاحظات

- `/admin/` مستبعدة من السايت ماب وجوجل.
- السكيما (Physician وMedicalClinic وFAQ وBreadcrumb) والـ canonical والسايت ماب بيتعملوا تلقائيًا من الإعدادات.
