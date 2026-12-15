/* Stand-in for api.php so the dashboard can be shown as a static preview.
   Everything is kept in this browser only; nothing reaches a real site. */
(function () {
  'use strict';
  const KEY = 'medvo-dashboard-demo-v1';
  const seed = window.CMS_SEED;
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
  if (!db || db.version !== 1) {
    db = { version: 1, session: null, users: [], posts: seed.posts.map((p) => Object.assign({ updated: new Date().toISOString() }, p)), pages: {}, settings: Object.assign({ googleVerification: '', gaId: '', metaPixelId: '' }, seed.settings || {}) };
  }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 180));
  const fail = (msg) => new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), 180));
  const clean = (s, n) => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const summary = (p) => { const o = Object.assign({}, p); delete o.html; return o; };
  const today = () => new Date().toISOString().slice(0, 10);
  const pages = () => seed.pages.map((p) => {
    const o = db.pages[p.path] || {};
    return { path: p.path, label: p.label, defaultTitle: p.title, defaultDescription: p.description, title: o.title || p.title, description: o.description || p.description, edited: !!db.pages[p.path] };
  });
  const me = () => db.users.find((u) => u.id === db.session);
  const pub = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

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
      case 'boot': return wait({ user: pub(u), site: seed.site, categories: seed.categories, specialties: seed.specialties, posts: db.posts.map(summary), pages: pages(), settings: db.settings, users: u.role === 'owner' ? db.users.map(pub) : [] });
      case 'post.get': { const p = db.posts.find((x) => x.slug === d.slug); return p ? wait({ post: p }) : fail('المقال ده مش موجود'); }
      case 'post.save': {
        const slug = String(d.slug || '').trim().toLowerCase();
        if (!clean(d.title, 160)) return fail('اكتب عنوان المقال');
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return fail('رابط المقال لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة بس');
        if (db.posts.some((x) => x.slug === slug && slug !== d.original)) return fail('في مقال تاني بنفس الرابط، غيّر الرابط');
        if (d.status === 'published' && !clean(d.html, 10)) return fail('المقال فاضي، اكتب المحتوى قبل النشر');
        const p = { slug, title: clean(d.title, 160), seoTitle: clean(d.seoTitle, 160), description: clean(d.description, 300), category: clean(d.category, 60), specialty: d.specialty || '', image: d.image || '', status: d.status === 'published' ? 'published' : 'draft', date: d.date || today(), reviewed: today(), html: String(d.html || '').replace(/<script[\s\S]*?<\/script>/gi, ''), updated: new Date().toISOString() };
        const i = db.posts.findIndex((x) => x.slug === d.original);
        if (i >= 0) db.posts[i] = p; else db.posts.unshift(p);
        persist(); return wait({ post: p });
      }
      case 'post.delete': db.posts = db.posts.filter((x) => x.slug !== d.slug); persist(); return wait({ ok: true });
      case 'page.save': {
        const def = seed.pages.find((x) => x.path === d.path);
        if (!def) return fail('الصفحة دي مش موجودة');
        const t = clean(d.title, 160), ds = clean(d.description, 300);
        if ((!t || t === def.title) && (!ds || ds === def.description)) delete db.pages[d.path];
        else db.pages[d.path] = { title: t === def.title ? '' : t, description: ds === def.description ? '' : ds };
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
