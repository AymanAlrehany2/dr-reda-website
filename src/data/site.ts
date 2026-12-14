// Confirmed facts only (doctor's official card, Facebook page, HMC system, Vezeeta).
// Anything marked TODO waits for confirmation from the doctor.

export const doctor = {
  name: 'رضا الهميمي',
  title: 'أ.د.', // confirmed: professor
  fullName: 'أ.د. رضا الهميمي',
  role: 'استشاري جراحة العظام وعظام الأطفال والتشوهات الخلقية',
  shortRole: 'جراحة العظام · عظام الأطفال · الطب الرياضي',
  credentials: [
    { title: 'زمالة كلية الجراحين الملكية', detail: 'إدنبرة' },
    { title: 'زمالة كلية الجراحين', detail: 'أيرلندا' },
    { title: 'ماجستير جراحة العظام', detail: 'جامعة عين شمس' },
    { title: 'مدير المجمع الطبي بالجلاء سابقًا', detail: 'القوات المسلحة' },
  ],
  positions: [
    'استشاري جراحة العظام وعظام الأطفال والتشوهات الخلقية بالقوات المسلحة',
    'استشاري جراحة المناظير والطب الرياضي',
    'مستشار العظام بالقوات المسلحة',
    'مدير مركز الطب الطبيعي والتأهيلي للقوات المسلحة بالعجوزة سابقًا',
    'مدير المجمع الطبي للقوات المسلحة بالجلاء سابقًا',
  ],
  nameEn: 'Prof. Dr. Reda El Hememy',
  rating: { value: 4.5, count: 144, source: 'فيزيتا' },
  social: {
    facebook: 'https://www.facebook.com/704474707083387',
    instagram: 'https://www.instagram.com/dr.redaelhememy',
    youtube: 'https://www.youtube.com/@DrRedaElhemimy',
    tiktok: 'https://www.tiktok.com/@dr.reda.elhememy',
  },
};

// Booking API of the HMC clinics system (public online-reservation endpoint).
export const bookingApi = {
  url: 'https://api.oya-mo.com/api/app/online-reservations',
  doctorId: 39,
  departmentId: 10,
};

// Days: 0 = Sunday … 6 = Saturday. Confirmed by Ayman (Dec 2026); the HMC system still lists older days.
export const branches = [
  {
    id: 125,
    slug: 'nasr-city',
    name: 'مدينة نصر',
    address: '40 شارع عباس العقاد، مدينة نصر، القاهرة',
    phones: ['01143434314', '01101434301'],
    district: 'مدينة نصر',
    landmark: 'شارع عباس العقاد، من أشهر شوارع مدينة نصر التجارية، ويسهل الوصول إليه من مكرم عبيد ومصطفى النحاس.',
    embed: '40 Abbas El Akkad, Nasr City, Cairo',
    days: [6, 1, 3],
    hours: 'من 5 إلى 7 مساءً',
    map: 'https://www.google.com/maps/search/?api=1&query=40+Abbas+El+Akkad+Nasr+City+Cairo',
  },
  {
    id: 126,
    slug: 'new-cairo',
    name: 'التجمع الخامس',
    address: 'مول CMC الطبي، التسعين الشمالي، الدور الأول، عيادة 127',
    phones: ['01143434317', '01101434303'],
    district: 'التجمع الخامس',
    landmark: 'مول CMC الطبي على شارع التسعين الشمالي بالتجمع الخامس، الدور الأول، عيادة 127.',
    embed: 'CMC Medical Mall, North 90th St, New Cairo',
    days: [0, 2, 4],
    hours: 'من 5 إلى 7 مساءً',
    map: 'https://www.google.com/maps/search/?api=1&query=CMC+Medical+Mall+New+Cairo',
  },
];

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

// Dr. Reda's main number (Ayman, Dec 2026). The branch numbers stay listed per branch.
export const primaryPhone = '01101434301';
export const whatsapp = '201101434301';
