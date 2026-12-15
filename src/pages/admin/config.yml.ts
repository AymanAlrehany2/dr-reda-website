// Builds the dashboard (Decap CMS) settings from the doctor's settings file,
// so a new doctor needs no change here. YAML accepts JSON, so we write JSON.
import type { APIRoute } from 'astro';
import { settings } from '../../data/site';
import { specialties } from '../../data/specialties';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
const demo = process.env.CMS_DEMO === '1';

const backend = demo
  ? { name: 'test-repo' }
  : {
      name: 'github',
      repo: settings.site.cmsRepo,
      branch: settings.site.cmsBranch || 'main',
      base_url: settings.site.cmsAuthUrl,
      auth_endpoint: 'auth.php',
      commit_messages: {
        create: 'مقال جديد: {{slug}}',
        update: 'تعديل: {{slug}}',
        delete: 'حذف: {{slug}}',
        uploadMedia: 'رفع صورة: {{path}}',
        deleteMedia: 'حذف صورة: {{path}}',
      },
    };

const seoFields = [
  { label: 'العنوان في جوجل', name: 'title', widget: 'string', hint: 'يفضّل ألا يزيد عن 60 حرفًا تقريبًا.' },
  { label: 'الوصف في جوجل', name: 'description', widget: 'text', hint: 'يفضّل بين 120 و160 حرفًا، ويذكر الخدمة والمكان.' },
];

const config = {
  backend,
  locale: 'ar',
  site_url: settings.site.url,
  display_url: settings.site.url,
  media_folder: 'public/images/blog',
  public_folder: `${base}/images/blog`,
  collections: [
    {
      name: 'blog',
      label: 'المقالات',
      label_singular: 'مقال',
      description: 'كل مقال يتنشر على الموقع تلقائيًا بعد الحفظ بدقيقتين تقريبًا.',
      folder: 'src/content/blog',
      extension: 'md',
      format: 'frontmatter',
      create: true,
      slug: '{{fields.permalink}}',
      identifier_field: 'title',
      summary: '{{title}} · {{date}}',
      sortable_fields: ['date', 'title'],
      view_filters: [{ label: 'مسودات', field: 'draft', pattern: true }],
      fields: [
        { label: 'عنوان المقال', name: 'title', widget: 'string' },
        {
          label: 'رابط المقال (بالإنجليزي)',
          name: 'permalink',
          widget: 'string',
          hint: 'حروف إنجليزية صغيرة وأرقام وشرطة فقط، مثل knee-pain-causes. لا يتغير بعد النشر.',
          pattern: ['^[a-z0-9]+(-[a-z0-9]+)*$', 'حروف إنجليزية صغيرة وأرقام وشرطة فقط'],
        },
        { label: 'العنوان في جوجل (اختياري)', name: 'seoTitle', widget: 'string', required: false, hint: 'لو فاضي، يظهر عنوان المقال واسم الدكتور.' },
        { label: 'الوصف في جوجل', name: 'description', widget: 'text', hint: 'يفضّل بين 120 و160 حرفًا.' },
        { label: 'القسم', name: 'category', widget: 'select', options: settings.blogCategories },
        {
          label: 'التخصص المرتبط',
          name: 'specialty',
          widget: 'select',
          required: false,
          hint: 'المقال يظهر في صفحة التخصص ده.',
          options: specialties.map((s) => ({ label: s.name, value: s.slug })),
        },
        { label: 'تاريخ النشر', name: 'date', widget: 'datetime', format: 'YYYY-MM-DD', date_format: 'YYYY-MM-DD', time_format: false },
        { label: 'تاريخ المراجعة الطبية', name: 'reviewed', widget: 'datetime', format: 'YYYY-MM-DD', date_format: 'YYYY-MM-DD', time_format: false, required: false },
        { label: 'صورة المشاركة (اختياري)', name: 'image', widget: 'image', required: false, hint: 'تظهر لما حد يشارك المقال. مقاس 1200×630.' },
        { label: 'مسودة (لا تُنشر)', name: 'draft', widget: 'boolean', default: false, required: false },
        { label: 'نص المقال', name: 'body', widget: 'markdown' },
      ],
    },
    {
      name: 'seo',
      label: 'السيو',
      files: [
        {
          name: 'pages',
          label: 'عناوين وأوصاف الصفحات',
          file: 'src/content/settings/seo.json',
          fields: [
            {
              label: 'الصفحات',
              name: 'pages',
              widget: 'list',
              allow_add: false,
              allow_remove: false,
              allow_reorder: false,
              collapsed: true,
              summary: '{{fields.label}}',
              fields: [
                { label: 'الرابط', name: 'path', widget: 'hidden' },
                { label: 'الصفحة', name: 'label', widget: 'hidden' },
                ...seoFields,
              ],
            },
            { label: 'كود تأكيد Google Search Console', name: 'googleVerification', widget: 'string', required: false, hint: 'القيمة اللي في content فقط.' },
            { label: 'رقم Google Analytics', name: 'gaId', widget: 'string', required: false, hint: 'مثل G-XXXXXXX' },
            { label: 'رقم Meta Pixel', name: 'metaPixelId', widget: 'string', required: false },
          ],
        },
      ],
    },
  ],
};

export const GET: APIRoute = () =>
  new Response(JSON.stringify(config, null, 2), { headers: { 'Content-Type': 'text/yaml; charset=utf-8' } });
