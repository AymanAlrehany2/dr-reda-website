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
  return array_intersect_key($p, array_flip(['slug', 'title', 'seoTitle', 'description', 'category', 'specialty', 'image', 'status', 'date', 'reviewed', 'updated']));
}
function pages_merged(): array {
  $ov = page_overrides();
  return array_map(function ($p) use ($ov) {
    $o = $ov[$p['path']] ?? [];
    return ['path' => $p['path'], 'label' => $p['label'], 'defaultTitle' => $p['title'], 'defaultDescription' => $p['description'],
      'title' => ($o['title'] ?? '') ?: $p['title'], 'description' => ($o['description'] ?? '') ?: $p['description'], 'edited' => (bool) $o];
  }, seed()['pages']);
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
      'user' => public_user($user), 'site' => $s['site'], 'categories' => $s['categories'], 'specialties' => $s['specialties'],
      'posts' => array_map('post_summary', posts_all()), 'pages' => pages_merged(), 'settings' => settings_all(),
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
    $image = (string) ($in['image'] ?? '');
    if ($image !== '' && !preg_match('#^/uploads/[\w/.-]+\.(webp|jpe?g|png|gif)$#', $image) && !preg_match('#^/images/[\w/.-]+$#', $image)) $image = '';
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
        'category' => clean_text($in['category'] ?? '', 60), 'specialty' => $spec, 'image' => $image, 'status' => $status,
        'date' => $date, 'reviewed' => date('Y-m-d'), 'html' => $html, 'updated' => gmdate('c'),
      ];
      if ($old && ($old['html'] ?? '') === $html && ($old['title'] ?? '') === $title) $p['reviewed'] = $old['reviewed'] ?? $p['reviewed'];
      if ($idx !== null) $list[$idx] = $p; else array_unshift($list, $p);
      store_write('posts', $list);
      return $p;
    });
    out(['post' => $post]);

  case 'post.delete':
    $slug = (string) ($in['slug'] ?? '');
    with_lock(function () use ($slug) {
      $list = store_read('posts', null) ?? posts_all();
      store_write('posts', array_values(array_filter($list, fn($p) => $p['slug'] !== $slug)));
    });
    out(['ok' => true]);

  case 'page.save':
    $path = (string) ($in['path'] ?? '');
    $known = array_column(seed()['pages'], null, 'path');
    if (!isset($known[$path])) fail('الصفحة دي مش موجودة', 404);
    $t = clean_text($in['title'] ?? '', 160);
    $d = clean_text($in['description'] ?? '', 300);
    with_lock(function () use ($path, $t, $d, $known) {
      $all = page_overrides();
      if (($t === '' || $t === $known[$path]['title']) && ($d === '' || $d === $known[$path]['description'])) unset($all[$path]);
      else $all[$path] = ['title' => $t === $known[$path]['title'] ? '' : $t, 'description' => $d === $known[$path]['description'] ? '' : $d];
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
