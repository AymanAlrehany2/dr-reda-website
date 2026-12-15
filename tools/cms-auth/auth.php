<?php
// Step 1: send the person to GitHub to log in.
$cfg = require __DIR__ . '/config.php';
$state = bin2hex(random_bytes(16));
setcookie('cms_oauth_state', $state, [
  'expires' => time() + 600, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax',
]);
$redirect = 'https://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['SCRIPT_NAME']) . '/callback.php';
$redirect = str_replace('//callback', '/callback', $redirect);
header('Location: https://github.com/login/oauth/authorize?' . http_build_query([
  'client_id' => $cfg['client_id'],
  'redirect_uri' => $redirect,
  'scope' => $cfg['scope'],
  'state' => $state,
]));
exit;
