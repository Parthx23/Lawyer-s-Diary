<?php
declare(strict_types=1);
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/oauth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    exit;
}

$config = googleConfig();
if ($config === null) failGoogleSignIn('Google sign-in is unavailable until the OAuth client is configured.');

$flow = [
    'state' => bin2hex(random_bytes(32)),
    'nonce' => bin2hex(random_bytes(32)),
    'verifier' => base64Url(random_bytes(48)),
    'expires' => time() + 600,
];
$_SESSION['google_flow'] = $flow;
$query = http_build_query([
    'client_id' => $config['id'],
    'redirect_uri' => $config['callback'],
    'response_type' => 'code',
    'scope' => 'openid profile',
    'prompt' => 'select_account',
    'state' => $flow['state'],
    'nonce' => $flow['nonce'],
    'code_challenge' => base64Url(hash('sha256', $flow['verifier'], true)),
    'code_challenge_method' => 'S256',
], '', '&', PHP_QUERY_RFC3986);
header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . $query, true, 303);
