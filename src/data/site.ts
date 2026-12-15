// All doctor-specific data lives in src/content/settings/doctor.json. Texts, pictures and articles can then be changed on the live site from /admin.
// This file only re-exports it in the shape the pages use. To set up a new doctor, edit the JSON, not this file.
import settings from '../content/settings/doctor.json';
import seo from '../content/settings/seo.json';

export { settings, seo };

const d = settings.doctor;
export const doctor = {
  ...d,
  social: settings.social as Partial<Record<'facebook' | 'instagram' | 'youtube' | 'tiktok', string>>,
};

export const images = settings.images;
export const theme = settings.theme;
export const home = settings.home;

// Booking: the HMC clinics system API and/or a Google Sheet (Apps Script) web app. Leave a field empty to skip it.
export const bookingApi = {
  url: settings.booking.hmcApi,
  doctorId: settings.booking.hmcDoctorId,
  departmentId: settings.booking.hmcDepartmentId,
  sheetUrl: settings.booking.sheetUrl,
};

// Days: 0 = Sunday … 6 = Saturday.
export const branches = settings.branches;
export const city = settings.city;
// "مدينة نصر أو التجمع الخامس"
export const branchNames = branches.map((b) => b.name).join(' أو ');
export const branchNamesAnd = branches.map((b) => b.name).join(' و');

export const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const nav = [
  { href: '/about/', label: 'عن الدكتور' },
  { href: '/specialties/', label: 'التخصصات' },
  { href: '/cases/', label: 'قصص المرضى' },
  { href: '/videos/', label: 'الفيديوهات' },
  { href: '/blog/', label: 'المقالات' },
  { href: '/clinics/', label: 'الفروع' },
  { href: '/faq/', label: 'أسئلة شائعة' },
];

export const primaryPhone = settings.contact.primaryPhone;
export const whatsapp = settings.contact.whatsapp;

// SEO overrides per page, written from the dashboard. Empty fields fall back to the page's own text.
const norm = (p: string) => (p.endsWith('/') ? p : `${p}/`);
export const seoFor = (path: string) => seo.pages.find((p) => norm(p.path) === norm(path));
