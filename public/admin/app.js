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
    plus: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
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
  function authCard(inner) {
    $app.innerHTML = `<div class="auth"><div class="auth-card"><div class="auth-logo">${esc((S.site.shortName || S.site.name || 'م').replace(/^(أ\.د\.|د\.)\s*/, '').charAt(0))}</div>${inner}</div></div>`;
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
  const NAV = [['home', 'الرئيسية', '#/'], ['posts', 'المقالات', '#/posts'], ['seo', 'السيو', '#/seo'], ['settings', 'الإعدادات', '#/settings']];
  function frame(active, title, body, opts = {}) {
    const nav = NAV.map(([k, l, href]) => `<a href="${href}" class="${k === active ? 'on' : ''}">${icons[k]}<span>${l}</span></a>`).join('');
    $app.innerHTML = `<div class="shell ${opts.mobileBar ? 'has-mobile-bar' : ''}">
      <aside class="side"><div class="brand"><div class="mark">${esc((S.site.shortName || 'م').replace(/^(أ\.د\.|د\.)\s*/, '').charAt(0))}</div><div><b>${esc(S.site.shortName || S.site.name)}</b><small>لوحة تحكم الموقع</small></div></div>
        <nav class="nav">${nav}</nav>
        <div class="foot">${esc(S.user.name)}<br><button id="logout">خروج</button></div></aside>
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
    const need = d.pages.filter((p) => needsWork(p.title, p.description)).length + d.posts.filter((p) => needsWork(p.seoTitle || p.title, p.description)).length;
    const latest = [...d.posts].sort((a, b) => (b.updated || b.date).localeCompare(a.updated || a.date)).slice(0, 5);
    frame('home', `أهلاً يا ${esc(S.user.name.split(' ')[0])}`, `
      <div class="grid stats">
        <a class="card stat" href="#/posts" style="text-decoration:none;color:inherit"><b>${num(pub)}</b><span>مقال منشور</span></a>
        <a class="card stat" href="#/posts/drafts" style="text-decoration:none;color:inherit"><b>${num(drafts)}</b><span>مسودة</span></a>
        <a class="card stat ${need ? 'warn' : ''}" href="#/seo/need" style="text-decoration:none;color:inherit"><b>${num(need)}</b><span>صفحة محتاجة تحسين سيو</span></a>
      </div>
      <div class="grid quick" style="margin-top:14px">
        <a class="card" href="#/posts/new"><span class="ic">${icons.plus}</span><span>اكتب مقال جديد<small>بالصور والعناوين زي الوورد</small></span></a>
        <a class="card" href="#/seo"><span class="ic">${icons.seo}</span><span>عناوين الصفحات في جوجل<small>العنوان والوصف لكل صفحة</small></span></a>
        <a class="card" href="#/settings"><span class="ic">${icons.code}</span><span>أكواد التتبع<small>أناليتكس، بكسل، سيرش كونسول</small></span></a>
      </div>
      <h3 style="margin:22px 0 10px;font-size:16px">آخر المقالات</h3>
      <div class="list">${latest.map(postRow).join('') || '<div class="empty">لسه مفيش مقالات</div>'}</div>`);
  }

  function postRow(p) {
    const img = p.image ? `style="background-image:url('${esc(siteHref(p.image))}')"` : '';
    return `<a class="item" href="#/posts/edit/${esc(p.slug)}"><div class="thumb" ${img}>${p.image ? '' : icons.posts}</div>
      <div class="grow"><div class="t">${esc(p.title)}</div><div class="m">${esc(p.category || '')}${p.category ? ' · ' : ''}${arDate(p.date)}</div></div>
      <span class="chip ${p.status === 'published' ? 'pub' : 'draft'}">${p.status === 'published' ? 'منشور' : 'مسودة'}</span></a>`;
  }

  /* ---------- article list ---------- */
  function viewPosts(filter) {
    let tab = filter === 'drafts' ? 'draft' : 'all', q = '';
    frame('posts', 'المقالات', `
      <div class="row" style="margin-bottom:12px"><input class="in search" id="q" placeholder="دوّر على مقال…" style="flex:1;margin:0"><a class="btn primary" href="#/posts/new">${icons.plus}<span>مقال جديد</span></a></div>
      <div class="tabs" id="tabs"><button data-t="all">الكل</button><button data-t="published">منشور</button><button data-t="draft">مسودات</button></div>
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

  /* ---------- article editor ---------- */
  const TR = { 'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ئ': 'e', 'ؤ': 'o', 'ء': '' };
  function slugify(s) {
    return String(s).toLowerCase().replace(/[ً-ٟ]/g, '').split('').map((c) => (TR[c] !== undefined ? TR[c] : c)).join('')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-').slice(0, 70);
  }

  async function viewEditor(slug) {
    const isNew = !slug;
    let p;
    if (isNew) p = { slug: '', title: '', seoTitle: '', description: '', category: S.data.categories[0] || '', specialty: '', image: '', status: 'draft', date: today(), html: '' };
    else {
      frame('posts', 'تعديل مقال', '<div class="empty">جاري فتح المقال…</div>');
      try { p = (await api('post.get', { slug })).post; } catch (e) { frame('posts', 'تعديل مقال', `<div class="err">${esc(e.message)}</div><a class="btn" href="#/posts">رجوع للمقالات</a>`); return; }
    }
    const original = p.slug;
    let slugTouched = !isNew;
    const catOpts = [...new Set([...S.data.categories, p.category].filter(Boolean))].map((c) => `<option ${c === p.category ? 'selected' : ''}>${esc(c)}</option>`).join('');
    const specOpts = '<option value="">من غير</option>' + S.data.specialties.map((s) => `<option value="${esc(s.slug)}" ${s.slug === p.specialty ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    const saveBtns = (cls) => `<button class="btn primary ${cls}" data-save="published">${p.status === 'published' ? 'حفظ التعديلات' : 'نشر المقال'}</button><button class="btn ${cls}" data-save="draft">${p.status === 'published' ? 'رجّعه مسودة' : 'حفظ مسودة'}</button>`;
    frame('posts', isNew ? 'مقال جديد' : 'تعديل مقال', `
      <div class="editor">
        <div class="ed-main">
          <div class="card"><input class="title-in" id="title" placeholder="عنوان المقال" value="${esc(p.title)}">
            <textarea id="body">${esc(p.html)}</textarea></div>
          <div class="card">
            <h3>جوجل والسيو</h3>
            <div class="label-row"><span>العنوان في جوجل</span><span id="ct"></span></div>
            <input class="in" id="seoTitle" value="${esc(p.seoTitle)}" placeholder="لو سبته فاضي هيبقى عنوان المقال + اسم الدكتور">
            <div class="label-row" style="margin-top:14px"><span>الوصف في جوجل</span><span id="cd"></span></div>
            <textarea class="in" id="desc" rows="3" placeholder="جملتين بيشرحوا المقال ويشجعوا الناس تفتحه">${esc(p.description)}</textarea>
            <span class="hint">الوصف ده كمان بيظهر تحت عنوان المقال في صفحة المقالات.</span>
            <div style="margin-top:14px" id="gp"></div>
          </div>
        </div>
        <div class="sticky-actions">
          <div class="card hide-m"><div class="actions">${saveBtns('block')}</div><div id="viewLink"></div></div>
          <div class="card">
            <div class="row" style="margin-bottom:14px"><b class="small">حالة المقال</b><span class="spacer"></span><span class="chip ${p.status === 'published' ? 'pub' : 'draft'}">${p.status === 'published' ? 'منشور على الموقع' : 'مسودة، مش ظاهر للناس'}</span></div>
            <label class="f"><span>القسم</span><select class="in" id="cat">${catOpts}</select></label>
            <label class="f"><span>التخصص المرتبط</span><select class="in" id="spec">${specOpts}</select><span class="hint">المقال هيظهر في صفحة التخصص ده كمان.</span></label>
            <label class="f" style="margin:0"><span>تاريخ النشر</span><input class="in" type="date" id="date" value="${esc(p.date)}"></label>
          </div>
          <div class="card"><h3>صورة المقال</h3><div class="img-box" id="imgBox"></div><input type="file" id="imgFile" accept="image/*" hidden><span class="hint">بتظهر لما حد يشير المقال على فيسبوك أو واتساب.</span></div>
          <div class="card"><details class="more" ${isNew ? 'open' : ''}><summary>رابط المقال</summary>
            <div style="margin-top:10px"><input class="in ltr" id="slug" value="${esc(p.slug)}" placeholder="knee-pain"><span class="hint" id="slugHint"></span><span class="hint">الأفضل كلمتين أو تلاتة بالإنجليزي زي knee-pain، وماتغيّرهوش بعد النشر.</span></div></details></div>
          ${isNew ? '' : '<div class="card"><button class="btn danger block" id="del">امسح المقال</button></div>'}
        </div>
      </div>`, { mobileBar: `<div class="mobile-bar show-m">${saveBtns('')}</div>` });

    let image = p.image;
    const f = { title: qs('#title'), seoTitle: qs('#seoTitle'), desc: qs('#desc'), slug: qs('#slug'), cat: qs('#cat'), spec: qs('#spec'), date: qs('#date') };
    const dirty = () => { S.dirty = true; };
    const drawSeo = () => {
      const t = f.seoTitle.value.trim() || (f.title.value.trim() ? f.title.value.trim() + (S.site.shortName ? ' | ' + S.site.shortName : '') : '');
      qs('#ct').innerHTML = counter(t.length, 't');
      qs('#cd').innerHTML = counter(f.desc.value.trim().length, 'd');
      qs('#gp').innerHTML = googlePreview(t, f.desc.value.trim(), '/blog/' + (f.slug.value || 'رابط-المقال') + '/');
      qs('#slugHint').textContent = 'العنوان على الموقع: ' + siteUrl().replace(/^https?:\/\//, '') + '/blog/' + (f.slug.value || '…') + '/';
    };
    const drawImg = () => {
      const box = qs('#imgBox');
      box.classList.toggle('has', !!image);
      box.style.backgroundImage = image ? `url('${siteHref(image)}')` : '';
      box.innerHTML = image ? '<button type="button" class="x">شيل الصورة</button>' : `<div>${icons.img}<div>اضغط عشان ترفع صورة</div></div>`;
    };
    const drawView = () => {
      const v = qs('#viewLink');
      v.innerHTML = original && p.status === 'published' ? `<a class="small" style="display:block;margin-top:10px;text-align:center" href="${esc(siteHref('/blog/' + original + '/'))}" target="_blank" rel="noopener">افتح المقال على الموقع</a>` : '';
    };
    drawSeo(); drawImg(); drawView();

    f.title.addEventListener('input', () => { if (!slugTouched) f.slug.value = slugify(f.title.value); drawSeo(); dirty(); });
    f.slug.addEventListener('input', () => { slugTouched = true; f.slug.value = f.slug.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'); drawSeo(); dirty(); });
    [f.seoTitle, f.desc].forEach((el) => el.addEventListener('input', () => { drawSeo(); dirty(); }));
    [f.cat, f.spec, f.date].forEach((el) => el.addEventListener('change', dirty));
    qs('#imgBox').addEventListener('click', (e) => {
      if (e.target.classList.contains('x')) { image = ''; drawImg(); dirty(); return; }
      qs('#imgFile').click();
    });
    qs('#imgFile').addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      qs('#imgBox').innerHTML = '<div>جاري رفع الصورة…</div>';
      try { image = (await upload(file)).url; dirty(); } catch (err) { toast(err.message, true); }
      e.target.value = ''; drawImg();
    });

    // The rich text editor (works like Word: headings, lists, links, pictures, tables)
    if (S.editor) { try { S.editor.remove(); } catch (e) {} S.editor = null; }
    const mobile = window.matchMedia('(max-width:900px)').matches;
    const eds = await window.tinymce.init({
      selector: '#body', license_key: 'gpl', language: 'ar', directionality: 'rtl', base_url: window.CMS_TINYMCE_BASE || 'vendor/tinymce', suffix: '.min',
      menubar: false, branding: false, promotion: false, statusbar: false, min_height: mobile ? 360 : 480, autoresize_bottom_margin: 30,
      plugins: 'lists link image table autolink directionality wordcount autoresize code',
      toolbar: mobile ? 'blocks bold | bullist numlist | link image | undo redo' : 'blocks | bold italic underline | bullist numlist blockquote | link image table | alignright aligncenter | undo redo | code',
      toolbar_mode: 'sliding', toolbar_sticky: true, toolbar_sticky_offset: mobile ? 56 : 64,
      block_formats: 'فقرة=p; عنوان رئيسي=h2; عنوان فرعي=h3; عنوان صغير=h4',
      content_style: 'body{font-family:"IBM Plex Sans Arabic",Tahoma,sans-serif;font-size:17px;line-height:1.9;color:#16202f;max-width:760px;margin:12px auto;padding:0 6px}img{max-width:100%;height:auto;border-radius:8px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ddd;padding:6px 8px}h2{font-size:1.4em}h3{font-size:1.2em}',
      link_default_target: '', link_title: false, link_target_list: false, image_dimensions: false, image_description: true, image_title: false,
      automatic_uploads: true, paste_data_images: false, images_file_types: 'jpg,jpeg,png,webp,gif', object_resizing: 'img',
      images_upload_handler: (blob) => upload(blob.blob()).then((r) => r.url),
      relative_urls: false, convert_urls: false, remove_script_host: true,
      valid_elements: 'p,br,h2[id],h3[id],h4[id],strong/b,em/i,u,s,ul,ol,li,blockquote,a[href|title],img[src|alt|width|height],figure,figcaption,table,thead,tbody,tr,th[colspan|rowspan],td[colspan|rowspan],hr,code,pre',
      setup: (ed) => ed.on('input change undo redo', dirty),
    });
    S.editor = eds[0];

    async function save(target) {
      const html = S.editor ? S.editor.getContent() : qs('#body').value;
      const data = { original, slug: f.slug.value.trim() || slugify(f.title.value), title: f.title.value.trim(), seoTitle: f.seoTitle.value.trim(), description: f.desc.value.trim(),
        category: f.cat.value, specialty: f.spec.value, image, status: target, date: f.date.value, html };
      if (target === 'published' && !data.description) { toast('اكتب وصف المقال في جوجل قبل النشر', true); f.desc.focus(); return; }
      qsa('[data-save]').forEach((b) => (b.disabled = true));
      try {
        const r = await api('post.save', data);
        const i = S.data.posts.findIndex((x) => x.slug === original);
        const summary = Object.assign({}, r.post); delete summary.html;
        if (i >= 0) S.data.posts[i] = summary; else S.data.posts.unshift(summary);
        S.dirty = false;
        toast(target === 'published' ? 'المقال اتنشر على الموقع' : 'اتحفظ كمسودة');
        if (r.post.slug !== original || isNew) go('#/posts/edit/' + r.post.slug); else viewEditor(r.post.slug);
      } catch (e) { toast(e.message, true); qsa('[data-save]').forEach((b) => (b.disabled = false)); }
    }
    qsa('[data-save]').forEach((b) => b.addEventListener('click', () => save(b.dataset.save)));
    const del = qs('#del');
    if (del) del.addEventListener('click', async () => {
      if (!confirm('متأكد إنك عايز تمسح المقال ده؟ مش هيظهر على الموقع تاني.')) return;
      try { await api('post.delete', { slug: original }); S.data.posts = S.data.posts.filter((x) => x.slug !== original); S.dirty = false; toast('المقال اتمسح'); go('#/posts'); } catch (e) { toast(e.message, true); }
    });
  }

  async function upload(file) {
    if (file.size > 8 * 1024 * 1024) throw new Error('الصورة أكبر من ٨ ميجا');
    const fd = new FormData();
    fd.append('file', file, file.name || 'image.png');
    return api('upload', fd);
  }

  /* ---------- page titles and descriptions ---------- */
  function viewSeo(arg) {
    let tab = arg === 'need' ? 'need' : 'pages';
    frame('seo', 'السيو', `
      <p class="muted" style="margin-top:0">العنوان والوصف اللي بيظهروا لكل صفحة في نتايج جوجل. التعديل بيظهر على الموقع على طول.</p>
      <div class="tabs" id="tabs"><button data-t="pages">صفحات الموقع</button><button data-t="posts">المقالات</button><button data-t="need">محتاجة تحسين</button></div>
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
        html = pages.map((p) => `<div class="seo-item" data-path="${esc(p.path)}"><div class="seo-head"><b>${esc(p.label)}</b>${p.edited ? '<span class="chip">متعدّل</span>' : ''}${needsWork(p.title, p.description) ? '<span class="chip need">محتاج تحسين</span>' : ''}</div>
          <div class="pv">${googlePreview(p.title, p.description, p.path)}</div><div style="margin-top:10px"><button class="btn" data-edit>عدّل</button></div></div>`).join('') + html;
      }
      qs('#list').innerHTML = html || '<div class="empty">كله تمام، مفيش صفحات محتاجة تحسين</div>';
    };
    qs('#tabs').addEventListener('click', (e) => { if (e.target.dataset.t) { tab = e.target.dataset.t; draw(); } });
    qs('#list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-edit]'); if (!b) return;
      const item = b.closest('.seo-item'); const p = S.data.pages.find((x) => x.path === item.dataset.path);
      b.parentElement.outerHTML = `<div class="seo-edit">
        <div class="label-row"><span>العنوان</span><span class="ct"></span></div><input class="in in-t" value="${esc(p.title)}">
        <div class="label-row" style="margin-top:12px"><span>الوصف</span><span class="cd"></span></div><textarea class="in in-d" rows="3">${esc(p.description)}</textarea>
        <div class="row" style="margin-top:12px"><button class="btn primary" data-save>حفظ</button><button class="btn ghost" data-cancel>إلغاء</button><span class="spacer"></span>${p.edited ? '<button class="btn ghost small" data-reset>رجّع الأصلي</button>' : ''}</div></div>`;
      const t = qs('.in-t', item), d = qs('.in-d', item);
      const upd = () => { qs('.ct', item).innerHTML = counter(t.value.trim().length, 't'); qs('.cd', item).innerHTML = counter(d.value.trim().length, 'd'); qs('.pv', item).innerHTML = googlePreview(t.value.trim(), d.value.trim(), p.path); S.dirty = true; };
      upd(); S.dirty = false; t.addEventListener('input', upd); d.addEventListener('input', upd); t.focus();
      const saveIt = async (title, description) => {
        try { S.data.pages = (await api('page.save', { path: p.path, title, description })).pages; S.dirty = false; toast('اتحفظ، وظاهر على الموقع دلوقتي'); draw(); } catch (err) { toast(err.message, true); }
      };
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
    if (S.editor && route().name !== 'posts') { try { S.editor.remove(); } catch (e) {} S.editor = null; }
    if (!S.user) { S.state && S.state.setup ? viewSetup() : viewLogin(); return; }
    window.scrollTo(0, 0);
    const r = route();
    if (r.name === 'posts') {
      if (r.arg === 'new') return viewEditor('');
      if (r.arg.startsWith('edit/')) return viewEditor(r.arg.slice(5));
      return viewPosts(r.arg);
    }
    if (r.name === 'seo') return viewSeo(r.arg);
    if (r.name === 'settings') return viewSettings();
    return viewHome();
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
