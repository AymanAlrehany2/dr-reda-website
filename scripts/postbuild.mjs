// Fills the doctor's domain into the files that Astro copies as-is (.htaccess, robots.txt).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const settings = JSON.parse(readFileSync(new URL('../src/content/settings/doctor.json', import.meta.url), 'utf8'));
const host = new URL(process.env.SITE_URL || settings.site.url).host;
for (const f of ['dist/.htaccess', 'dist/robots.txt']) {
  if (!existsSync(f)) continue;
  writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__SITE_HOST__', host));
}
console.log(`postbuild: domain set to ${host}`);
