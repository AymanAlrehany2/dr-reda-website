// Marks the dashboard on the live site uses to put its own articles in lists.
export const tokenPost = {
  id: '{{cms:slug}}',
  data: { title: '{{cms:title}}', description: '{{cms:description}}', category: '{{cms:category}}' },
  dateText: '{{cms:dateText}}',
};

// Latin link for an Arabic category name (the dashboard uses the same letters).
const TR: Record<string, string> = { 'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ئ': 'e', 'ؤ': 'o', 'ء': '' };
export function slugify(s: string): string {
  return [...String(s).toLowerCase().replace(/[\u064B-\u065F]/g, '')].map((c) => (TR[c] !== undefined ? TR[c] : c)).join('')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-').slice(0, 70);
}
