<?php
// The dashboard's server side: sign-in, articles, page titles, tracking codes, pictures, users.
declare(strict_types=1);
require __DIR__ . '/../cms/lib.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out($data, int $status = 200): void {
  http_response_code($status);
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function fail(string $msg, int $status = 400): void { out(['error' => $msg], $status); }

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('medvo_admin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/admin/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
session_start();

$action = (string) ($_GET['a'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$in = [];
if ($method === 'POST' && $action !== 'upload') {
  if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) fail('طلب غير صالح');
  $in = json_decode((string) file_get_contents('php://input'), true);
  if (!is_array($in)) fail('طلب غير صالح');
}

function users(): array { return store_read('users', []); }
function me(): ?array {
  $id = $_SESSION['uid'] ?? null;
  if (!$id) return null;
  foreach (users() as $u) if ($u['id'] === $id) return $u;
  return null;
}
function public_user(array $u): array { return ['id' => $u['id'], 'name' => $u['name'], 'email' => $u['email'], 'role' => $u['role']]; }
function csrf(): string {
  if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(24));
  return $_SESSION['csrf'];
}
function require_user(): array {
  $u = me();
  if (!$u) fail('انتهت الجلسة، ادخل تاني', 401);
  if (!hash_equals(csrf(), (string) ($_SERVER['HTTP_X_CSRF'] ?? ''))) fail('انتهت الجلسة، حدّث الصفحة', 403);
  return $u;
}
function client_key(): string { return hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|medvo'); }
function throttle_check(): void {
  $t = store_read('login-attempts', [])[client_key()] ?? null;
  if ($t && ($t['until'] ?? 0) > time()) fail('محاولات كتير غلط. استنى ' . strtr((string) (int) ceil(($t['until'] - time()) / 60), ['0'=>'٠','1'=>'١','2'=>'٢','3'=>'٣','4'=>'٤','5'=>'٥','6'=>'٦','7'=>'٧','8'=>'٨','9'=>'٩']) . ' دقايق وجرب تاني', 429);
}
function throttle_fail(): void {
  with_lock(function () {
    $all = store_read('login-attempts', []);
    $k = client_key();
    $t = $all[$k] ?? ['count' => 0, 'until' => 0, 'last' => 0];
    if (($t['last'] ?? 0) < time() - 3600) $t['count'] = 0;
    $t['count']++;
    $t['last'] = time();
    if ($t['count'] >= 5) $t = ['count' => 0, 'until' => time() + 600, 'last' => time()];
    $all[$k] = $t;
    foreach ($all as $kk => $v) if (($v['last'] ?? 0) < time() - 86400) unset($all[$kk]);
    store_write('login-attempts', $all);
  });
}
function throttle_clear(): void {
  with_lock(function () { $all = store_read('login-attempts', []); unset($all[client_key()]); store_write('login-attempts', $all); });
}
function valid_email(string $e): bool { return (bool) filter_var($e, FILTER_VALIDATE_EMAIL) && strlen($e) <= 190; }
function setup_key(): string {
  $f = data_dir() . '/setup-key.txt';
  if (!is_file($f)) file_put_contents($f, 'كود التشغيل الأول للوحة التحكم: ' . strtoupper(bin2hex(random_bytes(5))) . "\n", LOCK_EX);
  preg_match('/([A-F0-9]{10})/', (string) file_get_contents($f), $m);
  return $m[1] ?? '';
}
function login_as(array $u): void {
  session_regenerate_id(true);
  $_SESSION['uid'] = $u['id'];
  $_SESSION['csrf'] = bin2hex(random_bytes(24));
}
function post_summary(array $p): array {
  return array_intersect_key($p, array_flip(['slug', 'title', 'seoTitle', 'description', 'category', 'specialty', 'image', 'status', 'date', 'reviewed', 'updated', 'noindex']));
}
function pages_merged(): array {
  $ov = page_overrides();
  $content = content_overrides();
  return array_map(function ($p) use ($ov, $content) {
    $o = $ov[$p['path']] ?? [];
    return ['path' => $p['path'], 'label' => $p['label'], 'defaultTitle' => $p['title'], 'defaultDescription' => $p['description'],
      'title' => ($o['title'] ?? '') ?: $p['title'], 'description' => ($o['description'] ?? '') ?: $p['description'],
      'noindex' => !empty($o['noindex']), 'image' => $o['image'] ?? '', 'imageAlt' => $o['imageAlt'] ?? '',
      'edited' => (bool) array_filter([$o['title'] ?? '', $o['description'] ?? '']), 'contentEdits' => count($content[$p['path']] ?? [])];
  }, seed()['pages']);
}
function valid_image(string $u): string {
  return ($u !== '' && (preg_match('#^/uploads/[\w/.-]+\.(webp|jpe?g|png|gif)$#', $u) || preg_match('#^/images/[\w/.-]+$#', $u))) ? $u : '';
}
function clean_lines($s, int $max): string {
  $s = str_replace("\r", '', strip_tags((string) $s));
  $s = preg_replace("/[ \t]+/u", ' ', $s);
  $s = preg_replace("/ *\n */u", "\n", $s);
  return mb_substr(trim(preg_replace("/\n{3,}/", "\n\n", $s)), 0, $max);
}
function norm_path(string $p): string {
  $p = trim($p);
  if (preg_match('#^https?://[^/]+(/.*)?$#i', $p, $m)) $p = $m[1] ?? '/';
  $p = '/' . ltrim(rawurldecode(explode('#', explode('?', $p)[0])[0]), '/');
  return preg_replace('#/+#', '/', $p);
}
// Keeps the list of moved links tidy: no chains, no loops, nothing that hides a live page.
function redirects_add(array $list, string $from, string $to): array {
  $f = rtrim($from, '/'); $t = rtrim($to, '/');
  if ($f === '' || $f === $t) return $list;
  $out = [];
  foreach ($list as $r) {
    $rf = rtrim($r['from'], '/');
    if ($rf === $f || $rf === $t) continue;
    if (rtrim($r['to'], '/') === $f) $r['to'] = $to;
    if (rtrim($r['to'], '/') === $rf) continue;
    $out[] = $r;
  }
  $out[] = ['from' => $from, 'to' => $to, 'created' => gmdate('c')];
  return $out;
}
function redirects_drop_live(string $path): void {
  $list = redirects_all();
  $kept = array_values(array_filter($list, fn($r) => rtrim($r['from'], '/') !== rtrim($path, '/')));
  if (count($kept) !== count($list)) store_write('redirects', $kept);
}
function cpage_summary(array $p): array {
  return array_intersect_key($p, array_flip(['slug', 'title', 'description', 'specialty', 'status', 'noindex', 'updated', 'kind']));
}
function editor_links(): array {
  $links = [];
  foreach (seed()['pages'] as $p) $links[] = ['title' => $p['label'], 'value' => $p['path']];
  foreach (custom_pages_all() as $p) if (($p['status'] ?? '') === 'published') $links[] = ['title' => 'صفحة: ' . $p['title'], 'value' => '/' . $p['slug'] . '/'];
  foreach (categories_all() as $c) $links[] = ['title' => 'قسم: ' . $c['name'], 'value' => '/blog/category/' . $c['slug'] . '/'];
  foreach (posts_published() as $p) $links[] = ['title' => 'مقال: ' . $p['title'], 'value' => '/blog/' . $p['slug'] . '/'];
  return $links;
}
function page_file(string $path): string {
  $known = array_column(seed()['pages'], null, 'path');
  if (!isset($known[$path])) fail('الصفحة دي مش موجودة', 404);
  $f = site_root() . $path . 'index.html';
  if (!is_file($f)) fail('الصفحة دي مش موجودة', 404);
  return (string) file_get_contents($f);
}
function content_view(string $path): array {
  $ov = content_overrides()[$path] ?? [];
  return array_map(function ($f) use ($ov) {
    $o = $ov[$f['k']] ?? [];
    if ($f['kind'] === 'text') return $f + ['value' => $o['text'] ?? $f['text'], 'level' => $o['tag'] ?? $f['tag'], 'edited' => (bool) $o];
    return $f + ['newSrc' => $o['src'] ?? '', 'newAlt' => $o['alt'] ?? $f['alt'], 'edited' => (bool) $o];
  }, page_fields(page_file($path)));
}

switch ($action) {
  case 'state':
    $u = me();
    if (!users()) setup_key();
    out(['setup' => !users(), 'user' => $u ? public_user($u) : null, 'csrf' => $u ? csrf() : null, 'site' => seed()['site']]);

  case 'setup':
    if ($method !== 'POST') fail('طلب غير صالح', 405);
    throttle_check();
    $name = clean_text($in['name'] ?? '', 80);
    $email = strtolower(trim((string) ($in['email'] ?? '')));
    $pass = (string) ($in['password'] ?? '');
    if (users()) fail('اللوحة متشغلة قبل كده، ادخل بالإيميل والباسورد');
    if (!hash_equals(setup_key(), strtoupper(trim((string) ($in['key'] ?? ''))))) { throttle_fail(); fail('كود التشغيل مش صح'); }
    if ($name === '' || !valid_email($email)) fail('اكتب الاسم وإيميل صحيح');
    if (mb_strlen($pass) < 8) fail('الباسورد لازم يكون ٨ حروف على الأقل');
    $u = with_lock(function () use ($name, $email, $pass) {
      if (users()) fail('اللوحة متشغلة قبل كده، ادخل بالإيميل والباسورد');
      $u = ['id' => bin2hex(random_bytes(8)), 'name' => $name, 'email' => $email, 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'role' => 'owner', 'created' => gmdate('c')];
      store_write('users', [$u]);
      @unlink(data_dir() . '/setup-key.txt');
      return $u;
    });
    login_as($u);
    out(['ok' => true, 'csrf' => csrf()]);

  case 'login':
    if ($method !== 'POST') fail('طلب غير صالح', 405);
    throttle_check();
    $email = strtolower(trim((string) ($in['email'] ?? '')));
    $pass = (string) ($in['password'] ?? '');
    $found = null;
    foreach (users() as $u) if ($u['email'] === $email) $found = $u;
    if (!$found || !password_verify($pass, $found['hash'])) {
      if (!$found) password_verify($pass, '$2y$10$abcdefghijklmnopqrstuuJ7Q8rzv6mJx0w1qkDqXvR7dD2X6ZlS6');
      throttle_fail();
      fail('الإيميل أو الباسورد مش صح', 401);
    }
    throttle_clear();
    login_as($found);
    out(['ok' => true, 'csrf' => csrf()]);

  case 'logout':
    $_SESSION = [];
    session_destroy();
    out(['ok' => true]);
}

if ($method !== 'POST') fail('طلب غير صالح', 405);
$user = require_user();

switch ($action) {
  case 'boot':
    $s = seed();
    out([
      'user' => public_user($user), 'site' => $s['site'], 'categories' => categories_all(), 'specialties' => $s['specialties'],
      'posts' => array_map('post_summary', posts_all()), 'pages' => pages_merged(), 'settings' => settings_all(),
      'customPages' => array_map('cpage_summary', custom_pages_all()), 'reviews' => reviews_all(), 'redirects' => redirects_all(), 'links' => editor_links(),
      'users' => $user['role'] === 'owner' ? array_map('public_user', users()) : [],
    ]);

  case 'post.get':
    $p = post_find((string) ($in['slug'] ?? ''), false);
    if (!$p) fail('المقال ده مش موجود', 404);
    out(['post' => $p]);

  case 'post.save':
    $slug = strtolower(trim((string) ($in['slug'] ?? '')));
    $original = (string) ($in['original'] ?? '');
    $title = clean_text($in['title'] ?? '', 160);
    $status = ($in['status'] ?? '') === 'published' ? 'published' : 'draft';
    $date = (string) ($in['date'] ?? '');
    if ($title === '') fail('اكتب عنوان المقال');
    if (!preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug) || strlen($slug) > 80) fail('رابط المقال لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة بس');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !checkdate((int) substr($date, 5, 2), (int) substr($date, 8, 2), (int) substr($date, 0, 4))) $date = date('Y-m-d');
    $spec = (string) ($in['specialty'] ?? '');
    if ($spec !== '' && specialty_name($spec) === '') $spec = '';
    $image = valid_image((string) ($in['image'] ?? ''));
    $html = clean_html((string) ($in['html'] ?? ''));
    $desc = clean_text($in['description'] ?? '', 300);
    if ($status === 'published' && trim(strip_tags($html)) === '') fail('المقال فاضي، اكتب المحتوى قبل النشر');
    $post = with_lock(function () use ($slug, $original, $title, $status, $date, $spec, $image, $html, $desc, $in) {
      $list = store_read('posts', null) ?? posts_all();
      $idx = null;
      foreach ($list as $i => $p) {
        if ($p['slug'] === $slug && $slug !== $original) fail('في مقال تاني بنفس الرابط، غيّر الرابط');
        if ($original !== '' && $p['slug'] === $original) $idx = $i;
      }
      $old = $idx !== null ? $list[$idx] : [];
      $p = [
        'slug' => $slug, 'title' => $title, 'seoTitle' => clean_text($in['seoTitle'] ?? '', 160), 'description' => $desc,
        'category' => clean_text($in['category'] ?? '', 60), 'specialty' => $spec, 'image' => $image, 'imageAlt' => clean_text($in['imageAlt'] ?? '', 200),
        'status' => $status, 'date' => $date, 'reviewed' => date('Y-m-d'), 'html' => $html, 'faq' => faq_clean($in['faq'] ?? []),
        'noindex' => !empty($in['noindex']), 'updated' => gmdate('c'),
      ];
      if ($old && ($old['html'] ?? '') === $html && ($old['title'] ?? '') === $title) $p['reviewed'] = $old['reviewed'] ?? $p['reviewed'];
      if ($idx !== null) $list[$idx] = $p; else array_unshift($list, $p);
      store_write('posts', $list);
      // A published article that moved to a new link: the old link keeps working.
      if ($old && $old['slug'] !== $slug && ($old['status'] ?? '') === 'published') {
        store_write('redirects', redirects_add(redirects_all(), '/blog/' . $old['slug'] . '/', '/blog/' . $slug . '/'));
      }
      if ($status === 'published') redirects_drop_live('/blog/' . $slug . '/');
      return $p;
    });
    out(['post' => $post, 'redirects' => redirects_all(), 'links' => editor_links()]);

  case 'post.delete':
    $slug = (string) ($in['slug'] ?? '');
    with_lock(function () use ($slug) {
      $list = store_read('posts', null) ?? posts_all();
      $was = array_values(array_filter($list, fn($p) => $p['slug'] === $slug && ($p['status'] ?? '') === 'published'));
      store_write('posts', array_values(array_filter($list, fn($p) => $p['slug'] !== $slug)));
      // Visitors and Google who still have the old link land on the articles page.
      if ($was) store_write('redirects', redirects_add(redirects_all(), '/blog/' . $slug . '/', '/blog/'));
    });
    out(['ok' => true, 'redirects' => redirects_all()]);

  case 'page.save':
    $path = (string) ($in['path'] ?? '');
    $known = array_column(seed()['pages'], null, 'path');
    if (!isset($known[$path])) fail('الصفحة دي مش موجودة', 404);
    $t = clean_text($in['title'] ?? '', 160);
    $d = clean_text($in['description'] ?? '', 300);
    $o = [
      'title' => $t === $known[$path]['title'] ? '' : $t, 'description' => $d === $known[$path]['description'] ? '' : $d,
      'noindex' => $path !== '/' && !empty($in['noindex']), 'image' => valid_image((string) ($in['image'] ?? '')), 'imageAlt' => clean_text($in['imageAlt'] ?? '', 200),
    ];
    with_lock(function () use ($path, $o) {
      $all = page_overrides();
      if (!array_filter($o)) unset($all[$path]); else $all[$path] = $o;
      store_write('pages', $all);
    });
    out(['pages' => pages_merged()]);

  case 'settings.save':
    $g = trim((string) ($in['googleVerification'] ?? ''));
    if (preg_match('/content="([^"]+)"/', $g, $m)) $g = $m[1];
    $ga = strtoupper(trim((string) ($in['gaId'] ?? '')));
    $px = preg_replace('/\D/', '', (string) ($in['metaPixelId'] ?? ''));
    if ($g !== '' && !preg_match('/^[A-Za-z0-9_\-]{10,100}$/', $g)) fail('كود جوجل سيرش كونسول مش مظبوط');
    if ($ga !== '' && !preg_match('/^G-[A-Z0-9]{4,20}$/', $ga)) fail('رقم جوجل أناليتكس لازم يبدأ بـ G-');
    if ($px !== '' && !preg_match('/^\d{6,20}$/', $px)) fail('رقم بكسل ميتا مش مظبوط');
    $s = ['googleVerification' => $g, 'gaId' => $ga, 'metaPixelId' => $px];
    with_lock(fn() => store_write('settings', $s));
    out(['settings' => $s]);

  case 'upload':
    $f = $_FILES['file'] ?? null;
    if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) fail('الصورة ما اترفعتش، جرب تاني');
    if ($f['size'] > 8 * 1024 * 1024) fail('الصورة أكبر من ٨ ميجا');
    $info = @getimagesize($f['tmp_name']);
    if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF], true)) fail('الملف ده مش صورة');
    if ($info[0] * $info[1] > 40000000) fail('الصورة كبيرة جدًا');
    $img = @imagecreatefromstring((string) file_get_contents($f['tmp_name']));
    if (!$img) fail('مقدرناش نقرا الصورة');
    // Phone pictures carry their turn in the file; apply it so they don't show sideways.
    if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
      $o = (int) (@exif_read_data($f['tmp_name'])['Orientation'] ?? 1);
      $turn = [3 => 180, 6 => -90, 8 => 90][$o] ?? 0;
      if ($turn) { $r = imagerotate($img, $turn, 0); if ($r) $img = $r; }
    }
    $w = imagesx($img); $hgt = imagesy($img);
    if ($w > 1600) {
      $nh = (int) round($hgt * 1600 / $w);
      $r = imagecreatetruecolor(1600, $nh);
      imagealphablending($r, false); imagesavealpha($r, true);
      imagecopyresampled($r, $img, 0, 0, 0, 0, 1600, $nh, $w, $hgt);
      $img = $r; $w = 1600; $hgt = $nh;
    }
    $dir = site_root() . '/uploads';
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    if (!is_file("$dir/.htaccess")) file_put_contents("$dir/.htaccess", "Options -Indexes\n<FilesMatch \"\\.(?i:php\\d?|phtml|phar|cgi|pl|py|sh|html?|svg)$\">\n  Require all denied\n</FilesMatch>\n<IfModule mod_php.c>\n  php_flag engine off\n</IfModule>\n");
    $sub = date('Y/m');
    if (!is_dir("$dir/$sub")) mkdir("$dir/$sub", 0755, true);
    $name = bin2hex(random_bytes(6));
    if (function_exists('imagewebp')) { imagewebp($img, "$dir/$sub/$name.webp", 82); $ext = 'webp'; }
    else { imagejpeg($img, "$dir/$sub/$name.jpg", 85); $ext = 'jpg'; }
    out(['url' => "/uploads/$sub/$name.$ext", 'width' => $w, 'height' => $hgt]);


  case 'content.get':
    $path = (string) ($in['path'] ?? '');
    out(['path' => $path, 'fields' => content_view($path)]);

  case 'content.save':
    $path = (string) ($in['path'] ?? '');
    $fields = array_column(page_fields(page_file($path)), null, 'k');
    $values = is_array($in['values'] ?? null) ? $in['values'] : [];
    $next = [];
    foreach ($values as $k => $v) {
      if (!isset($fields[$k]) || !is_array($v)) continue;
      $f = $fields[$k];
      if ($f['kind'] === 'text') {
        $o = [];
        $text = clean_lines($v['text'] ?? '', 3000);
        if ($text !== '' && $text !== $f['text']) $o['text'] = $text;
        $lv = (string) ($v['level'] ?? '');
        if (preg_match('/^h[1-4]$/', $f['tag']) && preg_match('/^h[1-4]$/', $lv) && $lv !== $f['tag']) $o['tag'] = $lv;
      } else {
        $o = [];
        $src = valid_image((string) ($v['src'] ?? ''));
        if ($src !== '' && $src !== $f['src']) {
          $o['src'] = $src;
          $o['w'] = max(0, (int) ($v['w'] ?? 0));
          $o['h'] = max(0, (int) ($v['h'] ?? 0));
        }
        $alt = clean_text($v['alt'] ?? '', 200);
        if ($alt !== $f['alt']) $o['alt'] = $alt;
      }
      if ($o) $next[$k] = $o;
    }
    with_lock(function () use ($path, $next) {
      $all = content_overrides();
      if ($next) $all[$path] = $next; else unset($all[$path]);
      store_write('content', $all);
    });
    out(['fields' => content_view($path), 'pages' => pages_merged()]);

  case 'cpage.get':
    $p = custom_page_find((string) ($in['slug'] ?? ''), false);
    if (!$p) fail('الصفحة دي مش موجودة', 404);
    out(['page' => $p]);

  case 'cpage.save':
    $slug = strtolower(trim((string) ($in['slug'] ?? '')));
    $original = (string) ($in['original'] ?? '');
    $title = clean_text($in['title'] ?? '', 160);
    $status = ($in['status'] ?? '') === 'published' ? 'published' : 'draft';
    if ($title === '') fail('اكتب عنوان الصفحة');
    if (!preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug) || strlen($slug) > 80) fail('رابط الصفحة لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة بس');
    if (slug_taken_by_site($slug)) fail('الرابط ده محجوز لصفحة تانية في الموقع، اختار رابط تاني');
    $spec = (string) ($in['specialty'] ?? '');
    if ($spec !== '' && specialty_name($spec) === '') $spec = '';
    $html = clean_html((string) ($in['html'] ?? ''));
    if ($status === 'published' && trim(strip_tags($html)) === '') fail('الصفحة فاضية، اكتب المحتوى قبل النشر');
    $page = with_lock(function () use ($slug, $original, $title, $status, $spec, $html, $in) {
      $list = custom_pages_all();
      $idx = null;
      foreach ($list as $i => $p) {
        if ($p['slug'] === $slug && $slug !== $original) fail('في صفحة تانية بنفس الرابط، غيّر الرابط');
        if ($original !== '' && $p['slug'] === $original) $idx = $i;
      }
      $old = $idx !== null ? $list[$idx] : [];
      $p = [
        'slug' => $slug, 'kind' => in_array($in['kind'] ?? '', ['service', 'area', 'other'], true) ? $in['kind'] : 'other',
        'title' => $title, 'seoTitle' => clean_text($in['seoTitle'] ?? '', 160), 'description' => clean_text($in['description'] ?? '', 300),
        'eyebrow' => clean_text($in['eyebrow'] ?? '', 80), 'lead' => clean_text($in['lead'] ?? '', 400), 'html' => $html, 'faq' => faq_clean($in['faq'] ?? []),
        'image' => valid_image((string) ($in['image'] ?? '')), 'imageAlt' => clean_text($in['imageAlt'] ?? '', 200), 'specialty' => $spec,
        'status' => $status, 'noindex' => !empty($in['noindex']), 'created' => $old['created'] ?? gmdate('c'), 'updated' => gmdate('c'),
      ];
      if ($idx !== null) $list[$idx] = $p; else $list[] = $p;
      store_write('custom-pages', $list);
      if ($old && $old['slug'] !== $slug && ($old['status'] ?? '') === 'published') {
        store_write('redirects', redirects_add(redirects_all(), '/' . $old['slug'] . '/', '/' . $slug . '/'));
      }
      if ($status === 'published') redirects_drop_live('/' . $slug . '/');
      return $p;
    });
    out(['page' => $page, 'customPages' => array_map('cpage_summary', custom_pages_all()), 'redirects' => redirects_all(), 'links' => editor_links()]);

  case 'cpage.delete':
    $slug = (string) ($in['slug'] ?? '');
    with_lock(function () use ($slug) {
      $list = custom_pages_all();
      $was = array_values(array_filter($list, fn($p) => $p['slug'] === $slug && ($p['status'] ?? '') === 'published'));
      store_write('custom-pages', array_values(array_filter($list, fn($p) => $p['slug'] !== $slug)));
      if ($was) store_write('redirects', redirects_add(redirects_all(), '/' . $slug . '/', '/'));
    });
    out(['customPages' => array_map('cpage_summary', custom_pages_all()), 'redirects' => redirects_all()]);

  case 'review.save':
    $name = clean_text($in['name'] ?? '', 80);
    $text = clean_text($in['text'] ?? '', 1200);
    if ($name === '' || $text === '') fail('اكتب اسم المريض ورأيه');
    $date = (string) ($in['date'] ?? '');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) $date = '';
    $r = ['id' => preg_match('/^[a-f0-9]{12}$/', (string) ($in['id'] ?? '')) ? $in['id'] : bin2hex(random_bytes(6)),
      'name' => $name, 'text' => $text, 'rating' => max(1, min(5, (int) ($in['rating'] ?? 5))), 'source' => clean_text($in['source'] ?? '', 60),
      'date' => $date, 'published' => !empty($in['published'])];
    $list = with_lock(function () use ($r) {
      $list = reviews_all();
      $found = false;
      foreach ($list as &$x) if ($x['id'] === $r['id']) { $x = $r; $found = true; }
      unset($x);
      if (!$found) array_unshift($list, $r);
      store_write('reviews', $list);
      return $list;
    });
    out(['reviews' => $list]);

  case 'review.delete':
    $id = (string) ($in['id'] ?? '');
    $list = with_lock(function () use ($id) {
      $list = array_values(array_filter(reviews_all(), fn($r) => $r['id'] !== $id));
      store_write('reviews', $list);
      return $list;
    });
    out(['reviews' => $list]);

  case 'review.move':
    $id = (string) ($in['id'] ?? '');
    $dir = (int) ($in['dir'] ?? 0);
    $list = with_lock(function () use ($id, $dir) {
      $list = reviews_all();
      foreach ($list as $i => $r) if ($r['id'] === $id && isset($list[$i + $dir])) { [$list[$i], $list[$i + $dir]] = [$list[$i + $dir], $list[$i]]; break; }
      store_write('reviews', $list);
      return $list;
    });
    out(['reviews' => $list]);

  case 'redirect.save':
    $from = norm_path((string) ($in['from'] ?? ''));
    $to = trim((string) ($in['to'] ?? ''));
    $to = preg_match('#^https?://#i', $to) && stripos($to, site_url()) !== 0 ? $to : norm_path($to);
    if (strlen($from) > 300 || strlen($to) > 500) fail('الرابط طويل جدًا');
    if ($from === '/' || preg_match('#^/(admin|cms|dashboard|uploads|_astro)(/|$)#', $from)) fail('مينفعش تحوّل الرابط ده');
    if (preg_match('#^https?://#i', $to) && !filter_var($to, FILTER_VALIDATE_URL)) fail('الرابط الجديد مش مظبوط');
    if (rtrim($from, '/') === rtrim($to, '/')) fail('الرابط القديم والجديد واحد');
    foreach (redirects_all() as $r) if (rtrim($r['from'], '/') === rtrim($to, '/') && rtrim($r['to'], '/') === rtrim($from, '/')) fail('التحويل ده هيعمل لفة مقفولة مع تحويل موجود');
    $list = with_lock(function () use ($from, $to) {
      $list = redirects_add(redirects_all(), $from, $to);
      store_write('redirects', $list);
      return $list;
    });
    out(['redirects' => $list]);

  case 'redirect.delete':
    $from = (string) ($in['from'] ?? '');
    $list = with_lock(function () use ($from) {
      $list = array_values(array_filter(redirects_all(), fn($r) => $r['from'] !== $from));
      store_write('redirects', $list);
      return $list;
    });
    out(['redirects' => $list]);

  case 'category.save':
    $name = clean_text($in['name'] ?? '', 60);
    $original = (string) ($in['original'] ?? '');
    if ($name === '') fail('اكتب اسم القسم');
    $slug = strtolower(trim((string) ($in['slug'] ?? ''))) ?: slug_from($name);
    if (!preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug) || strlen($slug) > 60) fail('رابط القسم لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة بس');
    $desc = clean_text($in['description'] ?? '', 300);
    $res = with_lock(function () use ($name, $original, $slug, $desc) {
      $cats = categories_all();
      $idx = null;
      foreach ($cats as $i => $c) {
        if ($c['name'] === $original && $original !== '') { $idx = $i; continue; }
        if ($c['name'] === $name) fail('في قسم بنفس الاسم');
        if ($c['slug'] === $slug) fail('في قسم بنفس الرابط');
      }
      $old = $idx !== null ? $cats[$idx] : null;
      $c = ['name' => $name, 'slug' => $slug, 'description' => $desc];
      if ($idx !== null) $cats[$idx] = $c; else $cats[] = $c;
      store_write('categories', $cats);
      if ($old && $old['name'] !== $name) {
        $posts = store_read('posts', null) ?? posts_all();
        foreach ($posts as &$p) if (($p['category'] ?? '') === $old['name']) $p['category'] = $name;
        unset($p);
        store_write('posts', $posts);
      }
      if ($old && $old['slug'] !== $slug) store_write('redirects', redirects_add(redirects_all(), '/blog/category/' . $old['slug'] . '/', '/blog/category/' . $slug . '/'));
      return $cats;
    });
    out(['categories' => $res, 'posts' => array_map('post_summary', posts_all()), 'redirects' => redirects_all()]);

  case 'category.delete':
    $name = (string) ($in['name'] ?? '');
    foreach (posts_all() as $p) if (($p['category'] ?? '') === $name) fail('في مقالات في القسم ده، انقلها لقسم تاني الأول');
    $res = with_lock(function () use ($name) {
      $cats = array_values(array_filter(categories_all(), fn($c) => $c['name'] !== $name));
      store_write('categories', $cats);
      return $cats;
    });
    out(['categories' => $res]);

  case 'password.change':
    $cur = (string) ($in['current'] ?? '');
    $new = (string) ($in['password'] ?? '');
    if (!password_verify($cur, $user['hash'])) fail('الباسورد الحالي مش صح');
    if (mb_strlen($new) < 8) fail('الباسورد الجديد لازم يكون ٨ حروف على الأقل');
    with_lock(function () use ($user, $new) {
      $list = users();
      foreach ($list as &$u) if ($u['id'] === $user['id']) $u['hash'] = password_hash($new, PASSWORD_DEFAULT);
      store_write('users', $list);
    });
    out(['ok' => true]);

  case 'user.add':
    if ($user['role'] !== 'owner') fail('الصلاحية دي لصاحب الموقع بس', 403);
    $name = clean_text($in['name'] ?? '', 80);
    $email = strtolower(trim((string) ($in['email'] ?? '')));
    $pass = (string) ($in['password'] ?? '');
    if ($name === '' || !valid_email($email)) fail('اكتب الاسم وإيميل صحيح');
    if (mb_strlen($pass) < 8) fail('الباسورد لازم يكون ٨ حروف على الأقل');
    $list = with_lock(function () use ($name, $email, $pass) {
      $list = users();
      foreach ($list as $u) if ($u['email'] === $email) fail('الإيميل ده عنده حساب بالفعل');
      $list[] = ['id' => bin2hex(random_bytes(8)), 'name' => $name, 'email' => $email, 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'role' => 'editor', 'created' => gmdate('c')];
      store_write('users', $list);
      return $list;
    });
    out(['users' => array_map('public_user', $list)]);

  case 'user.remove':
    if ($user['role'] !== 'owner') fail('الصلاحية دي لصاحب الموقع بس', 403);
    $id = (string) ($in['id'] ?? '');
    if ($id === $user['id']) fail('مينفعش تمسح حسابك');
    $list = with_lock(function () use ($id) {
      $list = array_values(array_filter(users(), fn($u) => $u['id'] !== $id || $u['role'] === 'owner'));
      store_write('users', $list);
      return $list;
    });
    out(['users' => array_map('public_user', $list)]);
}
fail('طلب غير معروف', 404);
