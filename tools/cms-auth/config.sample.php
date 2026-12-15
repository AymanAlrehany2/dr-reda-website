<?php
// Copy this file to config.php on the server and fill in the values.
// config.php must never be committed to GitHub.
return [
  // From the GitHub OAuth App (GitHub > Settings > Developer settings > OAuth Apps).
  'client_id'     => 'PUT_CLIENT_ID_HERE',
  'client_secret' => 'PUT_CLIENT_SECRET_HERE',
  // 'repo' works for private repositories; 'public_repo' is enough for public ones.
  'scope'         => 'repo,user',
  // Every doctor site that may log in through this page. Add one line per new client.
  'allowed_origins' => [
    'https://drredaelhememy.com',
  ],
];
