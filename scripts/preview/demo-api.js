/* Stand-in for api.php so the dashboard can be shown as a static preview.
   Everything is kept in this browser only; nothing reaches a real site. */
(function () {
  'use strict';
  const KEY = 'medvo-dashboard-demo-v2' + (window.CMS_DEMO_KEY ? '-' + window.CMS_DEMO_KEY : '');
  const seed = window.CMS_SEED;
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
  if (!db || db.version !== 2) {
    db = { version: 2, session: null, users: [], posts: seed.posts.map((p) => Object.assign({ updated: new Date().toISOString() }, p)), pages: {}, settings: Object.assign({ googleVerification: '', gaId: '', metaPixelId: '' }, seed.settings || {}),
      content: {}, reviews: [], redirects: [], customPages: [], categories: seed.categories.map((c) => (typeof c === 'string' ? { name: c, slug: c, description: '' } : c)) };
  }
  // A preview page can open already signed in, so nobody has to type anything to look around.
  if (window.CMS_DEMO_AUTOLOGIN && !db.users.length) {
    db.users.push({ id: 'u1', name: String(window.CMS_DEMO_AUTOLOGIN), email: 'demo@example.com', role: 'owner' });
    db.session = 'u1';
  }
  const FIELDS = window.CMS_FIELDS || {};
  const RESERVED = ['admin', 'dashboard', 'cms', 'uploads', 'images', 'blog', 'assets', '_astro', 'sitemap', 'robots'].concat(seed.pages.map((p) => p.path.split('/')[1]).filter(Boolean));
  const norm = (p) => { p = String(p || '').trim().replace(/^https?:\/\/[^/]+/i, '').split('#')[0].split('?')[0]; return ('/' + p.replace(/^\/+/, '')).replace(/\/+/g, '/'); };
  const strip = (p) => p.replace(/\/+$/, '');
  function addRedirect(from, to) {
    const f = strip(from), t = strip(to);
    if (!f || f === t) return;
    db.redirects = db.redirects.filter((r) => strip(r.from) !== f && strip(r.from) !== t).map((r) => (strip(r.to) === f ? Object.assign({}, r, { to }) : r));
    db.redirects.push({ from, to, created: new Date().toISOString() });
  }
  const dropLive = (path) => { db.redirects = db.redirects.filter((r) => strip(r.from) !== strip(path)); };
  const faqClean = (f) => (Array.isArray(f) ? f : []).map((x) => ({ q: clean(x.q, 200), a: clean(x.a, 1200) })).filter((x) => x.q && x.a).slice(0, 20);
  const cpSummary = (p) => ({ slug: p.slug, title: p.title, description: p.description, specialty: p.specialty, status: p.status, noindex: p.noindex, updated: p.updated, kind: p.kind });
  const links = () => [].concat(
    seed.pages.map((p) => ({ title: p.label, value: p.path })),
    db.customPages.filter((p) => p.status === 'published').map((p) => ({ title: 'صفحة: ' + p.title, value: '/' + p.slug + '/' })),
    db.categories.map((c) => ({ title: 'قسم: ' + c.name, value: '/blog/category/' + c.slug + '/' })),
    db.posts.filter((p) => p.status === 'published').map((p) => ({ title: 'مقال: ' + p.title, value: '/blog/' + p.slug + '/' })));
  const contentView = (path) => (FIELDS[path] || []).map((f) => {
    const o = (db.content[path] || {})[f.k] || {};
    return f.kind === 'text' ? Object.assign({}, f, { value: o.text || f.text, level: o.tag || f.tag, edited: !!Object.keys(o).length })
      : Object.assign({}, f, { newSrc: o.src || '', newAlt: o.alt !== undefined ? o.alt : f.alt, edited: !!Object.keys(o).length });
  });
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 180));
  const fail = (msg) => new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), 180));
  const clean = (s, n) => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const summary = (p) => { const o = Object.assign({}, p); delete o.html; return o; };
  const today = () => new Date().toISOString().slice(0, 10);
  const pages = () => seed.pages.map((p) => {
    const o = db.pages[p.path] || {};
    return { path: p.path, label: p.label, defaultTitle: p.title, defaultDescription: p.description, title: o.title || p.title, description: o.description || p.description,
      noindex: !!o.noindex, image: o.image || '', imageAlt: o.imageAlt || '', edited: !!(o.title || o.description), contentEdits: Object.keys(db.content[p.path] || {}).length };
  });
  const me = () => db.users.find((u) => u.id === db.session);
  const pub = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

  const TR = { 'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ئ': 'e', 'ؤ': 'o', 'ء': '' };
  const slugifyAr = (s) => String(s).toLowerCase().replace(/[ً-ٟ]/g, '').split('').map((c) => (TR[c] !== undefined ? TR[c] : c)).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

  window.CMS_API = function (action, d) {
    switch (action) {
      case 'state': return wait({ setup: false, user: me() ? pub(me()) : null, csrf: me() ? 'demo' : null, site: seed.site });
      case 'login': {
        const email = String(d.email || '').trim().toLowerCase();
        if (!email || !d.password) return fail('اكتب الإيميل والباسورد');
        let u = db.users.find((x) => x.email === email);
        if (!u) { u = { id: 'u' + Date.now(), name: db.users.length ? 'مسؤول السيو' : 'أيمن', email, role: db.users.length ? 'editor' : 'owner' }; db.users.push(u); }
        db.session = u.id; persist(); return wait({ ok: true, csrf: 'demo' });
      }
      case 'logout': db.session = null; persist(); return wait({ ok: true });
    }
    const u = me();
    if (!u) return fail('انتهت الجلسة، ادخل تاني');
    switch (action) {
      case 'boot': return wait({ user: pub(u), site: seed.site, categories: db.categories, specialties: seed.specialties, posts: db.posts.map(summary), pages: pages(), settings: db.settings, users: u.role === 'owner' ? db.users.map(pub) : [],
        customPages: db.customPages.map(cpSummary), reviews: db.reviews, redirects: db.redirects, links: links() });
      case 'post.get': { const p = db.posts.find((x) => x.slug === d.slug); return p ? wait({ post: p }) : fail('المقال ده مش موجود'); }
      case 'post.save': {
        const slug = String(d.slug || '').trim().toLowerCase();
        if (!clean(d.title, 160)) return fail('اكتب عنوان المقال');
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return fail('رابط المقال لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة بس');
        if (db.posts.some((x) => x.slug === slug && slug !== d.original)) return fail('في مقال تاني بنفس الرابط، غيّر الرابط');
        if (d.status === 'published' && !clean(d.html, 10)) return fail('المقال فاضي، اكتب المحتوى قبل النشر');
        const p = { slug, title: clean(d.title, 160), seoTitle: clean(d.seoTitle, 160), description: clean(d.description, 300), category: clean(d.category, 60), specialty: d.specialty || '', image: d.image || '', imageAlt: clean(d.imageAlt, 200), status: d.status === 'published' ? 'published' : 'draft', date: d.date || today(), reviewed: today(), html: String(d.html || '').replace(/<script[\s\S]*?<\/script>/gi, ''), faq: faqClean(d.faq), noindex: !!d.noindex, updated: new Date().toISOString() };
        const i = db.posts.findIndex((x) => x.slug === d.original);
        const old = i >= 0 ? db.posts[i] : null;
        if (i >= 0) db.posts[i] = p; else db.posts.unshift(p);
        if (old && old.slug !== slug && old.status === 'published') addRedirect('/blog/' + old.slug + '/', '/blog/' + slug + '/');
        if (p.status === 'published') dropLive('/blog/' + slug + '/');
        persist(); return wait({ post: p, redirects: db.redirects, links: links() });
      }
      case 'post.delete': {
        const was = db.posts.find((x) => x.slug === d.slug && x.status === 'published');
        db.posts = db.posts.filter((x) => x.slug !== d.slug);
        if (was) addRedirect('/blog/' + d.slug + '/', '/blog/');
        persist(); return wait({ ok: true, redirects: db.redirects });
      }
      case 'content.get': return FIELDS[d.path] ? wait({ path: d.path, fields: contentView(d.path) }) : fail('الصفحة دي مش موجودة');
      case 'content.save': {
        const fields = Object.fromEntries((FIELDS[d.path] || []).map((f) => [f.k, f]));
        const next = {};
        Object.entries(d.values || {}).forEach(([k, v]) => {
          const f = fields[k]; if (!f) return; const o = {};
          if (f.kind === 'text') {
            const t = String(v.text || '').replace(/<[^>]*>/g, '').trim().slice(0, 3000);
            if (t && t !== f.text) o.text = t;
            if (/^h[1-4]$/.test(f.tag) && /^h[1-4]$/.test(v.level || '') && v.level !== f.tag) o.tag = v.level;
          } else {
            if (v.src && v.src !== f.src) Object.assign(o, { src: v.src, w: v.w || 0, h: v.h || 0 });
            const a = clean(v.alt, 200); if (a !== f.alt) o.alt = a;
          }
          if (Object.keys(o).length) next[k] = o;
        });
        if (Object.keys(next).length) db.content[d.path] = next; else delete db.content[d.path];
        persist(); return wait({ fields: contentView(d.path), pages: pages() });
      }
      case 'cpage.get': { const p = db.customPages.find((x) => x.slug === d.slug); return p ? wait({ page: p }) : fail('الصفحة دي مش موجودة'); }
      case 'cpage.save': {
        const slug = String(d.slug || '').trim().toLowerCase();
        if (!clean(d.title, 160)) return fail('اكتب عنوان الصفحة');
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return fail('رابط الصفحة لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة بس');
        if (RESERVED.includes(slug)) return fail('الرابط ده محجوز لصفحة تانية في الموقع، اختار رابط تاني');
        if (db.customPages.some((x) => x.slug === slug && slug !== d.original)) return fail('في صفحة تانية بنفس الرابط، غيّر الرابط');
        if (d.status === 'published' && !clean(d.html, 10)) return fail('الصفحة فاضية، اكتب المحتوى قبل النشر');
        const i = db.customPages.findIndex((x) => x.slug === d.original);
        const old = i >= 0 ? db.customPages[i] : null;
        const p = { slug, kind: d.kind || 'other', title: clean(d.title, 160), seoTitle: clean(d.seoTitle, 160), description: clean(d.description, 300), eyebrow: clean(d.eyebrow, 80), lead: clean(d.lead, 400),
          html: String(d.html || '').replace(/<script[\s\S]*?<\/script>/gi, ''), faq: faqClean(d.faq), image: d.image || '', imageAlt: clean(d.imageAlt, 200), specialty: d.specialty || '',
          status: d.status === 'published' ? 'published' : 'draft', noindex: !!d.noindex, created: old ? old.created : new Date().toISOString(), updated: new Date().toISOString() };
        if (i >= 0) db.customPages[i] = p; else db.customPages.push(p);
        if (old && old.slug !== slug && old.status === 'published') addRedirect('/' + old.slug + '/', '/' + slug + '/');
        if (p.status === 'published') dropLive('/' + slug + '/');
        persist(); return wait({ page: p, customPages: db.customPages.map(cpSummary), redirects: db.redirects, links: links() });
      }
      case 'cpage.delete': {
        const was = db.customPages.find((x) => x.slug === d.slug && x.status === 'published');
        db.customPages = db.customPages.filter((x) => x.slug !== d.slug);
        if (was) addRedirect('/' + d.slug + '/', '/');
        persist(); return wait({ customPages: db.customPages.map(cpSummary), redirects: db.redirects });
      }
      case 'review.save': {
        if (!clean(d.name, 80) || !clean(d.text, 1200)) return fail('اكتب اسم المريض ورأيه');
        const r = { id: d.id || Math.random().toString(16).slice(2, 14), name: clean(d.name, 80), text: clean(d.text, 1200), rating: Math.max(1, Math.min(5, +d.rating || 5)), source: clean(d.source, 60), date: /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : '', published: !!d.published };
        const i = db.reviews.findIndex((x) => x.id === r.id);
        if (i >= 0) db.reviews[i] = r; else db.reviews.unshift(r);
        persist(); return wait({ reviews: db.reviews });
      }
      case 'review.delete': db.reviews = db.reviews.filter((x) => x.id !== d.id); persist(); return wait({ reviews: db.reviews });
      case 'review.move': {
        const i = db.reviews.findIndex((x) => x.id === d.id), j = i + (+d.dir || 0);
        if (i >= 0 && db.reviews[j]) [db.reviews[i], db.reviews[j]] = [db.reviews[j], db.reviews[i]];
        persist(); return wait({ reviews: db.reviews });
      }
      case 'redirect.save': {
        const from = norm(d.from), to = /^https?:\/\//i.test(d.to || '') ? String(d.to).trim() : norm(d.to);
        if (from === '/' || /^\/(admin|cms|dashboard|uploads|_astro)(\/|$)/.test(from)) return fail('مينفعش تحوّل الرابط ده');
        if (strip(from) === strip(to)) return fail('الرابط القديم والجديد واحد');
        if (db.redirects.some((r) => strip(r.from) === strip(to) && strip(r.to) === strip(from))) return fail('التحويل ده هيعمل لفة مقفولة مع تحويل موجود');
        addRedirect(from, to); persist(); return wait({ redirects: db.redirects });
      }
      case 'redirect.delete': db.redirects = db.redirects.filter((r) => r.from !== d.from); persist(); return wait({ redirects: db.redirects });
      case 'category.save': {
        const name = clean(d.name, 60);
        if (!name) return fail('اكتب اسم القسم');
        const slug = String(d.slug || '').trim().toLowerCase() || slugifyAr(name);
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return fail('رابط القسم لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة بس');
        const i = db.categories.findIndex((c) => d.original && c.name === d.original);
        if (db.categories.some((c, j) => j !== i && c.name === name)) return fail('في قسم بنفس الاسم');
        if (db.categories.some((c, j) => j !== i && c.slug === slug)) return fail('في قسم بنفس الرابط');
        const old = i >= 0 ? db.categories[i] : null, c = { name, slug, description: clean(d.description, 300) };
        if (i >= 0) db.categories[i] = c; else db.categories.push(c);
        if (old && old.name !== name) db.posts.forEach((p) => { if (p.category === old.name) p.category = name; });
        if (old && old.slug !== slug) addRedirect('/blog/category/' + old.slug + '/', '/blog/category/' + slug + '/');
        persist(); return wait({ categories: db.categories, posts: db.posts.map(summary), redirects: db.redirects });
      }
      case 'category.delete':
        if (db.posts.some((p) => p.category === d.name)) return fail('في مقالات في القسم ده، انقلها لقسم تاني الأول');
        db.categories = db.categories.filter((c) => c.name !== d.name); persist(); return wait({ categories: db.categories });
      case 'page.save': {
        const def = seed.pages.find((x) => x.path === d.path);
        if (!def) return fail('الصفحة دي مش موجودة');
        const t = clean(d.title, 160), ds = clean(d.description, 300);
        const o = { title: t === def.title ? '' : t, description: ds === def.description ? '' : ds, noindex: d.path !== '/' && !!d.noindex, image: d.image || '', imageAlt: clean(d.imageAlt, 200) };
        if (!o.title && !o.description && !o.noindex && !o.image && !o.imageAlt) delete db.pages[d.path]; else db.pages[d.path] = o;
        persist(); return wait({ pages: pages() });
      }
      case 'settings.save': {
        let g = String(d.googleVerification || '').trim(); const m = g.match(/content="([^"]+)"/); if (m) g = m[1];
        const ga = String(d.gaId || '').trim().toUpperCase(), px = String(d.metaPixelId || '').replace(/\D/g, '');
        if (g && !/^[A-Za-z0-9_\-]{10,100}$/.test(g)) return fail('كود جوجل سيرش كونسول مش مظبوط');
        if (ga && !/^G-[A-Z0-9]{4,20}$/.test(ga)) return fail('رقم جوجل أناليتكس لازم يبدأ بـ G-');
        if (px && !/^\d{6,20}$/.test(px)) return fail('رقم بكسل ميتا مش مظبوط');
        db.settings = { googleVerification: g, gaId: ga, metaPixelId: px }; persist(); return wait({ settings: db.settings });
      }
      case 'upload': {
        const file = d.get('file');
        if (!file || !/^image\//.test(file.type)) return fail('الملف ده مش صورة');
        return new Promise((res) => {
          const img = new Image(), url = URL.createObjectURL(file);
          img.onload = () => {
            const w = Math.min(1200, img.width), h = Math.round(img.height * w / img.width);
            const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
            URL.revokeObjectURL(url); setTimeout(() => res({ url: c.toDataURL('image/jpeg', 0.8), width: w, height: h }), 300);
          };
          img.src = url;
        });
      }
      case 'password.change': return d.password && d.password.length >= 8 ? wait({ ok: true }) : fail('الباسورد الجديد لازم يكون ٨ حروف على الأقل');
      case 'user.add': {
        if (u.role !== 'owner') return fail('الصلاحية دي لصاحب الموقع بس');
        const email = String(d.email || '').trim().toLowerCase();
        if (!clean(d.name, 80) || !/^\S+@\S+\.\S+$/.test(email)) return fail('اكتب الاسم وإيميل صحيح');
        if (db.users.some((x) => x.email === email)) return fail('الإيميل ده عنده حساب بالفعل');
        db.users.push({ id: 'u' + Date.now(), name: clean(d.name, 80), email, role: 'editor' }); persist(); return wait({ users: db.users.map(pub) });
      }
      case 'user.remove': db.users = db.users.filter((x) => x.id !== d.id || x.role === 'owner'); persist(); return wait({ users: db.users.map(pub) });
    }
    return fail('طلب غير معروف');
  };
})();
