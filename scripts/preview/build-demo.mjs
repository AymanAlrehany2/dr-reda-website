// Builds a stand-alone preview of the dashboard (no server, nothing saved on the site):
//   node scripts/preview/build-demo.mjs dist /tmp/fields.json "أيمن"
// Writes dist/admin/preview.html. Upload it with demo-api.js next to the real dashboard.
// Never ship it to a live site.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';

const [dist = 'dist', fieldsFile, who = 'أيمن'] = process.argv.slice(2);
const page = readFileSync(`${dist}/admin/index.html`, 'utf8');
const seed = readFileSync(`${dist}/cms/seed.json`, 'utf8');
const fields = fieldsFile ? readFileSync(fieldsFile, 'utf8') : '{}';
const safe = (s) => s.replace(/</g, '\\u003c');
const boot = `<script>window.CMS_SEED=${safe(seed)};window.CMS_FIELDS=${safe(fields)};window.CMS_DEMO_AUTOLOGIN=${JSON.stringify(who)};</script>
<script src="demo-api.js"></script>
<script src="app.js"></script>`;
if (!page.includes('<script src="app.js"></script>')) throw new Error('admin page changed: no app.js tag');
const out = page.replace('<script src="app.js"></script>', boot).replace('<title>', '<title>معاينة: ');
writeFileSync(`${dist}/admin/preview.html`, out);
copyFileSync(new URL('./demo-api.js', import.meta.url), `${dist}/admin/demo-api.js`);
console.log(`preview: ${dist}/admin/preview.html`);
