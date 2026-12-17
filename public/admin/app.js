/* Site dashboard: a small Arabic app for the doctor's team and SEO specialist.
   Talks to api.php on the same site; nothing here needs a programmer. */
(function () {
  'use strict';

  const $app = document.getElementById('app');
  const S = { csrf: null, user: null, site: {}, data: null, dirty: false, editor: null };

  /* ---------- helpers ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qs = (sel, root) => (root || document).querySelector(sel);
  const qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const AR = '٠١٢٣٤٥٦٧٨٩';
  const num = (n) => String(n).replace(/\d/g, (d) => AR[d]);
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const arDate = (ymd) => { const p = String(ymd || '').split('-'); return p.length === 3 ? num(`${+p[2]} ${MONTHS[+p[1] - 1]} ${p[0]}`) : ''; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const siteUrl = () => (S.site.url || location.origin).replace(/\/$/, '');
  const siteHref = (path) => (window.CMS_SITE_HREF ? window.CMS_SITE_HREF(path) : path);

  let toastTimer;
  function toast(msg, bad) {
    const t = qs('#toast');
    t.textContent = msg;
    t.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = ''), 2600);
  }

  async function api(action, data) {
    if (window.CMS_API) return window.CMS_API(action, data || {});
    const opts = { credentials: 'same-origin', headers: {} };
    if (action === 'state') opts.method = 'GET';
    else if (action === 'upload') {
      opts.method = 'POST';
      opts.body = data;
      opts.headers['X-CSRF'] = S.csrf || '';
    } else {
      opts.method = 'POST';
      opts.headers['Content-Type'] = 'application/json';
      opts.headers['X-CSRF'] = S.csrf || '';
      opts.body = JSON.stringify(data || {});
    }
    let res, body;
    try {
      res = await fetch('api.php?a=' + encodeURIComponent(action), opts);
      body = await res.json();
    } catch (e) {
      throw new Error('مفيش اتصال بالموقع دلوقتي، جرب تاني');
    }
    if (res.status === 401 && !['login', 'setup'].includes(action)) { S.user = null; render(); }
    if (!res.ok) throw new Error(body.error || 'حصلت مشكلة، جرب تاني');
    return body;
  }

  const icons = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
    posts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
    seo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    pages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>',
    star: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>',
    globe: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    img: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    code: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/></svg>',
  };

  /* ---------- SEO length checks (shared with the article editor) ---------- */
  function lenState(n, lo, hi) { return n === 0 ? '' : n < lo ? 'warn' : n > hi ? 'warn' : 'ok'; }
  function titleHint(n) { return n === 0 ? 'فاضي' : n < 30 ? 'قصير' : n > 60 ? 'طويل، جوجل هيقصه' : 'ممتاز'; }
  function descHint(n) { return n === 0 ? 'فاضي' : n < 70 ? 'قصير' : n > 160 ? 'طويل، جوجل هيقصه' : 'ممتاز'; }
  function needsWork(t, d) { return t.length < 30 || t.length > 60 || d.length < 70 || d.length > 160; }
  function counter(n, kind) {
    const lo = kind === 't' ? 30 : 70, hi = kind === 't' ? 60 : 160;
    return `<span class="count ${lenState(n, lo, hi)}">${num(n)} حرف · ${kind === 't' ? titleHint(n) : descHint(n)}</span>`;
  }
  function googlePreview(title, desc, path) {
    const t = title.length > 62 ? title.slice(0, 60) + '…' : title;
    const d = desc.length > 162 ? desc.slice(0, 158) + '…' : desc;
    const host = siteUrl().replace(/^https?:\/\//, '');
    return `<p class="gp-label">شكله في جوجل</p><div class="gp"><div class="u">${esc(host + decodeURI(path))}</div><div class="t">${esc(t || 'العنوان هيظهر هنا')}</div><div class="d">${esc(d || 'الوصف هيظهر هنا')}</div></div>`;
  }

  /* ---------- routing ---------- */
  function route() {
    const h = location.hash.replace(/^#/, '') || '/';
    const parts = h.split('/').filter(Boolean);
    return { name: parts[0] || 'home', arg: parts.slice(1).join('/') };
  }
  function go(hash) { location.hash = hash; }

  window.addEventListener('hashchange', (e) => {
    if (S.dirty && !confirm('في تعديلات ما اتحفظتش. تخرج من غير حفظ؟')) {
      S.dirty = false;
      history.replaceState(null, '', e.oldURL.slice(e.oldURL.indexOf('#')) || '#/');
      S.dirty = true;
      return;
    }
    S.dirty = false;
    render();
  });
  window.addEventListener('beforeunload', (e) => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- sign-in and first run ---------- */
  // Sign-in screens: the doctor's identity on one side, the form on the other (the form alone on phones).
  function authCard(inner) {
    const name = S.site.shortName || S.site.name || '';
    const host = siteUrl().replace(/^https?:\/\//, '');
    $app.innerHTML = `<div class="auth">
      <aside class="auth-brand"><div class="who">${markHtml('auth-logo')}<h2>${esc(name)}</h2><p>لوحة التحكم الخاصة بالموقع</p>
        <div class="dom">${icons.globe}<span>${esc(host)}</span></div></div>
        <div class="credit">تصميم وتشغيل ميدفو</div></aside>
      <main class="auth-side"><div class="auth-card">${markHtml('auth-logo')}${inner}</div></main></div>`;
  }

  function viewLogin() {
    authCard(`<h1>أهلاً بيك</h1><p class="sub">ادخل على لوحة تحكم موقع ${esc(S.site.shortName || S.site.name || '')}</p>
      ${window.CMS_DEMO_NOTE ? `<div class="err" style="background:var(--warn-bg);color:var(--warn)">${esc(window.CMS_DEMO_NOTE)}</div>` : ''}
      <form id="f"><div id="e"></div>
      <label class="f"><span>الإيميل</span><input class="in ltr" type="email" name="email" autocomplete="username" required></label>
      <label class="f"><span>الباسورد</span><input class="in ltr" type="password" name="password" autocomplete="current-password" required></label>
      <button class="btn primary block" type="submit">دخول</button></form>`);
    const f = qs('#f');
    f.email.focus();
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const b = qs('button', f); b.disabled = true;
      try {
        const r = await api('login', { email: f.email.value, password: f.password.value });
        S.csrf = r.csrf; await start();
      } catch (err) { qs('#e').innerHTML = `<div class="err">${esc(err.message)}</div>`; b.disabled = false; }
    });
  }

  function viewSetup() {
    authCard(`<h1>تشغيل اللوحة لأول مرة</h1><p class="sub">اعمل حساب صاحب الموقع. الخطوة دي بتتعمل مرة واحدة بس.</p>
      <form id="f"><div id="e"></div>
      <label class="f"><span>كود التشغيل</span><input class="in ltr" name="key" required autocomplete="off"><span class="hint">هتلاقيه في ملف setup-key.txt في مدير الملفات على الاستضافة، في فولدر medvo-cms-data.</span></label>
      <label class="f"><span>الاسم</span><input class="in" name="name" required></label>
      <label class="f"><span>الإيميل</span><input class="in ltr" type="email" name="email" autocomplete="username" required></label>
      <label class="f"><span>الباسورد</span><input class="in ltr" type="password" name="password" minlength="8" autocomplete="new-password" required><span class="hint">٨ حروف على الأقل.</span></label>
      <button class="btn primary block" type="submit">اعمل الحساب وادخل</button></form>`);
    const f = qs('#f');
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const b = qs('button', f); b.disabled = true;
      try {
        const r = await api('setup', { key: f.key.value, name: f.name.value, email: f.email.value, password: f.password.value });
        S.csrf = r.csrf; await start();
      } catch (err) { qs('#e').innerHTML = `<div class="err">${esc(err.message)}</div>`; b.disabled = false; }
    });
  }

  /* ---------- the frame around every screen ---------- */
  const NAV = [['home', 'الرئيسية', '#/'], ['posts', 'المقالات', '#/posts'], ['pages', 'الصفحات', '#/pages'], ['seo', 'السيو', '#/seo'], ['settings', 'الإعدادات', '#/settings']];
  // Sidebar groups: what the doctor writes, how it shows in Google, and the site itself.
  const NAV_GROUPS = [['', ['home']], ['المحتوى', ['posts', 'pages']], ['الظهور في جوجل', ['seo']], ['الموقع', ['settings']]];
  function frame(active, title, body, opts = {}) {
    const link = ([k, l, href]) => `<a href="${href}" class="${k === active ? 'on' : ''}" ${k === active ? 'aria-current="page"' : ''}>${icons[k]}<span>${l}</span></a>`;
    const nav = NAV.map(link).join('');
    const sideNav = NAV_GROUPS.map(([label, keys]) => (label ? `<div class="nav-label">${label}</div>` : '') + keys.map((k) => link(NAV.find((n) => n[0] === k))).join('')).join('');
    const first = (S.user.name || '').trim().charAt(0);
    const role = S.user.role === 'owner' ? 'صاحب الموقع' : 'محرر';
    $app.innerHTML = `<div class="shell ${opts.mobileBar ? 'has-mobile-bar' : ''}">
      <aside class="side"><div class="brand">${markHtml('mark')}<div><b>${esc(S.site.shortName || S.site.name)}</b><small>لوحة تحكم الموقع</small></div></div>
        <nav class="nav" aria-label="أقسام اللوحة">${sideNav}</nav>
        <a class="side-site" href="${esc(siteHref('/'))}" target="_blank" rel="noopener"><i class="dot" aria-hidden="true"></i><span>${esc(siteUrl().replace(/^https?:\/\//, ''))}</span>${icons.ext}</a>
        <div class="me"><div class="av" aria-hidden="true">${esc(first)}</div><div class="who"><b>${esc(S.user.name)}</b><small>${role}</small></div>
          <button class="icon-btn" id="logout" title="خروج" aria-label="خروج">${icons.out}</button></div></aside>
      <div class="main"><header class="top"><h2>${title}</h2><a class="site-link" href="${esc(siteHref('/'))}" target="_blank" rel="noopener">${icons.ext}<span>شوف الموقع</span></a></header>
        <div class="content">${body}</div>${opts.mobileBar || ''}</div>
      <nav class="bottom-nav">${nav}</nav></div>`;
    qs('#logout').addEventListener('click', async () => { await api('logout').catch(() => {}); S.user = null; S.csrf = null; go('#/'); render(); });
  }

  /* ---------- home ---------- */
  function viewHome() {
    const d = S.data;
    const pub = d.posts.filter((p) => p.status === 'published').length;
    const drafts = d.posts.filter((p) => p.status !== 'published').length;
    // Every page and article, with what's wrong with how it shows in Google (if anything).
    const why = (t, s) => (t.length < 30 ? 'العنوان قصير' : t.length > 60 ? 'العنوان طويل' : !s.length ? 'مفيش وصف' : s.length < 70 ? 'الوصف قصير' : s.length > 160 ? 'الوصف طويل' : '');
    const all = [].concat(
      d.pages.map((p) => ({ label: p.label, why: why(p.title, p.description), href: '#/seo/need' })),
      d.posts.map((p) => ({ label: p.title, why: why(p.seoTitle || p.title, p.description), href: '#/posts/edit/' + p.slug })));
    const fix = all.filter((x) => x.why);
    const total = all.length, good = total - fix.length;
    const pct = total ? Math.round((good / total) * 100) : 100;
    const C = 2 * Math.PI * 38;
    const latest = [...d.posts].sort((a, b) => (b.updated || b.date).localeCompare(a.updated || a.date)).slice(0, 5);
    const hour = new Date().getHours();
    const hi = hour < 12 ? 'صباح الخير' : 'مساء الخير';
    frame('home', 'الرئيسية', `
      <section class="hello">
        <div>
          <h1>${hi} يا ${esc((S.user.name || '').split(' ')[0])}</h1>
          <p>ده ملخص موقع ${esc(S.site.shortName || S.site.name || '')} النهارده.</p>
          <div class="figs">
            <a href="#/posts"><b>${num(pub)}</b><span>مقال منشور</span></a>
            <a href="#/posts/drafts"><b>${num(drafts)}</b><span>${drafts === 1 ? 'مسودة' : 'مسودات'}</span></a>
            <a href="#/seo/need" class="${fix.length ? 'warn' : ''}"><b>${num(fix.length)}</b><span>محتاجة تحسين في جوجل</span></a>
          </div>
        </div>
        <a class="health" href="#/seo">
          <div class="ring"><svg viewBox="0 0 88 88" aria-hidden="true"><circle class="bg" cx="44" cy="44" r="38"/><circle class="fg" cx="44" cy="44" r="38" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C * (1 - pct / 100)).toFixed(1)}"/></svg><b>${num(pct)}٪</b></div>
          <div><strong>جاهزية الموقع لجوجل</strong><small>${num(good)} من ${num(total)} صفحة ومقال عنوانهم ووصفهم مظبوطين</small></div>
        </a>
      </section>

      <div class="sec-head"><h3>ابدأ من هنا</h3></div>
      <div class="grid quick">
        <a class="card" href="#/posts/new"><span class="ic">${icons.plus}</span><span>اكتب مقال جديد<small>بالصور والعناوين زي الوورد</small></span></a>
        <a class="card" href="#/pages"><span class="ic">${icons.pages}</span><span>عدّل نصوص وصور الصفحات<small>الرئيسية، عن الدكتور، الخدمات، الفروع</small></span></a>
        <a class="card" href="#/pages/new-pages"><span class="ic">${icons.plus}</span><span>اعمل صفحة جديدة<small>لخدمة أو لمنطقة جديدة</small></span></a>
        <a class="card" href="#/seo"><span class="ic">${icons.seo}</span><span>عناوين الصفحات في جوجل<small>العنوان والوصف لكل صفحة</small></span></a>
        <a class="card" href="#/pages/reviews"><span class="ic">${icons.star}</span><span>تقييمات المرضى<small>بتظهر في الصفحة الرئيسية</small></span></a>
        <a class="card" href="#/settings"><span class="ic">${icons.code}</span><span>أكواد التتبع<small>أناليتكس، بكسل، سيرش كونسول</small></span></a>
      </div>

      <div class="two">
        <div>
          <div class="sec-head"><h3>آخر المقالات</h3><a href="#/posts">كل المقالات</a></div>
          <div class="list">${latest.map(postRow).join('') || '<div class="empty">لسه مفيش مقالات. ابدأ بأول مقال من "اكتب مقال جديد".</div>'}</div>
        </div>
        <div>
          <div class="sec-head"><h3>محتاج تحسين في جوجل</h3>${fix.length ? '<a href="#/seo/need">افتح السيو</a>' : ''}</div>
          <div class="list">${fix.slice(0, 5).map((x) => `<a class="item fix-item" href="${esc(x.href)}"><div class="grow"><div class="t">${esc(x.label)}</div></div><span class="why">${x.why}</span></a>`).join('')
            || '<div class="all-good"><b>كله تمام</b>كل الصفحات عنوانها ووصفها في جوجل مظبوطين.</div>'}</div>
        </div>
      </div>`);
    requestAnimationFrame(() => requestAnimationFrame(() => { const fg = qs('.ring .fg'); if (fg) fg.style.strokeDashoffset = fg.dataset.off; }));
  }

  function postRow(p) {
    const img = p.image ? `style="background-image:url('${esc(siteHref(p.image))}')"` : '';
    return `<a class="item" href="#/posts/edit/${esc(p.slug)}"><div class="thumb" ${img}>${p.image ? '' : icons.posts}</div>
      <div class="grow"><div class="t">${esc(p.title)}</div><div class="m">${esc(p.category || '')}${p.category ? ' · ' : ''}${arDate(p.date)}</div></div>
      <span class="chip ${p.status === 'published' ? 'pub' : 'draft'}">${p.status === 'published' ? 'منشور' : 'مسودة'}</span></a>`;
  }

  /* ---------- article list ---------- */
  function viewPosts(filter) {
    const top = `<div class="tabs"><a class="${filter === 'categories' ? '' : 'on'}" href="#/posts">المقالات</a><a class="${filter === 'categories' ? 'on' : ''}" href="#/posts/categories">الأقسام</a></div>`;
    if (filter === 'categories') return viewCategories(top);
    let tab = filter === 'drafts' ? 'draft' : 'all', q = '';
    frame('posts', 'المقالات', `${top}
      <div class="row" style="margin-bottom:12px"><input class="in search" id="q" placeholder="دوّر على مقال…" style="flex:1;margin:0"><a class="btn primary" href="#/posts/new">${icons.plus}<span>مقال جديد</span></a></div>
      <div class="tabs sub" id="tabs"><button data-t="all">الكل</button><button data-t="published">منشور</button><button data-t="draft">مسودات</button></div>
      <div class="list" id="list"></div>`);
    const draw = () => {
      qsa('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
      const list = [...S.data.posts].sort((a, b) => b.date.localeCompare(a.date))
        .filter((p) => tab === 'all' || (tab === 'published' ? p.status === 'published' : p.status !== 'published'))
        .filter((p) => !q || (p.title + ' ' + p.category).includes(q));
      qs('#list').innerHTML = list.map(postRow).join('') || '<div class="empty">مفيش مقالات هنا</div>';
    };
    qs('#tabs').addEventListener('click', (e) => { if (e.target.dataset.t) { tab = e.target.dataset.t; draw(); } });
    qs('#q').addEventListener('input', (e) => { q = e.target.value.trim(); draw(); });
    draw();
  }

  /* ---------- writing tools shared by articles and new pages ---------- */
  const TR = { 'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ئ': 'e', 'ؤ': 'o', 'ء': '' };
  function slugify(s) {
    return String(s).toLowerCase().replace(/[ً-ٟ]/g, '').split('').map((c) => (TR[c] !== undefined ? TR[c] : c)).join('')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-').slice(0, 70);
  }
  const catNames = () => S.data.categories.map((c) => (typeof c === 'string' ? c : c.name));

  // A picture box: click to upload, with a field for the text that describes the picture.
  function imageField(id, url, alt, hint) {
    return `<div class="img-box" id="${id}Box"></div><input type="file" id="${id}File" accept="image/*" hidden>
      <label class="f" style="margin:10px 0 0"><span class="small">وصف الصورة (النص البديل)</span><input class="in" id="${id}Alt" value="${esc(alt || '')}" placeholder="مثال: الدكتور أثناء الكشف على طفل"></label>
      <span class="hint">${hint}</span>`;
  }
  function bindImage(id, get, set, onChange) {
    const box = qs('#' + id + 'Box');
    const draw = () => {
      const u = get();
      box.classList.toggle('has', !!u);
      box.style.backgroundImage = u ? `url('${siteHref(u)}')` : '';
      box.innerHTML = u ? '<button type="button" class="x">شيل الصورة</button>' : `<div>${icons.img}<div>اضغط عشان ترفع صورة</div></div>`;
    };
    box.addEventListener('click', (e) => {
      if (e.target.classList.contains('x')) { set(''); draw(); onChange(); return; }
      qs('#' + id + 'File').click();
    });
    qs('#' + id + 'File').addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      box.innerHTML = '<div>جاري رفع الصورة وضغطها…</div>';
      try { set((await upload(file)).url); onChange(); } catch (err) { toast(err.message, true); }
      e.target.value = ''; draw();
    });
    qs('#' + id + 'Alt').addEventListener('input', onChange);
    draw();
  }

  // Questions and answers shown at the end, and given to Google as an FAQ.
  function faqField(list) {
    return `<div class="card"><h3>أسئلة شائعة</h3><p class="muted small" style="margin-top:-6px">بتظهر في آخر الصفحة، وجوجل ممكن يعرضها تحت النتيجة.</p>
      <div id="faq"></div><button type="button" class="btn" id="faqAdd">${icons.plus}<span>ضيف سؤال</span></button></div>`;
  }
  function bindFaq(list, onChange) {
    const box = qs('#faq');
    const draw = () => {
      box.innerHTML = list.map((f, i) => `<div class="faq-row" data-i="${i}"><input class="in" data-k="q" value="${esc(f.q)}" placeholder="السؤال">
        <textarea class="in" data-k="a" rows="2" placeholder="الإجابة">${esc(f.a)}</textarea>
        <div class="row"><button type="button" class="btn ghost small" data-up ${i ? '' : 'disabled'}>لفوق</button><span class="spacer"></span><button type="button" class="btn ghost small danger" data-rm>امسح</button></div></div>`).join('');
    };
    box.addEventListener('input', (e) => { const r = e.target.closest('.faq-row'); if (!r) return; list[+r.dataset.i][e.target.dataset.k] = e.target.value; onChange(); });
    box.addEventListener('click', (e) => {
      const r = e.target.closest('.faq-row'); if (!r) return; const i = +r.dataset.i;
      if (e.target.closest('[data-rm]')) { list.splice(i, 1); draw(); onChange(); }
      if (e.target.closest('[data-up]') && i) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; draw(); onChange(); }
    });
    qs('#faqAdd').addEventListener('click', () => { if (list.length >= 20) return toast('أقصى حاجة ٢٠ سؤال', true); list.push({ q: '', a: '' }); draw(); qs('.faq-row:last-child input').focus(); onChange(); });
    draw();
  }

  async function richEditor(selector, onChange) {
    if (S.editor) { try { S.editor.remove(); } catch (e) {} S.editor = null; }
    const mobile = window.matchMedia('(max-width:900px)').matches;
    const eds = await window.tinymce.init({
      selector, license_key: 'gpl', language: 'ar', directionality: 'rtl', base_url: window.CMS_TINYMCE_BASE || 'vendor/tinymce', suffix: '.min',
      menubar: false, branding: false, promotion: false, statusbar: false, min_height: mobile ? 360 : 480, autoresize_bottom_margin: 30,
      plugins: 'lists link image table autolink directionality wordcount autoresize code',
      toolbar: mobile ? 'blocks bold | bullist numlist | link image | undo redo' : 'blocks | bold italic underline | bullist numlist blockquote | link image table | alignright aligncenter | undo redo | code',
      toolbar_mode: 'sliding', toolbar_sticky: true, toolbar_sticky_offset: mobile ? 56 : 64,
      block_formats: 'فقرة=p; عنوان رئيسي (H2)=h2; عنوان فرعي (H3)=h3; عنوان صغير (H4)=h4',
      content_style: 'body{font-family:"IBM Plex Sans Arabic",Tahoma,sans-serif;font-size:17px;line-height:1.9;color:#16202f;max-width:760px;margin:12px auto;padding:0 6px}img{max-width:100%;height:auto;border-radius:8px}img:not([alt]),img[alt=""]{outline:3px dashed #e0a100;outline-offset:2px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:6px 8px}h2{font-size:1.4em}h3{font-size:1.2em}',
      link_default_target: '', link_title: false, link_target_list: false,
      // Pick a page of the site from a list, so internal links are one click.
      link_list: (done) => done([{ title: 'اختار صفحة من الموقع…', value: '' }].concat(S.data.links || [])),
      image_dimensions: false, image_description: true, image_title: false,
      automatic_uploads: true, paste_data_images: false, images_file_types: 'jpg,jpeg,png,webp,gif', object_resizing: 'img',
      images_upload_handler: (blob) => upload(blob.blob()).then((r) => r.url),
      relative_urls: false, convert_urls: false, remove_script_host: true,
      valid_elements: 'p,br,h2[id],h3[id],h4[id],strong/b,em/i,u,s,ul,ol,li,blockquote,a[href|title],img[src|alt|width|height],figure,figcaption,table,thead,tbody,tr,th[colspan|rowspan],td[colspan|rowspan],hr,code,pre',
      setup: (ed) => ed.on('input change undo redo SetContent', onChange),
    });
    S.editor = eds[0];
    return S.editor;
  }
  // Counts pictures in the text that have no description for Google and screen readers.
  function missingAlt(html) {
    const d = document.createElement('div'); d.innerHTML = html;
    return qsa('img', d).filter((i) => !(i.getAttribute('alt') || '').trim()).length;
  }

  /* ---------- article and new-page editor ---------- */
  const KINDS = { service: 'صفحة خدمة', area: 'صفحة منطقة', other: 'صفحة عادية' };
  const TEMPLATES = {
    service: '<h2>إيه هي الحالة دي؟</h2><p>اشرح الحالة بكلام بسيط.</p><h2>الأعراض</h2><ul><li>عرض</li></ul><h2>إمتى تزور الدكتور؟</h2><p></p><h2>خيارات العلاج</h2><p></p>',
    area: '<h2>عيادة الدكتور في المنطقة</h2><p>اكتب عنوان الفرع وإزاي توصل له.</p><h2>الخدمات المتاحة في الفرع</h2><ul><li>خدمة</li></ul><h2>مواعيد الفرع</h2><p></p>',
    other: '',
  };

  async function viewEditor(kind, slug) {
    const isPage = kind === 'page', isNew = !slug;
    const nav = isPage ? 'pages' : 'posts', what = isPage ? 'الصفحة' : 'المقال';
    let p;
    if (isNew && isPage) {
      const k = KINDS[route().arg.split('/')[1]] ? route().arg.split('/')[1] : 'service';
      p = { slug: '', kind: k, title: '', seoTitle: '', description: '', eyebrow: k === 'area' ? 'فروعنا' : (k === 'service' ? 'التخصصات' : ''), lead: '', specialty: '', image: '', imageAlt: '', status: 'draft', html: TEMPLATES[k], faq: [], noindex: false };
    } else if (isNew) p = { slug: '', title: '', seoTitle: '', description: '', category: catNames()[0] || '', specialty: '', image: '', imageAlt: '', status: 'draft', date: today(), html: '', faq: [], noindex: false };
    else {
      frame(nav, 'تعديل ' + what, `<div class="empty">جاري الفتح…</div>`);
      try { p = isPage ? (await api('cpage.get', { slug })).page : (await api('post.get', { slug })).post; }
      catch (e) { frame(nav, 'تعديل ' + what, `<div class="err">${esc(e.message)}</div><a class="btn" href="${isPage ? '#/pages/new-pages' : '#/posts'}">رجوع</a>`); return; }
    }
    const faq = (p.faq || []).map((f) => ({ q: f.q, a: f.a }));
    const original = p.slug, wasPublished = p.status === 'published';
    const base = isPage ? '/' : '/blog/';
    let slugTouched = !isNew, image = p.image || '';
    const catOpts = [...new Set([...catNames(), p.category].filter(Boolean))].map((c) => `<option ${c === p.category ? 'selected' : ''}>${esc(c)}</option>`).join('');
    const specOpts = '<option value="">من غير</option>' + S.data.specialties.map((s) => `<option value="${esc(s.slug)}" ${s.slug === p.specialty ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    const pubLabel = wasPublished ? 'حفظ التعديلات' : (isPage ? 'نشر الصفحة' : 'نشر المقال');
    const saveBtns = (cls) => `<button class="btn primary ${cls}" data-save="published">${pubLabel}</button><button class="btn ${cls}" data-save="draft">${wasPublished ? 'رجّعها مسودة' : 'حفظ مسودة'}</button>`;
    const pageHead = isPage ? `<div class="card"><h3>رأس الصفحة</h3>
        <label class="f"><span>الكلمة الصغيرة فوق العنوان</span><input class="in" id="eyebrow" value="${esc(p.eyebrow)}" placeholder="مثال: التخصصات"></label>
        <label class="f" style="margin:0"><span>جملة تحت العنوان</span><textarea class="in" id="lead" rows="2" placeholder="جملة أو اتنين بيلخصوا الصفحة">${esc(p.lead)}</textarea></label></div>` : '';
    const sideMeta = isPage
      ? `<label class="f"><span>نوع الصفحة</span><select class="in" id="kind">${Object.entries(KINDS).map(([k, l]) => `<option value="${k}" ${k === p.kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
         <label class="f" style="margin:0"><span>التخصص المرتبط</span><select class="in" id="spec">${specOpts}</select><span class="hint">بيظهر رابط للتخصص وآخر المقالات بتاعته في الصفحة.</span></label>`
      : `<label class="f"><span>القسم</span><select class="in" id="cat">${catOpts}</select></label>
         <label class="f"><span>التخصص المرتبط</span><select class="in" id="spec">${specOpts}</select><span class="hint">المقال هيظهر في صفحة التخصص ده كمان.</span></label>
         <label class="f" style="margin:0"><span>تاريخ النشر</span><input class="in" type="date" id="date" value="${esc(p.date)}"></label>`;
    frame(nav, isNew ? (isPage ? 'صفحة جديدة' : 'مقال جديد') : 'تعديل ' + what, `
      <div class="editor">
        <div class="ed-main">
          <div class="card"><input class="title-in" id="title" placeholder="${isPage ? 'عنوان الصفحة (H1)' : 'عنوان المقال (H1)'}" value="${esc(p.title)}">
            <textarea id="body">${esc(p.html)}</textarea><div id="altWarn"></div></div>
          ${pageHead}
          ${faqField()}
          <div class="card">
            <h3>جوجل والسيو</h3>
            <div class="label-row"><span>العنوان في جوجل</span><span id="ct"></span></div>
            <input class="in" id="seoTitle" value="${esc(p.seoTitle)}" placeholder="لو سبته فاضي هيبقى العنوان + اسم الدكتور">
            <div class="label-row" style="margin-top:14px"><span>الوصف في جوجل</span><span id="cd"></span></div>
            <textarea class="in" id="desc" rows="3" placeholder="جملتين بيشرحوا ${what} ويشجعوا الناس تفتحه">${esc(p.description)}</textarea>
            ${isPage ? '' : '<span class="hint">الوصف ده كمان بيظهر تحت عنوان المقال في صفحة المقالات.</span>'}
            <div style="margin-top:14px" id="gp"></div>
            <label class="check"><input type="checkbox" id="noindex" ${p.noindex ? 'checked' : ''}><span>اخفي ${what} من جوجل<small>هتفضل مفتوحة للي معاه الرابط، بس جوجل مش هيعرضها ومش هتبقى في خريطة الموقع.</small></span></label>
          </div>
        </div>
        <div class="sticky-actions">
          <div class="card hide-m"><div class="actions">${saveBtns('block')}</div><div id="viewLink"></div></div>
          <div class="card">
            <div class="row" style="margin-bottom:14px"><b class="small">الحالة</b><span class="spacer"></span><span class="chip ${wasPublished ? 'pub' : 'draft'}">${wasPublished ? 'منشور على الموقع' : 'مسودة، مش ظاهر للناس'}</span></div>
            ${sideMeta}
          </div>
          <div class="card"><h3>صورة ${what}</h3>${imageField('img', image, p.imageAlt, 'بتظهر لما حد يشير الرابط على فيسبوك أو واتساب. بتتصغر وتتضغط لوحدها.')}</div>
          <div class="card"><details class="more" ${isNew ? 'open' : ''}><summary>رابط ${what}</summary>
            <div style="margin-top:10px"><input class="in ltr" id="slug" value="${esc(p.slug)}" placeholder="knee-pain"><span class="hint" id="slugHint"></span>
            <span class="hint">${wasPublished ? 'لو غيّرت الرابط، الرابط القديم هيتحوّل للجديد لوحده عشان محدش يوصل لصفحة مش موجودة.' : 'الأفضل كلمتين أو تلاتة بالإنجليزي زي knee-pain.'}</span></div></details></div>
          ${isNew ? '' : `<div class="card"><button class="btn danger block" id="del">امسح ${what}</button></div>`}
        </div>
      </div>`, { mobileBar: `<div class="mobile-bar show-m">${saveBtns('')}</div>` });

    const f = { title: qs('#title'), seoTitle: qs('#seoTitle'), desc: qs('#desc'), slug: qs('#slug'), cat: qs('#cat'), spec: qs('#spec'), date: qs('#date'), kind: qs('#kind'), eyebrow: qs('#eyebrow'), lead: qs('#lead'), noindex: qs('#noindex'), alt: qs('#imgAlt') };
    const dirty = () => { S.dirty = true; };
    const short = S.site.shortName ? ' | ' + S.site.shortName : '';
    const drawSeo = () => {
      const t = f.seoTitle.value.trim() || (f.title.value.trim() ? f.title.value.trim() + short : '');
      qs('#ct').innerHTML = counter(t.length, 't');
      qs('#cd').innerHTML = counter(f.desc.value.trim().length, 'd');
      qs('#gp').innerHTML = f.noindex.checked ? '<div class="note">الصفحة دي مخفية من جوجل.</div>' : googlePreview(t, f.desc.value.trim(), base + (f.slug.value || 'الرابط') + '/');
      qs('#slugHint').textContent = 'العنوان على الموقع: ' + siteUrl().replace(/^https?:\/\//, '') + base + (f.slug.value || '…') + '/';
    };
    const drawAlt = () => {
      const n = S.editor ? missingAlt(S.editor.getContent()) : 0;
      qs('#altWarn').innerHTML = n ? `<div class="note warn">في ${num(n)} ${n === 1 ? 'صورة' : 'صور'} من غير وصف (نص بديل). اضغط على الصورة واختار أيقونة الصورة واكتب الوصف، ده مهم لجوجل.</div>` : '';
    };
    const drawView = () => {
      qs('#viewLink').innerHTML = original && wasPublished ? `<a class="small" style="display:block;margin-top:10px;text-align:center" href="${esc(siteHref(base + original + '/'))}" target="_blank" rel="noopener">افتح ${what} على الموقع</a>` : '';
    };
    drawSeo(); drawView();
    bindImage('img', () => image, (u) => { image = u; }, dirty);
    bindFaq(faq, dirty);

    f.title.addEventListener('input', () => { if (!slugTouched) f.slug.value = slugify(f.title.value); drawSeo(); dirty(); });
    f.slug.addEventListener('input', () => { slugTouched = true; f.slug.value = f.slug.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'); drawSeo(); dirty(); });
    [f.seoTitle, f.desc, f.eyebrow, f.lead].filter(Boolean).forEach((el) => el.addEventListener('input', () => { drawSeo(); dirty(); }));
    [f.cat, f.spec, f.date, f.kind, f.noindex].filter(Boolean).forEach((el) => el.addEventListener('change', () => { drawSeo(); dirty(); }));

    let altTimer;
    await richEditor('#body', () => { dirty(); clearTimeout(altTimer); altTimer = setTimeout(drawAlt, 400); });
    S.dirty = false; drawAlt();

    async function save(target) {
      const html = S.editor ? S.editor.getContent() : qs('#body').value;
      const data = { original, slug: f.slug.value.trim() || slugify(f.title.value), title: f.title.value.trim(), seoTitle: f.seoTitle.value.trim(), description: f.desc.value.trim(),
        specialty: f.spec.value, image, imageAlt: f.alt.value.trim(), status: target, html, noindex: f.noindex.checked,
        faq: faq.filter((x) => x.q.trim() && x.a.trim()) };
      if (isPage) Object.assign(data, { kind: f.kind.value, eyebrow: f.eyebrow.value.trim(), lead: f.lead.value.trim() });
      else Object.assign(data, { category: f.cat.value, date: f.date.value });
      if (target === 'published' && !data.description) { toast('اكتب الوصف في جوجل قبل النشر', true); f.desc.focus(); return; }
      if (wasPublished && original && data.slug !== original && !confirm(`هتغيّر الرابط من ${original} لـ ${data.slug}. الرابط القديم هيتحول للجديد لوحده. تكمّل؟`)) return;
      qsa('[data-save]').forEach((b) => (b.disabled = true));
      try {
        const r = await api(isPage ? 'cpage.save' : 'post.save', data);
        if (r.redirects) S.data.redirects = r.redirects;
        if (r.links) S.data.links = r.links;
        if (isPage) S.data.customPages = r.customPages;
        else {
          const i = S.data.posts.findIndex((x) => x.slug === original);
          const summary = Object.assign({}, r.post); delete summary.html;
          if (i >= 0) S.data.posts[i] = summary; else S.data.posts.unshift(summary);
        }
        const saved = isPage ? r.page : r.post;
        S.dirty = false;
        toast(target === 'published' ? (isPage ? 'الصفحة اتنشرت على الموقع' : 'المقال اتنشر على الموقع') : 'اتحفظ كمسودة');
        const to = (isPage ? '#/pages/custom/' : '#/posts/edit/') + saved.slug;
        if (saved.slug !== original || isNew) go(to); else viewEditor(kind, saved.slug);
      } catch (e) { toast(e.message, true); qsa('[data-save]').forEach((b) => (b.disabled = false)); }
    }
    qsa('[data-save]').forEach((b) => b.addEventListener('click', () => save(b.dataset.save)));
    const del = qs('#del');
    if (del) del.addEventListener('click', async () => {
      if (!confirm(`متأكد إنك عايز تمسح ${what} ده؟ مش هيظهر على الموقع تاني${wasPublished ? '، والرابط بتاعه هيتحول لصفحة تانية' : ''}.`)) return;
      try {
        const r = await api(isPage ? 'cpage.delete' : 'post.delete', { slug: original });
        if (r.redirects) S.data.redirects = r.redirects;
        if (isPage) S.data.customPages = r.customPages; else S.data.posts = S.data.posts.filter((x) => x.slug !== original);
        S.dirty = false; toast(isPage ? 'الصفحة اتمسحت' : 'المقال اتمسح'); go(isPage ? '#/pages/new-pages' : '#/posts');
      } catch (e) { toast(e.message, true); }
    });
  }

  async function upload(file) {
    if (file.size > 8 * 1024 * 1024) throw new Error('الصورة أكبر من ٨ ميجا');
    const fd = new FormData();
    fd.append('file', file, file.name || 'image.png');
    return api('upload', fd);
  }

  /* ---------- the site's pages: texts, pictures, new pages, reviews ---------- */
  function viewPages(arg) {
    const tab = ['new-pages', 'reviews'].includes(arg) ? arg : 'site';
    const tabs = `<div class="tabs" id="tabs"><a class="${tab === 'site' ? 'on' : ''}" href="#/pages">صفحات الموقع</a><a class="${tab === 'new-pages' ? 'on' : ''}" href="#/pages/new-pages">صفحات جديدة</a><a class="${tab === 'reviews' ? 'on' : ''}" href="#/pages/reviews">تقييمات المرضى</a></div>`;
    if (tab === 'reviews') return viewReviews(tabs);
    if (tab === 'new-pages') {
      const list = S.data.customPages || [];
      frame('pages', 'الصفحات', `${tabs}
        <p class="muted" style="margin-top:0">صفحات تعملها بنفسك بنفس شكل الموقع، زي صفحة لخدمة جديدة أو لمنطقة جديدة.</p>
        <div class="grid quick" style="margin-bottom:14px">
          <a class="card" href="#/pages/new/service"><span class="ic">${icons.plus}</span><span>صفحة خدمة<small>حالة أو عملية جديدة</small></span></a>
          <a class="card" href="#/pages/new/area"><span class="ic">${icons.plus}</span><span>صفحة منطقة<small>فرع أو منطقة بتخدمها</small></span></a>
          <a class="card" href="#/pages/new/other"><span class="ic">${icons.plus}</span><span>صفحة عادية<small>أي محتوى تاني</small></span></a>
        </div>
        <div class="list">${list.map((p) => `<a class="item" href="#/pages/custom/${esc(p.slug)}"><div class="grow"><div class="t">${esc(p.title)}</div><div class="m ltr-m">/${esc(p.slug)}/</div></div>
          ${p.noindex ? '<span class="chip">مخفية من جوجل</span>' : ''}<span class="chip">${esc(KINDS[p.kind] || KINDS.other)}</span><span class="chip ${p.status === 'published' ? 'pub' : 'draft'}">${p.status === 'published' ? 'منشورة' : 'مسودة'}</span></a>`).join('') || '<div class="empty">لسه مفيش صفحات جديدة</div>'}</div>`);
      return;
    }
    frame('pages', 'الصفحات', `${tabs}
      <p class="muted" style="margin-top:0">اختار صفحة وعدّل أي عنوان أو كلام أو صورة فيها. شكل الصفحة وتصميمها بيفضلوا زي ما هما.</p>
      <input class="in search" id="q" placeholder="دوّر على صفحة…">
      <div class="list" id="list"></div>`);
    const draw = (q) => {
      qs('#list').innerHTML = S.data.pages.filter((p) => !q || p.label.includes(q)).map((p) => `<a class="item" href="#/pages/edit/${encodeURIComponent(p.path)}"><div class="grow"><div class="t">${esc(p.label)}</div><div class="m ltr-m">${esc(decodeURI(p.path))}</div></div>
        ${p.contentEdits ? `<span class="chip">${num(p.contentEdits)} تعديل</span>` : ''}${p.noindex ? '<span class="chip">مخفية من جوجل</span>' : ''}<span class="btn small-btn">عدّل</span></a>`).join('');
    };
    qs('#q').addEventListener('input', (e) => draw(e.target.value.trim()));
    draw('');
  }

  const LEVELS = { h1: 'عنوان الصفحة (H1)', h2: 'عنوان رئيسي (H2)', h3: 'عنوان فرعي (H3)', h4: 'عنوان صغير (H4)' };
  async function viewContent(path) {
    const page = S.data.pages.find((p) => p.path === path);
    if (!page) { go('#/pages'); return; }
    frame('pages', esc(page.label), '<div class="empty">جاري فتح الصفحة…</div>');
    let fields;
    try { fields = (await api('content.get', { path })).fields; } catch (e) { frame('pages', esc(page.label), `<div class="err">${esc(e.message)}</div>`); return; }
    const state = {};
    fields.forEach((fl) => { state[fl.k] = fl.kind === 'text' ? { text: fl.value, level: fl.level } : { src: fl.newSrc, alt: fl.newAlt, w: 0, h: 0 }; });
    const groups = [];
    fields.forEach((fl) => { const g = fl.section || 'أعلى الصفحة'; if (!groups.length || groups[groups.length - 1].name !== g) groups.push({ name: g, items: [] }); groups[groups.length - 1].items.push(fl); });
    const saveBtns = (cls) => `<button class="btn primary ${cls}" data-save>حفظ التعديلات</button><a class="btn ${cls}" href="${esc(siteHref(path))}" target="_blank" rel="noopener">${icons.ext}<span>افتح الصفحة</span></a>`;
    const field = (fl) => {
      if (fl.kind === 'img') {
        const cur = state[fl.k].src || fl.src;
        return `<div class="cf img" data-k="${fl.k}"><div class="cf-img" style="background-image:url('${esc(siteHref(cur))}')"></div>
          <div class="grow"><label class="f" style="margin:0 0 8px"><span class="small">وصف الصورة (النص البديل)</span><input class="in" data-alt value="${esc(state[fl.k].alt)}" placeholder="اكتب وصف للصورة"></label>
          <div class="row"><button type="button" class="btn" data-pick>غيّر الصورة</button>${fl.edited ? '<button type="button" class="btn ghost small" data-reset>رجّع الأصلي</button>' : ''}<input type="file" accept="image/*" hidden data-file></div>
          ${fl.count > 1 ? `<span class="hint">الصورة دي موجودة في ${num(fl.count)} أماكن في الصفحة، والتغيير هيبقى فيهم كلهم.</span>` : ''}</div></div>`;
      }
      const long = fl.text.length > 70 || fl.text.includes('\n');
      const isHead = /^h[1-4]$/.test(fl.tag);
      return `<div class="cf ${isHead ? 'head' : ''}" data-k="${fl.k}">
        ${isHead ? `<div class="row" style="margin-bottom:6px"><select class="in lvl" data-level>${Object.entries(LEVELS).map(([k, l]) => `<option value="${k}" ${k === state[fl.k].level ? 'selected' : ''}>${l}</option>`).join('')}</select>${fl.edited ? '<button type="button" class="btn ghost small" data-reset>رجّع الأصلي</button>' : ''}</div>` : ''}
        ${long ? `<textarea class="in" data-text rows="${Math.min(8, Math.ceil(fl.text.length / 70) + 1)}">${esc(state[fl.k].text)}</textarea>` : `<input class="in" data-text value="${esc(state[fl.k].text)}">`}
        ${!isHead && fl.edited ? '<button type="button" class="btn ghost small" data-reset>رجّع الأصلي</button>' : ''}
        ${fl.count > 1 ? `<span class="hint">الكلام ده متكرر ${num(fl.count)} مرات في الصفحة، والتعديل هيغيّره في كل الأماكن.</span>` : ''}</div>`;
    };
    frame('pages', esc(page.label), `
      <div class="editor">
        <div class="ed-main">
          <div class="row" style="margin-bottom:12px"><a class="btn ghost" href="#/pages">← كل الصفحات</a><span class="spacer"></span><input class="in search" id="q" placeholder="دوّر على كلام في الصفحة…" style="max-width:320px;margin:0"></div>
          <div id="h1warn"></div>
          ${groups.map((g, gi) => `<details class="card group" ${gi < 2 ? 'open' : ''}><summary><b>${esc(g.name)}</b><span class="muted small">${num(g.items.length)}</span></summary>${g.items.map(field).join('')}</details>`).join('')}
        </div>
        <div class="sticky-actions"><div class="card hide-m"><div class="actions">${saveBtns('block')}</div>
          <p class="hint">التعديل بيظهر على الموقع أول ما تحفظ. لتغيير عنوان ووصف الصفحة في جوجل روح لشاشة السيو.</p></div></div>
      </div>`, { mobileBar: `<div class="mobile-bar show-m">${saveBtns('')}</div>` });

    const byK = Object.fromEntries(fields.map((fl) => [fl.k, fl]));
    const drawH1 = () => {
      const n = fields.filter((fl) => fl.kind === 'text' && state[fl.k].level === 'h1').length;
      qs('#h1warn').innerHTML = n > 1 ? `<div class="note warn">الصفحة فيها ${num(n)} عناوين من نوع H1. الأفضل لجوجل يبقى فيه H1 واحد بس.</div>` : '';
    };
    drawH1();
    const content = qs('.ed-main');
    content.addEventListener('input', (e) => {
      const box = e.target.closest('.cf'); if (!box) return; const k = box.dataset.k;
      if (e.target.matches('[data-text]')) state[k].text = e.target.value;
      if (e.target.matches('[data-alt]')) state[k].alt = e.target.value;
      S.dirty = true;
    });
    content.addEventListener('change', (e) => {
      const box = e.target.closest('.cf'); if (!box) return; const k = box.dataset.k;
      if (e.target.matches('[data-level]')) { state[k].level = e.target.value; S.dirty = true; drawH1(); }
      if (e.target.matches('[data-file]')) {
        const file = e.target.files[0]; if (!file) return;
        qs('.cf-img', box).classList.add('loading');
        upload(file).then((r) => { state[k] = Object.assign(state[k], { src: r.url, w: r.width, h: r.height }); qs('.cf-img', box).style.backgroundImage = `url('${siteHref(r.url)}')`; S.dirty = true; })
          .catch((err) => toast(err.message, true)).finally(() => { qs('.cf-img', box).classList.remove('loading'); e.target.value = ''; });
      }
    });
    content.addEventListener('click', (e) => {
      const box = e.target.closest('.cf'); if (!box) return; const k = box.dataset.k, fl = byK[k];
      if (e.target.closest('[data-pick]')) qs('[data-file]', box).click();
      if (e.target.closest('[data-reset]')) {
        state[k] = fl.kind === 'text' ? { text: fl.text, level: fl.tag } : { src: '', alt: fl.alt, w: 0, h: 0 };
        const t = qs('[data-text]', box); if (t) t.value = fl.text;
        const l = qs('[data-level]', box); if (l) l.value = fl.tag;
        const a = qs('[data-alt]', box); if (a) a.value = fl.alt;
        const im = qs('.cf-img', box); if (im) im.style.backgroundImage = `url('${siteHref(fl.src)}')`;
        S.dirty = true; drawH1();
      }
    });
    qs('#q').addEventListener('input', (e) => {
      const q = e.target.value.trim();
      qsa('.cf').forEach((b) => { const fl = byK[b.dataset.k]; b.hidden = !!q && !((fl.text || '') + (fl.alt || '')).includes(q); });
      qsa('details.group').forEach((d) => { if (q) d.open = true; d.hidden = !!q && !qsa('.cf', d).some((b) => !b.hidden); });
    });
    qsa('[data-save]').forEach((b) => b.addEventListener('click', async () => {
      qsa('[data-save]').forEach((x) => (x.disabled = true));
      try {
        const r = await api('content.save', { path, values: state });
        S.data.pages = r.pages; S.dirty = false; toast('التعديلات اتحفظت وظاهرة على الموقع');
        viewContent(path);
      } catch (err) { toast(err.message, true); qsa('[data-save]').forEach((x) => (x.disabled = false)); }
    }));
  }

  /* ---------- patients' reviews ---------- */
  const stars = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  function viewReviews(tabs) {
    frame('pages', 'الصفحات', `${tabs}
      <p class="muted" style="margin-top:0">التقييمات المنشورة بتظهر في الصفحة الرئيسية. اكتب كلام المريض زي ما قاله وبموافقته.</p>
      <div class="list" id="list" style="margin-bottom:14px"></div>
      <div class="card" id="formCard"></div>`);
    const form = (r) => {
      r = r || { id: '', name: '', text: '', rating: 5, source: '', date: '', published: true };
      qs('#formCard').innerHTML = `<h3>${r.id ? 'تعديل تقييم' : 'إضافة تقييم'}</h3><form id="rf">
        <label class="f"><span>اسم المريض</span><input class="in" name="person" value="${esc(r.name)}" placeholder="مثال: أم يوسف" required></label>
        <label class="f"><span>رأيه</span><textarea class="in" name="text" rows="3" required>${esc(r.text)}</textarea></label>
        <div class="row"><label class="f grow"><span>التقييم</span><select class="in" name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${n === +r.rating ? 'selected' : ''}>${stars(n)}</option>`).join('')}</select></label>
        <label class="f grow"><span>المصدر</span><input class="in" name="source" value="${esc(r.source)}" placeholder="مثال: جوجل، واتساب"></label>
        <label class="f grow"><span>التاريخ</span><input class="in" type="date" name="date" value="${esc(r.date)}"></label></div>
        <label class="check" style="margin-top:0"><input type="checkbox" name="published" ${r.published ? 'checked' : ''}><span>منشور على الموقع</span></label>
        <div class="row" style="margin-top:12px"><button class="btn primary" type="submit">${r.id ? 'حفظ' : 'إضافة'}</button>${r.id ? '<button class="btn ghost" type="button" id="cancel">إلغاء</button>' : ''}</div></form>`;
      qs('#rf').addEventListener('submit', async (e) => {
        e.preventDefault(); const f = e.target;
        try {
          S.data.reviews = (await api('review.save', { id: r.id, name: f.person.value, text: f.text.value, rating: +f.rating.value, source: f.source.value, date: f.date.value, published: f.published.checked })).reviews;
          toast('التقييم اتحفظ'); draw(); form();
        } catch (err) { toast(err.message, true); }
      });
      const c = qs('#cancel'); if (c) c.addEventListener('click', () => form());
    };
    const draw = () => {
      qs('#list').innerHTML = S.data.reviews.map((r, i) => `<div class="item" data-id="${esc(r.id)}"><div class="grow"><div class="t"><span class="stars">${stars(+r.rating)}</span> ${esc(r.name)}</div><div class="m">${esc(r.text)}</div></div>
        <span class="chip ${r.published ? 'pub' : 'draft'}">${r.published ? 'منشور' : 'مخفي'}</span>
        <button class="btn ghost small" data-up ${i ? '' : 'disabled'}>لفوق</button><button class="btn" data-edit>عدّل</button><button class="btn danger" data-rm>امسح</button></div>`).join('') || '<div class="empty">لسه مفيش تقييمات. أول ما تضيف تقييم منشور، هيظهر قسم آراء المرضى في الصفحة الرئيسية.</div>';
    };
    qs('#list').addEventListener('click', async (e) => {
      const it = e.target.closest('.item'); if (!it) return; const id = it.dataset.id;
      const r = S.data.reviews.find((x) => x.id === id);
      try {
        if (e.target.closest('[data-edit]')) { form(r); qs('#formCard').scrollIntoView({ behavior: 'smooth' }); }
        if (e.target.closest('[data-up]')) { S.data.reviews = (await api('review.move', { id, dir: -1 })).reviews; draw(); }
        if (e.target.closest('[data-rm]') && confirm('تمسح التقييم ده؟')) { S.data.reviews = (await api('review.delete', { id })).reviews; draw(); toast('التقييم اتمسح'); }
      } catch (err) { toast(err.message, true); }
    });
    draw(); form();
  }

  /* ---------- article categories ---------- */
  function viewCategories(tabs) {
    frame('posts', 'المقالات', `${tabs}
      <p class="muted" style="margin-top:0">كل قسم ليه صفحة لوحده على الموقع فيها مقالاته، والأقسام بتظهر فوق صفحة المقالات.</p>
      <div class="list" id="list" style="margin-bottom:14px"></div><div class="card" id="formCard"></div>`);
    const count = (name) => S.data.posts.filter((p) => p.category === name).length;
    const form = (c) => {
      c = c || { name: '', slug: '', description: '' };
      const orig = c.name;
      qs('#formCard').innerHTML = `<h3>${orig ? 'تعديل قسم' : 'قسم جديد'}</h3><form id="cf">
        <label class="f"><span>اسم القسم</span><input class="in" name="catName" value="${esc(c.name)}" required></label>
        <label class="f"><span>رابط القسم</span><input class="in ltr" name="slug" value="${esc(c.slug)}" placeholder="بيتعمل لوحده من الاسم"><span class="hint" id="cslug"></span></label>
        <label class="f"><span>وصف القسم في جوجل</span><textarea class="in" name="description" rows="2">${esc(c.description)}</textarea></label>
        <div class="row"><button class="btn primary" type="submit">${orig ? 'حفظ' : 'إضافة'}</button>${orig ? '<button class="btn ghost" type="button" id="cancel">إلغاء</button>' : ''}</div></form>`;
      const f = qs('#cf');
      const hint = () => { qs('#cslug').textContent = siteUrl().replace(/^https?:\/\//, '') + '/blog/category/' + (f.slug.value || slugify(f.catName.value) || '…') + '/'; };
      f.catName.addEventListener('input', hint); f.slug.addEventListener('input', () => { f.slug.value = f.slug.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'); hint(); }); hint();
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const r = await api('category.save', { original: orig, name: f.catName.value, slug: f.slug.value, description: f.description.value });
          S.data.categories = r.categories; S.data.posts = r.posts; S.data.redirects = r.redirects; toast('القسم اتحفظ'); draw(); form();
        } catch (err) { toast(err.message, true); }
      });
      const x = qs('#cancel'); if (x) x.addEventListener('click', () => form());
    };
    const draw = () => {
      qs('#list').innerHTML = S.data.categories.map((c) => `<div class="item" data-n="${esc(c.name)}"><div class="grow"><div class="t">${esc(c.name)}</div><div class="m ltr-m">/blog/category/${esc(c.slug)}/</div></div>
        <span class="chip">${num(count(c.name))} مقال</span><button class="btn" data-edit>عدّل</button>${count(c.name) ? '' : '<button class="btn danger" data-rm>امسح</button>'}</div>`).join('') || '<div class="empty">مفيش أقسام</div>';
    };
    qs('#list').addEventListener('click', async (e) => {
      const it = e.target.closest('.item'); if (!it) return; const c = S.data.categories.find((x) => x.name === it.dataset.n);
      if (e.target.closest('[data-edit]')) { form(c); qs('#formCard').scrollIntoView({ behavior: 'smooth' }); }
      if (e.target.closest('[data-rm]') && confirm('تمسح القسم ده؟')) {
        try { S.data.categories = (await api('category.delete', { name: c.name })).categories; draw(); toast('القسم اتمسح'); } catch (err) { toast(err.message, true); }
      }
    });
    draw(); form();
  }

  /* ---------- moved links ---------- */
  function viewRedirects(tabs) {
    frame('seo', 'السيو', `${tabs}
      <p class="muted" style="margin-top:0">لو صفحة اتنقلت أو اتمسحت، حوّل رابطها القديم لرابط جديد عشان الزوار وجوجل يوصلوا للمكان الصح. تغيير رابط مقال أو صفحة من اللوحة بيعمل التحويل ده لوحده.</p>
      <div class="card" style="margin-bottom:14px"><form id="rf"><div class="row" style="align-items:flex-end">
        <label class="f grow" style="margin:0"><span>الرابط القديم</span><input class="in ltr" name="from" placeholder="/old-page/" required></label>
        <label class="f grow" style="margin:0"><span>يروح على</span><input class="in ltr" name="to" placeholder="/new-page/" required list="paths"></label>
        <button class="btn primary" type="submit">إضافة تحويل</button></div>
        <datalist id="paths">${(S.data.links || []).map((l) => `<option value="${esc(l.value)}">${esc(l.title)}</option>`).join('')}</datalist></form></div>
      <div class="list" id="list"></div>`);
    const draw = () => {
      qs('#list').innerHTML = (S.data.redirects || []).map((r) => `<div class="item"><div class="grow redir"><span class="ltr-m">${esc(decodeURI(r.from))}</span><span class="muted">←</span><span class="ltr-m">${esc(decodeURI(r.to))}</span></div>
        <button class="btn danger" data-rm="${esc(r.from)}">امسح</button></div>`).join('') || '<div class="empty">مفيش تحويلات لسه</div>';
    };
    qs('#rf').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target;
      try { S.data.redirects = (await api('redirect.save', { from: f.from.value, to: f.to.value })).redirects; f.reset(); draw(); toast('التحويل اتضاف وشغال'); } catch (err) { toast(err.message, true); }
    });
    qs('#list').addEventListener('click', async (e) => {
      const from = e.target.dataset.rm; if (from === undefined || !confirm('تمسح التحويل ده؟')) return;
      try { S.data.redirects = (await api('redirect.delete', { from })).redirects; draw(); toast('التحويل اتمسح'); } catch (err) { toast(err.message, true); }
    });
    draw();
  }

  /* ---------- page titles and descriptions ---------- */
  function viewSeo(arg) {
    let tab = arg === 'need' ? 'need' : 'pages';
    const top = `<div class="tabs"><a class="${arg === 'redirects' ? '' : 'on'}" href="#/seo">العناوين والوصف</a><a class="${arg === 'redirects' ? 'on' : ''}" href="#/seo/redirects">تحويل الروابط</a></div>`;
    if (arg === 'redirects') return viewRedirects(top);
    frame('seo', 'السيو', `${top}
      <p class="muted" style="margin-top:0">العنوان والوصف اللي بيظهروا لكل صفحة في نتايج جوجل، وصورة المشاركة، وإخفاء الصفحة من جوجل. التعديل بيظهر على الموقع على طول.</p>
      <div class="tabs sub" id="tabs"><button data-t="pages">صفحات الموقع</button><button data-t="posts">المقالات</button><button data-t="need">محتاجة تحسين</button></div>
      <div class="list" id="list"></div>`);
    const draw = () => {
      qsa('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
      let html = '';
      if (tab === 'posts' || tab === 'need') {
        const posts = S.data.posts.filter((p) => tab === 'posts' || needsWork(p.seoTitle || p.title + ' | ' + (S.site.shortName || ''), p.description));
        html += posts.map((p) => {
          const t = p.seoTitle || p.title + (S.site.shortName ? ' | ' + S.site.shortName : '');
          return `<div class="seo-item"><div class="seo-head"><b>${esc(p.title)}</b>${needsWork(t, p.description) ? '<span class="chip need">محتاج تحسين</span>' : ''}</div>
            ${googlePreview(t, p.description, '/blog/' + p.slug + '/')}<div style="margin-top:10px"><a class="btn" href="#/posts/edit/${esc(p.slug)}">عدّل من المقال</a></div></div>`;
        }).join('');
      }
      if (tab === 'pages' || tab === 'need') {
        const pages = S.data.pages.filter((p) => tab === 'pages' || needsWork(p.title, p.description));
        html = pages.map((p) => `<div class="seo-item" data-path="${esc(p.path)}"><div class="seo-head"><b>${esc(p.label)}</b>${p.noindex ? '<span class="chip">مخفية من جوجل</span>' : ''}${p.edited ? '<span class="chip">متعدّل</span>' : ''}${needsWork(p.title, p.description) ? '<span class="chip need">محتاج تحسين</span>' : ''}</div>
          <div class="pv">${googlePreview(p.title, p.description, p.path)}</div><div style="margin-top:10px"><button class="btn" data-edit>عدّل</button></div></div>`).join('') + html;
      }
      qs('#list').innerHTML = html || '<div class="empty">كله تمام، مفيش صفحات محتاجة تحسين</div>';
    };
    qs('#tabs').addEventListener('click', (e) => { if (e.target.dataset.t) { tab = e.target.dataset.t; draw(); } });
    qs('#list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-edit]'); if (!b) return;
      if (qs('.seo-edit')) draw();
      const item = qsa('.seo-item').find((x) => x.dataset.path === b.closest('.seo-item').dataset.path) || b.closest('.seo-item');
      const btn = qs('[data-edit]', item); const p = S.data.pages.find((x) => x.path === item.dataset.path);
      btn.parentElement.outerHTML = `<div class="seo-edit">
        <div class="label-row"><span>العنوان</span><span class="ct"></span></div><input class="in in-t" value="${esc(p.title)}">
        <div class="label-row" style="margin-top:12px"><span>الوصف</span><span class="cd"></span></div><textarea class="in in-d" rows="3">${esc(p.description)}</textarea>
        <div class="seo-more"><div><b class="small">صورة المشاركة</b>${imageField('share', p.image, p.imageAlt, 'بتظهر لما حد يشير الصفحة على فيسبوك أو واتساب. لو سبتها فاضية هتفضل الصورة الأصلية.')}</div>
        ${p.path === '/' ? '' : `<label class="check"><input type="checkbox" class="in-n" ${p.noindex ? 'checked' : ''}><span>اخفي الصفحة دي من جوجل<small>هتفضل مفتوحة للزوار، بس جوجل مش هيعرضها ومش هتبقى في خريطة الموقع.</small></span></label>`}</div>
        <div class="row" style="margin-top:12px"><button class="btn primary" data-save>حفظ</button><button class="btn ghost" data-cancel>إلغاء</button><span class="spacer"></span>${p.edited ? '<button class="btn ghost small" data-reset>رجّع العنوان والوصف الأصليين</button>' : ''}</div></div>`;
      const t = qs('.in-t', item), d = qs('.in-d', item), n = qs('.in-n', item);
      let share = p.image || '';
      bindImage('share', () => share, (u) => { share = u; }, () => { S.dirty = true; });
      const upd = () => { qs('.ct', item).innerHTML = counter(t.value.trim().length, 't'); qs('.cd', item).innerHTML = counter(d.value.trim().length, 'd'); qs('.pv', item).innerHTML = googlePreview(t.value.trim(), d.value.trim(), p.path); S.dirty = true; };
      upd(); S.dirty = false; t.addEventListener('input', upd); d.addEventListener('input', upd); t.focus();
      const saveIt = async (title, description) => {
        try {
          S.data.pages = (await api('page.save', { path: p.path, title, description, noindex: n ? n.checked : false, image: share, imageAlt: qs('#shareAlt').value.trim() })).pages;
          S.dirty = false; toast('اتحفظ، وظاهر على الموقع دلوقتي'); draw();
        } catch (err) { toast(err.message, true); }
      };
      if (n) n.addEventListener('change', () => { S.dirty = true; });
      qs('[data-save]', item).addEventListener('click', () => saveIt(t.value.trim(), d.value.trim()));
      qs('[data-cancel]', item).addEventListener('click', () => { S.dirty = false; draw(); });
      const r = qs('[data-reset]', item); if (r) r.addEventListener('click', () => saveIt('', ''));
    });
    draw();
  }

  /* ---------- tracking codes, password, team ---------- */
  function viewSettings() {
    const s = S.data.settings, owner = S.user.role === 'owner';
    frame('settings', 'الإعدادات', `
      <div class="card"><h3>أكواد التتبع</h3><form id="codes">
        <label class="f"><span>كود جوجل سيرش كونسول</span><input class="in ltr" name="googleVerification" value="${esc(s.googleVerification)}" placeholder="google-site-verification"><span class="hint">من سيرش كونسول اختار طريقة "HTML tag" وانسخ الكود كله أو الجزء اللي جوه content بس.</span></label>
        <label class="f"><span>رقم جوجل أناليتكس</span><input class="in ltr" name="gaId" value="${esc(s.gaId)}" placeholder="G-XXXXXXXXXX"></label>
        <label class="f"><span>رقم بكسل ميتا (فيسبوك)</span><input class="in ltr" name="metaPixelId" value="${esc(s.metaPixelId)}" placeholder="1234567890" inputmode="numeric"></label>
        <button class="btn primary" type="submit">حفظ الأكواد</button></form></div>
      <div class="card"><h3>تغيير الباسورد</h3><form id="pw">
        <label class="f"><span>الباسورد الحالي</span><input class="in ltr" type="password" name="current" autocomplete="current-password" required></label>
        <label class="f"><span>الباسورد الجديد</span><input class="in ltr" type="password" name="password" minlength="8" autocomplete="new-password" required></label>
        <button class="btn" type="submit">غيّر الباسورد</button></form></div>
      ${owner ? `<div class="card"><h3>المستخدمين</h3><p class="muted small" style="margin-top:-6px">أي حد تضيفه هنا (زي مسؤول السيو) يقدر يكتب مقالات ويعدّل السيو والأكواد، لكن مايقدرش يضيف أو يمسح مستخدمين.</p>
        <div class="list" id="users" style="margin-bottom:14px"></div>
        <details class="more"><summary>إضافة مستخدم</summary><form id="addUser" style="margin-top:12px">
          <label class="f"><span>الاسم</span><input class="in" name="name" required></label>
          <label class="f"><span>الإيميل</span><input class="in ltr" type="email" name="email" required></label>
          <label class="f"><span>باسورد مؤقت</span><input class="in ltr" name="password" minlength="8" required autocomplete="off"><span class="hint">ابعتهوله وخليه يغيره من الإعدادات بعد ما يدخل.</span></label>
          <button class="btn primary" type="submit">إضافة</button></form></details></div>` : ''}
      <div class="card show-m"><button class="btn block" id="logout2">خروج</button></div>`);
    qs('#codes').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target;
      try { S.data.settings = (await api('settings.save', { googleVerification: f.googleVerification.value, gaId: f.gaId.value, metaPixelId: f.metaPixelId.value })).settings; toast('الأكواد اتحفظت وشغالة على الموقع'); viewSettings(); } catch (err) { toast(err.message, true); }
    });
    qs('#pw').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target;
      try { await api('password.change', { current: f.current.value, password: f.password.value }); f.reset(); toast('الباسورد اتغير'); } catch (err) { toast(err.message, true); }
    });
    qs('#logout2').addEventListener('click', () => qs('#logout').click());
    if (!owner) return;
    const drawUsers = () => {
      qs('#users').innerHTML = S.data.users.map((u) => `<div class="item"><div class="grow"><div class="t">${esc(u.name)}</div><div class="m" style="direction:ltr;text-align:right">${esc(u.email)}</div></div>
        ${u.role === 'owner' ? '<span class="chip pub">صاحب الموقع</span>' : `<button class="btn danger" data-rm="${esc(u.id)}">مسح</button>`}</div>`).join('');
    };
    drawUsers();
    qs('#users').addEventListener('click', async (e) => {
      const id = e.target.dataset.rm; if (!id || !confirm('تمسح المستخدم ده؟ مش هيقدر يدخل اللوحة تاني.')) return;
      try { S.data.users = (await api('user.remove', { id })).users; drawUsers(); toast('المستخدم اتمسح'); } catch (err) { toast(err.message, true); }
    });
    qs('#addUser').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target;
      try { S.data.users = (await api('user.add', { name: f.name.value, email: f.email.value, password: f.password.value })).users; f.reset(); drawUsers(); toast('المستخدم اتضاف'); } catch (err) { toast(err.message, true); }
    });
  }

  /* ---------- start ---------- */
  function render() {
    if (S.editor) { try { S.editor.remove(); } catch (e) {} S.editor = null; }
    if (!S.user) { S.state && S.state.setup ? viewSetup() : viewLogin(); return; }
    window.scrollTo(0, 0);
    const r = route();
    if (r.name === 'posts') {
      if (r.arg === 'new') return viewEditor('post', '');
      if (r.arg.startsWith('edit/')) return viewEditor('post', r.arg.slice(5));
      return viewPosts(r.arg);
    }
    if (r.name === 'pages') {
      if (r.arg.startsWith('new/')) return viewEditor('page', '');
      if (r.arg.startsWith('custom/')) return viewEditor('page', r.arg.slice(7));
      if (r.arg.startsWith('edit/')) return viewContent(decodeURIComponent(r.arg.slice(5)));
      return viewPages(r.arg);
    }
    if (r.name === 'seo') return viewSeo(r.arg);
    if (r.name === 'settings') return viewSettings();
    return viewHome();
  }

  // The doctor's logo (or photo) from the site theme; the first letter of the name when there is none.
  function markHtml(cls) {
    const logo = document.body.dataset.logo || '';
    if (logo) return `<div class="${cls}" style="background-image:url('${esc(logo)}')" role="img" aria-label="${esc(S.site.shortName || S.site.name || '')}"></div>`;
    return `<div class="${cls} is-letter">${esc((S.site.shortName || S.site.name || 'م').replace(/^(أ\.د\.|د\.)\s*/, '').charAt(0))}</div>`;
  }

  function applyBrand() {
    if (S.site.primary) document.documentElement.style.setProperty('--brand', S.site.primary);
    if (S.site.accent) document.documentElement.style.setProperty('--accent', S.site.accent);
  }

  async function start() {
    try {
      S.state = await api('state');
      S.site = S.state.site || {};
      applyBrand();
      if (S.state.csrf) S.csrf = S.state.csrf;
      S.user = null;
      if (S.state.user || S.csrf) {
        const d = await api('boot');
        S.data = d; S.user = d.user; S.site = d.site; applyBrand();
      }
    } catch (e) {
      S.user = null;
    }
    render();
  }
  start();
})();
