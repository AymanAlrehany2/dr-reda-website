<?php
// Prints every seed page's editable texts and pictures as JSON, for the static dashboard preview.
// Usage: php scripts/preview/fields.php dist
$dist = rtrim($argv[1] ?? 'dist', '/');
require $dist . '/cms/lib.php';
$seed = json_decode(file_get_contents($dist . '/cms/seed.json'), true);
$out = [];
foreach ($seed['pages'] as $p) {
  $f = $dist . $p['path'] . 'index.html';
  if (is_file($f)) $out[$p['path']] = page_fields((string) file_get_contents($f));
}
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
