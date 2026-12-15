<?php
// Step 2: GitHub sends the person back here; we swap the code for a token
// and hand it to the dashboard window that opened this popup.
$cfg = require __DIR__ . '/config.php';
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');

function finish($status, $payload, $origins) {
  $msg = json_encode('authorization:github:' . $status . ':' . json_encode($payload));
  $allowed = json_encode(array_values($origins));
  echo "<!doctype html><meta charset=utf-8><p>جاري تسجيل الدخول…</p><script>
  (function () {
    var allowed = $allowed;
    function receive(e) {
      if (allowed.indexOf(e.origin) === -1) return;
      window.opener.postMessage($msg, e.origin);
      window.removeEventListener('message', receive, false);
      setTimeout(function () { window.close(); }, 300);
    }
    window.addEventListener('message', receive, false);
    window.opener && window.opener.postMessage('authorizing:github', '*');
  })();
  </script>";
  exit;
}

$state = $_GET['state'] ?? '';
if (!$state || !isset($_COOKIE['cms_oauth_state']) || !hash_equals($_COOKIE['cms_oauth_state'], $state)) {
  finish('error', ['message' => 'Login expired, please try again.'], $cfg['allowed_origins']);
}
setcookie('cms_oauth_state', '', ['expires' => 1, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);

$ch = curl_init('https://github.com/login/oauth/access_token');
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => ['Accept: application/json'],
  CURLOPT_POSTFIELDS => http_build_query([
    'client_id' => $cfg['client_id'],
    'client_secret' => $cfg['client_secret'],
    'code' => $_GET['code'] ?? '',
  ]),
  CURLOPT_TIMEOUT => 15,
]);
$res = json_decode((string) curl_exec($ch), true);
curl_close($ch);

if (empty($res['access_token'])) {
  finish('error', ['message' => $res['error_description'] ?? 'GitHub login failed.'], $cfg['allowed_origins']);
}
finish('success', ['token' => $res['access_token'], 'provider' => 'github'], $cfg['allowed_origins']);
