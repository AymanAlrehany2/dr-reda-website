// What the site dashboard starts from on a fresh install: the articles built
// with the site, the default title and description of each page, and the lists
// the article form offers. The server keeps this file private.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { seo, settings, doctor } from '../../data/site';
import { specialties } from '../../data/specialties';
import { slugify } from '../../lib/cms';

export const GET: APIRoute = async ({ site }) => {
  const posts = (await getCollection('blog')).map((p) => ({
    slug: p.id,
    title: p.data.title,
    seoTitle: p.data.seoTitle || '',
    description: p.data.description,
    category: p.data.category,
    specialty: p.data.specialty || '',
    image: p.data.image || '',
    status: p.data.draft ? 'draft' : 'published',
    imageAlt: '',
    faq: [],
    noindex: false,
    date: p.data.date.toISOString().slice(0, 10),
    reviewed: (p.data.reviewed ?? p.data.date).toISOString().slice(0, 10),
    html: p.rendered?.html ?? '',
  }));
  const body = {
    version: 1,
    site: {
      name: doctor.fullName,
      shortName: doctor.shortName || doctor.fullName,
      // The build's own address (SITE_URL on a test copy), so share images and
      // the dashboard's Google preview point at the site that is really served.
      url: site ? site.href.replace(/\/$/, '') : settings.site.url,
      primary: settings.theme?.primary || '#0d1c38',
      accent: settings.theme?.accent || '#a8733f',
    },
    settings: { googleVerification: seo.googleVerification || '', gaId: seo.gaId || '', metaPixelId: seo.metaPixelId || '' },
    pages: seo.pages,
    categories: (settings.blogCategories as string[]).map((name) => ({ name, slug: slugify(name), description: '' })),
    specialties: specialties.map((s) => ({ slug: s.slug, name: s.name })),
    posts,
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
};
