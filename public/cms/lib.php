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
    if (is_dir($c) && is_writable($c)) return $dir = $c;
    if (!is_dir($c) && @mkdir($c, 0750, true)) return $dir = $c;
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
  $html = preg_replace_callback('#(<script type="application/ld\+json">)(.*?)(</script>)#s', function ($m) use ($vals) {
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

// Lists of articles on the home page, the blog page and each specialty page.
function apply_lists(string $html): string {
  $tpls = [];
  $html = preg_replace_callback('#<template data-cms-tpl="([^"]+)"[^>]*>(.*?)</template>#s', function ($m) use (&$tpls) {
    $tpls[$m[1]] = $m[2];
    return '';
  }, $html);
  if (!$tpls) return $html;
  $counts = [];
  $html = preg_replace_callback('#<div data-cms-list="([^"]+)"([^>]*)>(.*?)</div>#s', function ($m) use ($tpls, &$counts) {
    $name = $m[1];
    if (!isset($tpls[$name])) return $m[0];
    $list = posts_published();
    if (preg_match('/data-specialty="([^"]+)"/', $m[2], $s)) $list = array_values(array_filter($list, fn($p) => ($p['specialty'] ?? '') === $s[1]));
    if (preg_match('/data-limit="(\d+)"/', $m[2], $l)) $list = array_slice($list, 0, (int) $l[1]);
    $counts[$name] = count($list);
    $cards = implode('', array_map(fn($p) => fill_tokens($tpls[$name], card_vals($p)), $list));
    return '<div data-cms-list="' . $name . '"' . $m[2] . '>' . $cards . '</div>';
  }, $html);
  return preg_replace_callback('#<section([^>]*?) data-cms-section="([^"]+)"([^>]*)>#', function ($m) use ($counts) {
    $attrs = preg_replace('/\shidden(?=[\s>]|$)/', '', $m[3]);
    $hide = ($counts[$m[2]] ?? 0) === 0 ? ' hidden' : '';
    return '<section' . $m[1] . ' data-cms-section="' . $m[2] . '"' . $hide . $attrs . '>';
  }, $html);
}

function set_meta(string $html, string $attr, string $key, string $value): string {
  return preg_replace('#<meta ' . $attr . '="' . preg_quote($key, '#') . '" content="[^"]*"#', '<meta ' . $attr . '="' . $key . '" content="' . h($value) . '"', $html, 1);
}

// Page title and description written in the dashboard, plus tracking codes.
function apply_seo(string $html, string $path): string {
  $o = page_overrides()[$path] ?? null;
  if ($o) {
    if (trim($o['title'] ?? '') !== '') {
      $t = trim($o['title']);
      $html = preg_replace('#<title>.*?</title>#s', '<title>' . h($t) . '</title>', $html, 1);
      $html = set_meta($html, 'property', 'og:title', $t);
      $html = set_meta($html, 'name', 'twitter:title', $t);
    }
    if (trim($o['description'] ?? '') !== '') {
      $d = trim($o['description']);
      $html = set_meta($html, 'name', 'description', $d);
      $html = set_meta($html, 'property', 'og:description', $d);
      $html = set_meta($html, 'name', 'twitter:description', $d);
    }
  }
  return apply_head_codes($html);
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
    $img = preg_match('#^https?://#', $p['image']) ? $p['image'] : site_url() . $p['image'];
    $html = set_meta($html, 'property', 'og:image', $img);
    $html = set_meta($html, 'name', 'twitter:image', $img);
    $html = preg_replace('#<meta property="og:image:(width|height)" content="[^"]*">#', '', $html);
    $html = preg_replace('#("image":")[^"]*(")#', '$1' . str_replace('$', '\$', substr(json_encode($img, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG), 1, -1)) . '$2', $html, 1);
  }
  $html = fill_tokens($html, [
    'title' => $p['title'], 'seoTitle' => $seoTitle, 'description' => $p['description'], 'category' => $p['category'],
    'published' => $p['date'] . 'T00:00:00.000Z', 'reviewed' => $reviewed . 'T00:00:00.000Z', 'dateText' => ar_date($reviewed),
    'specSlug' => $spec, 'specName' => $specName,
  ]);
  $html = str_replace('<!--cms:body-->', $p['html'], $html);
  return apply_head_codes(apply_lists($html));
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
