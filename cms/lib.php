<?php
// MEDVO site dashboard: shared code for the live pages and the dashboard API.
// Content is kept as JSON files in a private folder on the hosting account,
// so the site needs no database and no build step to change an article.
declare(strict_types=1);

if (!defined('CMS_LOADED')) {
define('CMS_LOADED', true);

function site_root(): string { return dirname(__DIR__); }

function data_dir(): string {
  static $dir = null;
  if ($dir !== null) return $dir;
  $candidates = array_filter([
    getenv('MEDVO_CMS_DATA') ?: null,
    dirname(site_root()) . '/medvo-cms-data', // outside the public folder when the host allows it
    __DIR__ . '/data',                         // fallback, blocked from the web by cms/.htaccess
  ]);
  foreach ($candidates as $c) {
    if ((is_dir($c) && is_writable($c)) || (!is_dir($c) && @mkdir($c, 0750, true))) {
      // If the host puts this folder inside a public folder (a subdomain kept
      // inside the main site's folder, for example), keep it closed to the web.
      if (!is_file("$c/.htaccess")) @file_put_contents("$c/.htaccess", "Require all denied\nOptions -Indexes\n");
      return $dir = $c;
    }
  }
  throw new RuntimeException('No writable folder for the site content.');
}

function store_read(string $name, $default) {
  $f = data_dir() . "/$name.json";
  if (!is_file($f)) return $default;
  $d = json_decode((string) file_get_contents($f), true);
  return is_array($d) ? $d : $default;
}

function store_write(string $name, $data): void {
  $f = data_dir() . "/$name.json";
  $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
  file_put_contents($tmp, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), LOCK_EX);
  rename($tmp, $f);
}

function with_lock(callable $fn) {
  static $depth = 0;
  if ($depth > 0) return $fn(); // already holding the lock in this request
  $h = fopen(data_dir() . '/.lock', 'c');
  flock($h, LOCK_EX);
  $depth++;
  try { return $fn(); } finally { $depth--; flock($h, LOCK_UN); fclose($h); }
}

// What the site was built with: articles, page titles, form lists.
function seed(): array {
  static $s = null;
  if ($s === null) {
    $s = json_decode((string) @file_get_contents(__DIR__ . '/seed.json'), true) ?: [];
    $s += ['site' => [], 'pages' => [], 'categories' => [], 'specialties' => [], 'posts' => []];
  }
  return $s;
}

function posts_all(): array {
  $p = store_read('posts', null);
  if ($p === null) {
    $p = with_lock(function () {
      $cur = store_read('posts', null);
      if ($cur !== null) return $cur;
      $now = gmdate('c');
      $list = array_map(fn($x) => $x + ['updated' => $now], seed()['posts']);
      store_write('posts', $list);
      return $list;
    });
  }
  return $p;
}

function posts_published(): array {
  $today = date('Y-m-d');
  $list = array_values(array_filter(posts_all(), fn($p) => ($p['status'] ?? '') === 'published' && ($p['date'] ?? '') <= $today));
  usort($list, fn($a, $b) => strcmp($b['date'], $a['date'])); // stable: same-day articles keep their saved order
  return $list;
}

function post_find(string $slug, bool $publishedOnly = true): ?array {
  foreach ($publishedOnly ? posts_published() : posts_all() as $p) if ($p['slug'] === $slug) return $p;
  return null;
}

function page_overrides(): array { return store_read('pages', []); }
function content_overrides(): array { return store_read('content', []); }
function reviews_all(): array { return store_read('reviews', []); }
function redirects_all(): array { return store_read('redirects', []); }
function custom_pages_all(): array { return store_read('custom-pages', []); }
function custom_page_find(string $slug, bool $publishedOnly = true): ?array {
  foreach (custom_pages_all() as $p) if ($p['slug'] === $slug && (!$publishedOnly || ($p['status'] ?? '') === 'published')) return $p;
  return null;
}
function categories_all(): array {
  $c = store_read('categories', null);
  if ($c !== null) return $c;
  return array_map(fn($x) => is_array($x) ? $x + ['description' => ''] : ['name' => (string) $x, 'slug' => slug_from((string) $x), 'description' => ''], seed()['categories']);
}
function category_by_slug(string $slug): ?array {
  foreach (categories_all() as $c) if ($c['slug'] === $slug) return $c;
  return null;
}

// Latin link from Arabic text, the same letters the dashboard uses.
function slug_from(string $s): string {
  static $tr = ['ا'=>'a','أ'=>'a','إ'=>'e','آ'=>'a','ب'=>'b','ت'=>'t','ث'=>'th','ج'=>'g','ح'=>'h','خ'=>'kh','د'=>'d','ذ'=>'z','ر'=>'r','ز'=>'z','س'=>'s','ش'=>'sh','ص'=>'s','ض'=>'d','ط'=>'t','ظ'=>'z','ع'=>'a','غ'=>'gh','ف'=>'f','ق'=>'k','ك'=>'k','ل'=>'l','م'=>'m','ن'=>'n','ه'=>'h','ة'=>'a','و'=>'w','ي'=>'y','ى'=>'a','ئ'=>'e','ؤ'=>'o','ء'=>''];
  $s = preg_replace('/[\x{064B}-\x{065F}]/u', '', mb_strtolower($s));
  $s = strtr($s, $tr);
  $s = trim(preg_replace('/[^a-z0-9]+/', '-', $s), '-');
  return substr(preg_replace('/-{2,}/', '-', $s), 0, 70);
}

// Addresses a new page may not take: the site's own folders and pages.
function slug_taken_by_site(string $slug): bool {
  if (in_array($slug, ['admin', 'dashboard', 'cms', 'uploads', 'images', 'blog', 'assets', '_astro', 'sitemap', 'robots'], true)) return true;
  return file_exists(site_root() . '/' . $slug) || file_exists(site_root() . '/' . $slug . '.html');
}
function settings_all(): array {
  return store_read('settings', null) ?? ((seed()['settings'] ?? []) + ['googleVerification' => '', 'gaId' => '', 'metaPixelId' => '']);
}

function specialty_name(string $slug): string {
  foreach (seed()['specialties'] as $s) if ($s['slug'] === $slug) return $s['name'];
  return '';
}

function site_url(): string {
  $u = seed()['site']['url'] ?? '';
  if ($u) return rtrim($u, '/');
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
  return ($https ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? 'localhost');
}

function h($s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }

function ar_date(string $ymd): string {
  $m = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  $p = explode('-', $ymd);
  if (count($p) !== 3) return '';
  $s = (int) $p[2] . ' ' . $m[(int) $p[1] - 1] . ' ' . (int) $p[0];
  return strtr($s, ['0'=>'٠','1'=>'١','2'=>'٢','3'=>'٣','4'=>'٤','5'=>'٥','6'=>'٦','7'=>'٧','8'=>'٨','9'=>'٩']);
}

// Fill {{cms:key}} marks: JSON-escaped inside structured data, HTML-escaped elsewhere.
function fill_tokens(string $html, array $vals): string {
  $html = preg_replace_callback('#(<script type="application/ld\+json"[^>]*>)(.*?)(</script>)#s', function ($m) use ($vals) {
    $body = preg_replace_callback('/\{\{cms:(\w+)\}\}/', function ($t) use ($vals) {
      return substr(json_encode((string) ($vals[$t[1]] ?? ''), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP), 1, -1);
    }, $m[2]);
    return $m[1] . $body . $m[3];
  }, $html);
  return preg_replace_callback('/\{\{cms:(\w+)\}\}/', fn($t) => h($vals[$t[1]] ?? ''), $html);
}

function card_vals(array $p): array {
  return ['slug' => $p['slug'], 'title' => $p['title'], 'description' => $p['description'], 'category' => $p['category'], 'dateText' => ar_date($p['date'])];
}

function review_vals(array $r): array {
  $meta = trim(implode(' · ', array_filter([(string) ($r['source'] ?? ''), ($r['date'] ?? '') ? ar_date((string) $r['date']) : ''])));
  return ['name' => $r['name'], 'text' => $r['text'], 'rating' => (string) max(1, min(5, (int) ($r['rating'] ?? 5))), 'meta' => $meta];
}

// Lists filled on the live site: articles (home, blog, specialties, new pages) and patients' reviews.
// $ctx['category'] narrows the blog list to one category.
function apply_lists(string $html, array $ctx = []): string {
  $tpls = [];
  $html = preg_replace_callback('#<template data-cms-tpl="([^"]+)"[^>]*>(.*?)</template>#s', function ($m) use (&$tpls) {
    $tpls[$m[1]] = $m[2];
    return '';
  }, $html);
  if (!$tpls) return $html;
  $counts = [];
  $html = preg_replace_callback('#<div data-cms-list="([^"]+)"([^>]*)>(.*?)</div>#s', function ($m) use ($tpls, &$counts, $ctx) {
    $name = $m[1];
    if (!isset($tpls[$name])) return $m[0];
    if (preg_match('/data-source="reviews"/', $m[2])) {
      $list = array_values(array_filter(reviews_all(), fn($r) => !empty($r['published'])));
      if (preg_match('/data-limit="(\d+)"/', $m[2], $l)) $list = array_slice($list, 0, (int) $l[1]);
      $counts[$name] = count($list);
      $cards = implode('', array_map(fn($r) => fill_tokens($tpls[$name], review_vals($r)), $list));
    } else {
      $list = posts_published();
      if (preg_match('/data-specialty="([^"]*)"/', $m[2], $s) && $s[1] !== '') {
        $narrow = array_values(array_filter($list, fn($p) => ($p['specialty'] ?? '') === $s[1]));
        // A new page with a specialty shows that specialty's articles; the specialty pages themselves show only theirs.
        $list = ($narrow || str_contains($m[2], 'data-limit')) ? ($narrow ?: $list) : $narrow;
      }
      if ($name === 'blog' && isset($ctx['category'])) $list = array_values(array_filter($list, fn($p) => ($p['category'] ?? '') === $ctx['category']));
      if (preg_match('/data-limit="(\d+)"/', $m[2], $l)) $list = array_slice($list, 0, (int) $l[1]);
      $counts[$name] = count($list);
      $cards = implode('', array_map(fn($p) => fill_tokens($tpls[$name], card_vals($p)), $list));
    }
    return '<div data-cms-list="' . $name . '"' . $m[2] . '>' . $cards . '</div>';
  }, $html);
  $html = preg_replace_callback('#<section([^>]*?) data-cms-section="([^"]+)"([^>]*)>#', function ($m) use ($counts) {
    $attrs = preg_replace('/\shidden(?=[\s>]|$)/', '', $m[3]);
    $hide = ($counts[$m[2]] ?? 0) === 0 ? ' hidden' : '';
    return '<section' . $m[1] . ' data-cms-section="' . $m[2] . '"' . $hide . $attrs . '>';
  }, $html);
  return apply_category_links($html, $ctx['categorySlug'] ?? '');
}

// The row of category links on the blog page.
function apply_category_links(string $html, string $current): string {
  return preg_replace_callback('#<nav([^>]*data-cms-cats[^>]*)>(.*?)</nav>#s', function ($m) use ($current) {
    preg_match('#<a href="[^"]*"((?: data-astro-cid-\w+)*)#', $m[2], $c);
    preg_match('#data-astro-cid-\w+#', $m[2], $cid);
    $cidAttr = $cid ? ' ' . $cid[0] : '';
    $used = [];
    foreach (posts_published() as $p) $used[$p['category'] ?? ''] = true;
    $links = '<a href="/blog/"' . ($current === '' ? ' aria-current="page"' : '') . $cidAttr . '>الكل</a>';
    foreach (categories_all() as $cat) {
      if (empty($used[$cat['name']])) continue;
      $links .= '<a href="/blog/category/' . h($cat['slug']) . '/"' . ($current === $cat['slug'] ? ' aria-current="page"' : '') . $cidAttr . '>' . h($cat['name']) . '</a>';
    }
    return '<nav' . $m[1] . '>' . $links . '</nav>';
  }, $html);
}

function set_meta(string $html, string $attr, string $key, string $value): string {
  return preg_replace('#<meta ' . $attr . '="' . preg_quote($key, '#') . '" content="[^"]*"#', '<meta ' . $attr . '="' . $key . '" content="' . h($value) . '"', $html, 1);
}

function abs_url(string $u): string { return preg_match('#^https?://#', $u) ? $u : site_url() . $u; }

// Title, description, share picture and "hide from Google" for any page.
function apply_meta(string $html, array $m): string {
  if (trim($m['title'] ?? '') !== '') {
    $t = trim($m['title']);
    $html = preg_replace('#<title>.*?</title>#s', '<title>' . h($t) . '</title>', $html, 1);
    $html = set_meta($html, 'property', 'og:title', $t);
    $html = set_meta($html, 'name', 'twitter:title', $t);
  }
  if (trim($m['description'] ?? '') !== '') {
    $d = trim($m['description']);
    $html = set_meta($html, 'name', 'description', $d);
    $html = set_meta($html, 'property', 'og:description', $d);
    $html = set_meta($html, 'name', 'twitter:description', $d);
  }
  if (!empty($m['image'])) {
    $img = abs_url($m['image']);
    $html = set_meta($html, 'property', 'og:image', $img);
    $html = set_meta($html, 'name', 'twitter:image', $img);
    $html = preg_replace('#<meta property="og:image:(width|height)" content="[^"]*">#', '', $html);
  }
  if (trim($m['imageAlt'] ?? '') !== '') $html = set_meta($html, 'property', 'og:image:alt', trim($m['imageAlt']));
  if (!empty($m['noindex'])) {
    $html = preg_replace('#<meta name="robots" content="[^"]*">#', '', $html);
    $html = preg_replace('#<title>#', '<meta name="robots" content="noindex, follow"><title>', $html, 1);
  }
  return $html;
}

function apply_seo(string $html, string $path): string {
  $o = page_overrides()[$path] ?? [];
  return apply_head_codes(apply_meta(apply_content($html, $path), $o));
}

function apply_head_codes(string $html): string {
  // Codes baked in when the site was built are replaced by what the dashboard holds.
  $html = preg_replace([
    '#<meta name="google-site-verification" content="[^"]*">#',
    '#<script async src="https://www\.googletagmanager\.com/gtag/js[^"]*"></script>#',
    "#<script>[^<]*gtag\\('config'[^<]*</script>#",
    '#<script>[^<]*fbevents\.js[^<]*</script>#',
  ], '', $html);
  $s = settings_all();
  $add = '';
  if (preg_match('/^[A-Za-z0-9_\-]{10,100}$/', $s['googleVerification'])) $add .= '<meta name="google-site-verification" content="' . h($s['googleVerification']) . '">';
  if (preg_match('/^G-[A-Z0-9]{4,20}$/', $s['gaId'])) {
    $id = $s['gaId'];
    $add .= '<script async src="https://www.googletagmanager.com/gtag/js?id=' . $id . '"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","' . $id . '");</script>';
  }
  if (preg_match('/^\d{6,20}$/', $s['metaPixelId'])) {
    $id = $s['metaPixelId'];
    $add .= '<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");fbq("init","' . $id . '");fbq("track","PageView");</script>';
  }
  return $add ? preg_replace('#</head>#', $add . '</head>', $html, 1) : $html;
}

/* ---------- questions and answers at the end of an article or page ---------- */
function faq_clean($faq): array {
  $out = [];
  foreach (is_array($faq) ? $faq : [] as $f) {
    $q = clean_text($f['q'] ?? '', 200);
    $a = clean_text($f['a'] ?? '', 1200);
    if ($q !== '' && $a !== '') $out[] = ['q' => $q, 'a' => $a];
    if (count($out) >= 20) break;
  }
  return $out;
}
function faq_block(array $faq): string {
  if (!$faq) return '';
  $items = implode('', array_map(fn($f) => '<details><summary>' . h($f['q']) . '</summary><p>' . h($f['a']) . '</p></details>', $faq));
  return '<h2>أسئلة شائعة</h2><div class="faq">' . $items . '</div>';
}
function json_script(array $data, string $attrs = ''): string {
  return '<script type="application/ld+json"' . $attrs . '>' . json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) . '</script>';
}
function apply_faq(string $html, array $faq): string {
  $html = str_replace('<!--cms:faq-->', faq_block($faq), $html);
  if (!$faq) return $html;
  $schema = json_script(['@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => array_map(fn($f) => ['@type' => 'Question', 'name' => $f['q'], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f['a']]], $faq)]);
  return preg_replace('#</head>#', $schema . '</head>', $html, 1);
}

// The trail above a page's heading, and the same trail for Google.
function set_trail(string $html, array $items): string {
  $base = site_url();
  $vis = '<a href="/">الرئيسية</a>';
  $list = [['@type' => 'ListItem', 'position' => 1, 'name' => 'الرئيسية', 'item' => $base . '/']];
  foreach ($items as $i => [$label, $href]) {
    $vis .= '<span aria-hidden="true">‹</span>' . ($href ? '<a href="' . h($href) . '">' . h($label) . '</a>' : '<span aria-current="page">' . h($label) . '</span>');
    $list[] = ['@type' => 'ListItem', 'position' => $i + 2, 'name' => $label] + ($href ? ['item' => $base . $href] : []);
  }
  $html = preg_replace_callback('#(<nav class="crumbs"[^>]*>).*?(</nav>)#s', fn($m) => $m[1] . $vis . $m[2], $html, 1);
  $data = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => $list];
  return preg_replace_callback('#<script type="application/ld\+json" data-crumbs>.*?</script>#s', fn() => json_script($data, ' data-crumbs'), $html, 1);
}

function render_post(array $p): string {
  $tpl = (string) @file_get_contents(__DIR__ . '/post/index.html');
  $short = seed()['site']['shortName'] ?? '';
  $spec = $p['specialty'] ?? '';
  $specName = $spec ? specialty_name($spec) : '';
  $reviewed = ($p['reviewed'] ?? '') ?: $p['date'];
  $seoTitle = trim($p['seoTitle'] ?? '') ?: ($p['title'] . ($short ? ' | ' . $short : ''));
  $html = str_replace(['/cms/post/', '/blog/__post__/'], '/blog/' . $p['slug'] . '/', $tpl);
  if (!$specName) $html = preg_replace('#<a [^>]*data-cms-spec[^>]*>.*?</a>#s', '', $html);
  if (!empty($p['image'])) {
    $img = abs_url($p['image']);
    $html = preg_replace('#("image":")[^"]*(")#', '$1' . str_replace('$', '\$', substr(json_encode($img, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG), 1, -1)) . '$2', $html, 1);
  }
  $html = fill_tokens($html, [
    'title' => $p['title'], 'seoTitle' => $seoTitle, 'description' => $p['description'], 'category' => $p['category'],
    'published' => $p['date'] . 'T00:00:00.000Z', 'reviewed' => $reviewed . 'T00:00:00.000Z', 'dateText' => ar_date($reviewed),
    'specSlug' => $spec, 'specName' => $specName,
  ]);
  $cover = '';
  if (!empty($p['image'])) {
    $alt = trim($p['imageAlt'] ?? '') ?: $p['title'];
    $cover = '<figure class="cover"><img src="' . h($p['image']) . '" alt="' . h($alt) . '" loading="eager" fetchpriority="high" decoding="async"></figure>';
  }
  $html = str_replace('<!--cms:cover-->', $cover, $html);
  $html = str_replace('<!--cms:body-->', $p['html'], $html);
  $html = apply_faq($html, $p['faq'] ?? []);
  $html = apply_meta($html, ['image' => $p['image'] ?? '', 'imageAlt' => ($p['imageAlt'] ?? '') ?: (!empty($p['image']) ? $p['title'] : ''), 'noindex' => !empty($p['noindex'])]);
  return apply_head_codes(apply_lists($html));
}

// A page made in the dashboard, at /its-link/.
function render_custom_page(array $p): string {
  $tpl = (string) @file_get_contents(__DIR__ . '/page/index.html');
  $short = seed()['site']['shortName'] ?? '';
  $spec = $p['specialty'] ?? '';
  $specName = $spec ? specialty_name($spec) : '';
  $html = str_replace('/cms/page/', '/' . $p['slug'] . '/', $tpl);
  if (!$specName) $html = preg_replace('#<a [^>]*data-cms-spec[^>]*>.*?</a>#s', '', $html);
  if (trim($p['eyebrow'] ?? '') === '') $html = preg_replace('#<span class="eyebrow">\{\{cms:eyebrow\}\}</span>#', '', $html, 1);
  if (trim($p['lead'] ?? '') === '') $html = preg_replace('#<p class="lead">\{\{cms:lead\}\}</p>#', '', $html, 1);
  $reviewed = substr((string) ($p['updated'] ?? ''), 0, 10) ?: date('Y-m-d');
  $html = fill_tokens($html, [
    'title' => $p['title'], 'seoTitle' => trim($p['seoTitle'] ?? '') ?: ($p['title'] . ($short ? ' | ' . $short : '')),
    'description' => $p['description'], 'lead' => $p['lead'] ?? '', 'eyebrow' => $p['eyebrow'] ?? '',
    'specSlug' => $spec, 'specName' => $specName, 'reviewed' => $reviewed,
  ]);
  $html = str_replace('<!--cms:body-->', $p['html'], $html);
  $html = apply_faq($html, $p['faq'] ?? []);
  $html = apply_meta($html, ['image' => $p['image'] ?? '', 'imageAlt' => $p['imageAlt'] ?? '', 'noindex' => !empty($p['noindex'])]);
  return apply_head_codes(apply_lists($html));
}

// The blog page narrowed to one category, at /blog/category/its-link/.
function render_category(array $cat): string {
  $html = (string) @file_get_contents(site_root() . '/blog/index.html');
  $short = seed()['site']['shortName'] ?? '';
  $url = site_url() . '/blog/category/' . $cat['slug'] . '/';
  $html = preg_replace('#<link rel="canonical" href="[^"]*"#', '<link rel="canonical" href="' . h($url) . '"', $html, 1);
  $html = set_meta($html, 'property', 'og:url', $url);
  $html = preg_replace('#(<h1 class="h-display">).*?(</h1>)#s', '${1}' . str_replace(['\\', '$'], ['\\\\', '\$'], h('مقالات ' . $cat['name'])) . '$2', $html, 1);
  $html = set_trail($html, [['المقالات', '/blog/'], [$cat['name'], '']]);
  $desc = trim($cat['description'] ?? '') ?: ('مقالات عن ' . $cat['name'] . ' يراجعها ' . (seed()['site']['name'] ?? '') . '.');
  $html = apply_lists($html, ['category' => $cat['name'], 'categorySlug' => $cat['slug']]);
  return apply_head_codes(apply_meta($html, ['title' => 'مقالات ' . $cat['name'] . ($short ? ' | ' . $short : ''), 'description' => $desc]));
}

/* ---------- texts and pictures of the site's pages ----------
   Every heading, paragraph, list item, button and picture inside a page's main
   area can be changed from the dashboard. The page's layout never changes. */
define('EDIT_TAGS', 'h1|h2|h3|h4|h5|h6|p|li|span|strong|small|cite|figcaption|summary|dt|dd|td|th|a|button|blockquote|b|em|label');

function content_split(string $html): ?array {
  $a = strpos($html, '<main');
  $b = strrpos($html, '</main>');
  if ($a === false || $b === false || $b < $a) return null;
  return [substr($html, 0, $a), substr($html, $a, $b - $a), substr($html, $b)];
}
// Parts of a page that are not plain page text: lists filled from the dashboard, forms, scripts.
function content_protect(string $main, array &$saved): string {
  return preg_replace_callback('#<template\b.*?</template>|<script\b.*?</script>|<style\b.*?</style>|<div data-cms-list="[^"]*"[^>]*>.*?</div>|<nav[^>]*data-cms-cats[^>]*>.*?</nav>|<form\b.*?</form>|<!--.*?-->#s', function ($m) use (&$saved) {
    $saved[] = $m[0];
    return "\x01" . (count($saved) - 1) . "\x02";
  }, $main);
}
function content_restore(string $main, array $saved): string {
  return preg_replace_callback("#\x01(\d+)\x02#", fn($m) => $saved[(int) $m[1]], $main);
}
function text_of(string $inner): string {
  $t = preg_replace('#<svg\b.*?</svg>#s', '', $inner);
  $t = preg_replace('#<br\s*/?>#', "\n", $t);
  $t = html_entity_decode(strip_tags($t), ENT_QUOTES | ENT_HTML5, 'UTF-8');
  return trim(preg_replace("/[ \t\r]+/u", ' ', preg_replace("/ *\n */u", "\n", $t)));
}
function content_key(string $kind, string $s): string { return substr(md5($kind . '|' . $s), 0, 10); }

define('TEXT_RE', '#<(' . EDIT_TAGS . ')((?:\s[^>]*)?)>((?:[^<\x01\x02]|<br\s*/?>|<(?:strong|b|em|i)>[^<]*</(?:strong|b|em|i)>|<svg\b(?:(?!</svg>).)*</svg>)*?)</\1>#s');

// $fn gets each piece (text or picture) and returns the HTML to put in its place.
function content_walk(string $html, callable $fn): string {
  $parts = content_split($html);
  if (!$parts) return $html;
  $saved = [];
  $main = content_protect($parts[1], $saved);
  // One pass, so pictures and texts come in the order they appear on the page.
  $main = preg_replace_callback('#<img\b[^>]*>|' . substr(TEXT_RE, 1), function ($m) use ($fn) {
    if (str_starts_with($m[0], '<img')) {
      if (!preg_match('#\ssrc="([^"]*)"#', $m[0], $src)) return $m[0];
      preg_match('#\salt="([^"]*)"#', $m[0], $alt);
      preg_match('#\swidth="(\d+)"#', $m[0], $w);
      preg_match('#\sheight="(\d+)"#', $m[0], $hh);
      return $fn(['kind' => 'img', 'k' => content_key('img', $src[1]), 'src' => html_entity_decode($src[1]), 'alt' => html_entity_decode($alt[1] ?? '', ENT_QUOTES | ENT_HTML5, 'UTF-8'),
        'w' => (int) ($w[1] ?? 0), 'h' => (int) ($hh[1] ?? 0), 'raw' => $m[0]]);
    }
    if (str_contains($m[2], 'aria-hidden="true"')) return $m[0];
    $text = text_of($m[3]);
    if (!preg_match('/\p{L}/u', $text)) return $m[0];
    return $fn(['kind' => 'text', 'k' => content_key($m[1], $text), 'tag' => $m[1], 'attrs' => $m[2], 'inner' => $m[3], 'text' => $text, 'raw' => $m[0]]);
  }, $main);
  return $parts[0] . content_restore($main, $saved) . $parts[2];
}

// The editable pieces of a page, in the order they appear, each with the section it sits in.
function page_fields(string $html): array {
  $fields = [];
  $section = '';
  content_walk($html, function ($f) use (&$fields, &$section) {
    if ($f['kind'] === 'text' && in_array($f['tag'], ['h1', 'h2'], true)) $section = mb_substr($f['text'], 0, 80);
    if (isset($fields[$f['k']])) { $fields[$f['k']]['count']++; return $f['raw']; }
    $item = ['k' => $f['k'], 'kind' => $f['kind'], 'section' => $section, 'count' => 1];
    if ($f['kind'] === 'text') $item += ['tag' => $f['tag'], 'text' => $f['text']];
    else $item += ['src' => $f['src'], 'alt' => $f['alt'], 'w' => $f['w'], 'h' => $f['h']];
    $fields[$f['k']] = $item;
    return $f['raw'];
  });
  return array_values($fields);
}

function apply_content(string $html, string $path): string {
  $ov = content_overrides()[$path] ?? [];
  if (!$ov) return $html;
  return content_walk($html, function ($f) use ($ov) {
    $o = $ov[$f['k']] ?? null;
    if (!$o) return $f['raw'];
    if ($f['kind'] === 'img') {
      $tag = $f['raw'];
      if (!empty($o['src']) && $o['src'] !== $f['src']) {
        $tag = preg_replace('#\s(srcset|sizes)="[^"]*"#', '', $tag);
        $tag = preg_replace('#\ssrc="[^"]*"#', ' src="' . h($o['src']) . '"', $tag, 1);
        if (!empty($o['w']) && !empty($o['h'])) {
          $tag = preg_replace('#\swidth="\d+"#', ' width="' . (int) $o['w'] . '"', $tag, 1);
          $tag = preg_replace('#\sheight="\d+"#', ' height="' . (int) $o['h'] . '"', $tag, 1);
        }
      }
      if (isset($o['alt'])) {
        $alt = ' alt="' . h($o['alt']) . '"';
        $tag = preg_match('#\salt="[^"]*"#', $tag) ? preg_replace('#\salt="[^"]*"#', $alt, $tag, 1) : preg_replace('#^<img#', '<img' . $alt, $tag);
      }
      return $tag;
    }
    $tag = $f['tag'];
    if (!empty($o['tag']) && preg_match('/^h[1-4]$/', $tag) && preg_match('/^h[1-4]$/', $o['tag'])) $tag = $o['tag'];
    $inner = $f['inner'];
    if (isset($o['text']) && $o['text'] !== $f['text']) {
      preg_match_all('#<svg\b.*?</svg>#s', $inner, $svgs);
      $icons = implode('', $svgs[0]);
      $before = $icons !== '' && trim(substr($inner, 0, (int) strpos($inner, '<svg'))) === '';
      $text = nl2br(h($o['text']), false);
      $text = str_replace("\n", '', $text);
      $inner = $icons === '' ? $text : ($before ? $icons . ' ' . $text : $text . ' ' . $icons);
    }
    return '<' . $tag . $f['attrs'] . '>' . $inner . '</' . $tag . '>';
  });
}

// Keep only safe, simple formatting from the article editor.
function clean_html(string $html): string {
  $allowed = [
    'p' => [], 'br' => [], 'h2' => ['id'], 'h3' => ['id'], 'h4' => ['id'], 'strong' => [], 'b' => [], 'em' => [], 'i' => [], 'u' => [], 's' => [],
    'ul' => [], 'ol' => [], 'li' => [], 'blockquote' => [], 'a' => ['href', 'title'], 'img' => ['src', 'alt', 'width', 'height'],
    'figure' => [], 'figcaption' => [], 'table' => [], 'thead' => [], 'tbody' => [], 'tr' => [], 'th' => ['colspan', 'rowspan'], 'td' => ['colspan', 'rowspan'],
    'hr' => [], 'code' => [], 'pre' => [],
  ];
  $drop = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'select', 'textarea', 'link', 'meta', 'svg', 'math', 'video', 'audio', 'template', 'noscript'];
  $doc = new DOMDocument();
  libxml_use_internal_errors(true);
  $doc->loadHTML('<?xml encoding="UTF-8"><div id="cms-root">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
  libxml_clear_errors();
  $root = $doc->getElementById('cms-root');
  if (!$root) return '';
  $walk = function (DOMNode $node) use (&$walk, $allowed, $drop) {
    foreach (iterator_to_array($node->childNodes) as $child) {
      if ($child instanceof DOMComment || $child instanceof DOMProcessingInstruction) { $node->removeChild($child); continue; }
      if (!$child instanceof DOMElement) continue;
      $tag = strtolower($child->tagName);
      if (in_array($tag, $drop, true)) { $node->removeChild($child); continue; }
      $walk($child);
      if (!isset($allowed[$tag])) {
        while ($child->firstChild) $node->insertBefore($child->firstChild, $child);
        $node->removeChild($child);
        continue;
      }
      foreach (iterator_to_array($child->attributes) as $a) {
        $name = strtolower($a->name);
        if (!in_array($name, $allowed[$tag], true)) { $child->removeAttribute($a->name); continue; }
        $v = trim($a->value);
        if ($name === 'href' && !preg_match('#^(https?://|/|\#|mailto:|tel:)#i', $v)) $child->removeAttribute($a->name);
        if ($name === 'src' && !preg_match('#^(https?://|/)#i', $v)) $child->removeAttribute($a->name);
        if (in_array($name, ['width', 'height', 'colspan', 'rowspan'], true) && !ctype_digit($v)) $child->removeAttribute($a->name);
      }
      if ($tag === 'img' && !$child->hasAttribute('src')) { $node->removeChild($child); continue; }
      if ($tag === 'img') $child->setAttribute('loading', 'lazy');
      if ($tag === 'a' && preg_match('#^https?://#i', $child->getAttribute('href')) && stripos($child->getAttribute('href'), site_url()) !== 0) {
        $child->setAttribute('rel', 'noopener');
        $child->setAttribute('target', '_blank');
      }
    }
  };
  $walk($root);
  $out = '';
  foreach ($root->childNodes as $c) $out .= $doc->saveHTML($c);
  return trim(str_replace("\u{00A0}", ' ', $out));
}

function clean_text($s, int $max = 500): string {
  $s = trim(preg_replace('/\s+/u', ' ', strip_tags((string) $s)));
  return mb_substr($s, 0, $max);
}

}
