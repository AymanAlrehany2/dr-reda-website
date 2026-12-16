// Fills the doctor's domain into the files that Astro copies as-is (.htaccess, robots.txt).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const settings = JSON.parse(readFileSync(new URL('../src/content/settings/doctor.json', import.meta.url), 'utf8'));
const host = new URL(process.env.SITE_URL || settings.site.url).host;
for (const f of ['dist/.htaccess', 'dist/robots.txt']) {
  if (!existsSync(f)) continue;
  writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__SITE_HOST__', host));
}
console.log(`postbuild: domain set to ${host}`);

// A test copy (NOINDEX=1) is kept out of Google completely.
if (process.env.NOINDEX === '1') {
  writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n');
  const h = 'dist/.htaccess';
  if (existsSync(h)) writeFileSync(h, '<IfModule mod_headers.c>\n  Header always set X-Robots-Tag "noindex, nofollow"\n</IfModule>\n\n' + readFileSync(h, 'utf8'));
  console.log('postbuild: test copy, hidden from search engines');
}
