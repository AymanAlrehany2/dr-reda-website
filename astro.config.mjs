import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';

// The doctor's domain comes from the settings file; SITE_URL overrides it for previews.
const settings = JSON.parse(readFileSync(new URL('./src/content/settings/doctor.json', import.meta.url), 'utf8'));
const SITE_URL = process.env.SITE_URL || settings.site.url;

export default defineConfig({
  site: SITE_URL,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [sitemap({ filter: (page) => !/\/(admin|dashboard|cms)\/|\/blog\/__post__\//.test(page) })],
});
