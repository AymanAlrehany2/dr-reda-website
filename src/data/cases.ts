// Real cases from the doctor's Facebook videos. Patient names stay out unless written consent is obtained.
// Excluded on purpose (doctor's request): forearm fracture in a 12-year-old, clubfoot Ponseti video.

export type Case = {
  id: string;
  title: string;
  specialty: string; // slug in specialties.ts
  tag: string;
  problem: string;
  decision: string;
  result: string;
  video: string;
  thumb: string;
  date: string;
};

export const cases: Case[] = [
  {
    id: 'femur-neck-12',
    title: 'كسر في عنق عظمة الفخذ عند 12 سنة… واليوم يلعب كرة القدم',
    specialty: 'pediatric-fractures',
    tag: 'كسور الأطفال',
    problem: 'طفل في الثانية عشرة وصل بكسر في عنق عظمة الفخذ، وهو كسر صعب لأنه يؤثر على الدم الواصل لرأس العظمة.',
    decision: 'رد الكسر وتثبيته بدقة، مع متابعة دورية لحماية رأس عظمة الفخذ.',
    result: 'عاد للمشي ثم للعب كرة القدم.',
    video: 'https://www.facebook.com/reel/1807788450460661/',
    thumb: '/images/cases/cover-2026-11-23.webp',
    date: '2026-11-23',
  },
  {
    id: 'knee-infection',
    title: 'صديد في الركبة بعد منظار… ثم مفصل صناعي ومشي بعد أسبوعين',
    specialty: 'knee-replacement',
    tag: 'تغيير المفاصل',
    problem: 'مريضة قادمة من ليبيا تعاني من التهابات وصديد في الركبة بعد منظار سابق.',
    decision: 'تنظيف المفصل على مرحلتين وزرع مضاد حيوي، ثم تركيب مفصل صناعي.',
    result: 'عادت للمشي بعد أسبوعين من العملية.',
    video: 'https://www.facebook.com/reel/2163418464266093/',
    thumb: '/images/cases/cover-2026-11-25.webp',
    date: '2026-11-25',
  },
  {
    id: 'achilles',
    title: 'قطع في وتر أكيليس: الفرق قبل العملية وبعدها',
    specialty: 'sports-injuries',
    tag: 'إصابات الملاعب',
    problem: 'قطع كامل في وتر أكيليس؛ عند الضغط على عضلة السمانة لا تتحرك القدم.',
    decision: 'إصلاح الوتر جراحيًا ثم برنامج تأهيل.',
    result: 'عادت القدم للحركة الطبيعية عند الاختبار.',
    video: 'https://www.facebook.com/reel/4638341969768985/',
    thumb: '/images/cases/cover-2026-11-01.webp',
    date: '2026-11-01',
  },
  {
    id: 'walked-next-day',
    title: '«مشيت تاني يوم»: مريضة تحكي تجربتها مع عملية المفصل',
    specialty: 'knee-replacement',
    tag: 'تغيير المفاصل',
    problem: 'خشونة شديدة في الركبة أثرت على حركتها اليومية.',
    decision: 'تغيير مفصل الركبة مع برنامج تأهيل.',
    result: 'وقفت ومشت في اليوم التالي للعملية.',
    video: 'https://www.facebook.com/reel/2610440612711992/',
    thumb: '/images/cases/case-2026-10-13.webp',
    date: '2026-10-13',
  },
  {
    id: 'bone-cyst-femur',
    title: 'سقطة بسيطة كسرت عظمة الفخذ… والسبب كيس عظمي',
    specialty: 'nonunion',
    tag: 'الأكياس العظمية',
    problem: 'كيس كبير في العظم أضعفه حتى انكسر من إصابة بسيطة.',
    decision: 'إزالة الكيس وترقيع عظمي وتثبيت.',
    result: 'عاد للمشي والحركة.',
    video: 'https://www.facebook.com/reel/969312925791219/',
    thumb: '/images/cases/cover-2026-11-04.webp',
    date: '2026-11-04',
  },
  {
    id: 'bone-cysts-12',
    title: 'طفل 12 سنة بأكياس عظمية في الفخذ والساق',
    specialty: 'nonunion',
    tag: 'الأكياس العظمية',
    problem: 'سقطة بسيطة على الركبة كشفت الأشعة بعدها أكياسًا عظمية في عظمتي الفخذ والساق.',
    decision: 'رنين مغناطيسي للاطمئنان، ثم إزالة الأكياس وترقيع العظم.',
    result: 'عظم سليم وعودة للحركة.',
    video: 'https://www.facebook.com/reel/1448762353495180/',
    thumb: '/images/cases/cover-2026-11-02.webp',
    date: '2026-11-02',
  },
  {
    id: 'motorcycle-17',
    title: 'شاب 17 سنة بعد حادث دراجة نارية: عظم مفتت وشلل في العصب',
    specialty: 'nonunion',
    tag: 'الكسور المعقدة',
    problem: 'عظم مفتت بالكامل مع شلل في العصب بعد حادث دراجة نارية.',
    decision: 'إعادة بناء العظم وتثبيته.',
    result: 'استعادة شكل العظم والبدء في التأهيل.',
    video: 'https://www.facebook.com/reel/1631369778539516/',
    thumb: '/images/cases/cover-2026-11-03.webp',
    date: '2026-11-03',
  },
  {
    id: 'flatfoot-16',
    title: 'فلات فوت مُهمل عند شاب 16 سنة وصل إلى الجراحة',
    specialty: 'pediatric-orthopedics',
    tag: 'عظام الأطفال',
    problem: 'فلات فوت شديد لم يُعالج، حتى ظهرت خشونة في المفصل تحت الكاحل.',
    decision: 'تصحيح جراحي بعد أن أصبح هو الحل الوحيد.',
    result: 'قدم أكثر استقرارًا وألم أقل.',
    video: 'https://www.facebook.com/reel/2256078798655239/',
    thumb: '/images/cases/cover-2026-11-07.webp',
    date: '2026-11-07',
  },
];

export const getCase = (id: string) => cases.find((c) => c.id === id);
