<?php
// Serves pictures uploaded from the dashboard. They are kept in the private
// content folder, outside what a deploy from GitHub replaces, so a new
// deploy never removes them.
declare(strict_types=1);
require __DIR__ . '/lib.php';

$rel = (string) ($_GET['f'] ?? '');
$types = ['webp' => 'image/webp', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif'];
if (!preg_match('#^\d{4}/\d{2}/[a-f0-9]+\.(webp|jpe?g|png|gif)$#', $rel, $m)) { http_response_code(404); exit; }
$file = data_dir() . '/uploads/' . $rel;
if (!is_file($file)) { http_response_code(404); exit; }
$mtime = filemtime($file);
$etag = '"' . dechex($mtime) . '-' . dechex(filesize($file)) . '"';
header('Content-Type: ' . $types[strtolower($m[1])]);
header('Cache-Control: public, max-age=31536000, immutable');
header('ETag: ' . $etag);
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
header('Content-Length: ' . filesize($file));
readfile($file);
