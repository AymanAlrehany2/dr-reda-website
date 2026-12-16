<?php
// Every page of the site passes through here, so changes made in the dashboard
// show on the site right away: articles, page titles and descriptions, tracking codes.
declare(strict_types=1);
require __DIR__ . '/lib.php';

function send_html(string $html, int $status = 200): void {
  http_response_code($status);
  header('Content-Type: text/html; charset=utf-8');
  header('Cache-Control: no-cache');
  header('X-Content-Type-Options: nosniff');
  echo $html;
  exit;
}

function not_found(): void {
  $f = site_root() . '/404.html';
  $html = is_file($f) ? apply_head_codes((string) file_get_contents($f)) : '<h1>404</h1>';
  send_html($html, 404);
}

function sitemap(): void {
  $f = site_root() . '/sitemap-0.xml';
  $xml = is_file($f) ? (string) file_get_contents($f) : '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>';
  $base = site_url();
  $xml = preg_replace('#<url><loc>[^<]*/blog/[^<]+/</loc>.*?</url>#s', '', $xml);
  // Pages hidden from Google in the dashboard leave the map too.
  foreach (page_overrides() as $path => $o) {
    if (!empty($o['noindex'])) $xml = preg_replace('#<url><loc>' . preg_quote(h($base . $path), '#') . '</loc>.*?</url>#s', '', $xml);
  }
  $add = '';
  $used = [];
  foreach (posts_published() as $p) {
    $used[$p['category'] ?? ''] = true;
    if (!empty($p['noindex'])) continue;
    $add .= '<url><loc>' . h($base . '/blog/' . $p['slug'] . '/') . '</loc><lastmod>' . h(($p['reviewed'] ?? '') ?: $p['date']) . '</lastmod></url>';
  }
  foreach (categories_all() as $c) {
    if (!empty($used[$c['name']])) $add .= '<url><loc>' . h($base . '/blog/category/' . $c['slug'] . '/') . '</loc></url>';
  }
  foreach (custom_pages_all() as $p) {
    if (($p['status'] ?? '') !== 'published' || !empty($p['noindex'])) continue;
    $add .= '<url><loc>' . h($base . '/' . $p['slug'] . '/') . '</loc><lastmod>' . h(substr((string) ($p['updated'] ?? ''), 0, 10)) . '</lastmod></url>';
  }
  $xml = str_replace('<lastmod></lastmod>', '', str_replace('</urlset>', $add . '</urlset>', $xml));
  header('Content-Type: application/xml; charset=utf-8');
  header('Cache-Control: no-cache');
  echo $xml;
  exit;
}

function redirect_to(string $to, int $code = 301): void {
  header('Location: ' . $to, true, $code);
  header('Cache-Control: no-cache');
  exit;
}

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
if ($path === '' || str_contains($path, "\0") || str_contains($path, '..')) not_found();
if (preg_match('#^/cms(/|$)#', $path)) not_found();
if ($path === '/sitemap-0.xml') sitemap();

// Old links that now point somewhere else
$trim = rtrim($path, '/');
foreach (redirects_all() as $r) {
  if (rtrim($r['from'], '/') === $trim && $trim !== '') redirect_to($r['to']);
}

$root = site_root();

// One category of articles
if (preg_match('#^/blog/category/([a-z0-9-]+)(/)?$#', $path, $m)) {
  if (($m[2] ?? '') === '') redirect_to('/blog/category/' . $m[1] . '/');
  $cat = category_by_slug($m[1]);
  $has = $cat && array_filter(posts_published(), fn($p) => ($p['category'] ?? '') === $cat['name']);
  if (!$has) not_found();
  send_html(render_category($cat));
}

// Articles written in the dashboard
if (preg_match('#^/blog/([a-z0-9-]+)(/|/index\.html)?$#', $path, $m)) {
  if (($m[2] ?? '') === '') {
    header('Location: /blog/' . $m[1] . '/' . (empty($_SERVER['QUERY_STRING']) ? '' : '?' . $_SERVER['QUERY_STRING']), true, 301);
    exit;
  }
  $post = post_find($m[1]);
  if (!$post) not_found();
  send_html(render_post($post));
}

// Ordinary pages built with the site
if (str_ends_with($path, '/')) {
  $file = $root . $path . 'index.html';
  $page = $path;
} elseif (str_ends_with($path, '.html')) {
  $file = $root . $path;
  $page = preg_replace('#(index)?\.html$#', '', $path);
  if (!str_ends_with($page, '/')) $page .= '/';
} elseif (is_dir($root . $path) && is_file($root . $path . '/index.html')) {
  header('Location: ' . $path . '/' . (empty($_SERVER['QUERY_STRING']) ? '' : '?' . $_SERVER['QUERY_STRING']), true, 301);
  exit;
} else {
  $file = '';
  $page = '';
}

// Pages made in the dashboard, at /their-link/
if (($file === '' || !is_file($file)) && preg_match('#^/([a-z0-9-]+)(/)?$#', $path, $m)) {
  $cp = custom_page_find($m[1]);
  if ($cp) {
    if (($m[2] ?? '') === '') redirect_to('/' . $m[1] . '/');
    send_html(render_custom_page($cp));
  }
}
if ($file === '') not_found();

$real = realpath($file);
if ($real === false || !str_starts_with($real, realpath($root) . DIRECTORY_SEPARATOR) || basename($real) === '404.html') not_found();
send_html(apply_seo(apply_lists((string) file_get_contents($real)), $page));
