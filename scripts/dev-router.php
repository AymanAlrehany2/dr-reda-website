<?php
// Local stand-in for the site's .htaccess rules, for testing with php -S.
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$root = $_SERVER['DOCUMENT_ROOT'];
if (preg_match('#^/dashboard/?$#', $uri)) { header('Location: /admin/', true, 302); return true; }
if ($uri === '/admin/api.php') { chdir($root . '/admin'); require $root . '/admin/api.php'; return true; }
if (preg_match('#^/admin/$#', $uri)) { header('Content-Type: text/html'); readfile($root . '/admin/index.html'); return true; }
if (preg_match('#^/(admin|_astro|images|uploads)/#', $uri)) {
  if (preg_match('#\.php$#', $uri) && str_starts_with($uri, '/uploads/')) { http_response_code(403); return true; }
  return false;
}
if (preg_match('#^/cms/#', $uri) && $uri !== '/cms/router.php' && is_file($root . $uri)) { http_response_code(403); echo 'denied'; return true; }
$f = $root . $uri;
if (is_file($f) && !preg_match('#\.html$#', $uri) && $uri !== '/sitemap-0.xml') return false;
require $root . '/cms/router.php';
return true;
