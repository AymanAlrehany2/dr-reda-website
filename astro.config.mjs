import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL: final domain (to be confirmed). Used for canonical links and the sitemap.
const SITE_URL = process.env.SITE_URL || 'https://drredaelhememy.com';

export default defineConfig({
  site: SITE_URL,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
