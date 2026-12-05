<?php
declare(strict_types=1);
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/oauth.php';
require_once __DIR__ . '/../config.php';

header('Referrer-Policy: no-referrer');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    exit;
}

$config = googleConfig();
$flow = $_SESSION['google_flow'] ?? null;
$state = $_GET['state'] ?? '';
if ($config === null || !$flow || $flow['expires'] < time() || !is_string($state) || !hash_equals($flow['state'], $state)) {
    failGoogleSignIn('This sign-in link has expired. Please start again.');
}
unset($_SESSION['google_flow']);

if (isset($_GET['error'])) failGoogleSignIn('Google sign-in was not completed.');
$code = $_GET['code'] ?? '';
if (!is_string($code) || $code === '' || strlen($code) > 4096) {
    failGoogleSignIn('Google did not return a sign-in code. Please try again.');
}
try {
    [$subject, $name] = exchangeGoogleCode($config, $flow, $code);
    $lawyer = googleDiary(db(), $subject, $name);
    session_regenerate_id(true);
    $_SESSION['lawyer'] = $lawyer;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    $_SESSION['open_after_sign_in'] = true;
    redirectToDiary();
} catch (Throwable $error) {
    error_log('Google diary sign-in failed (' . $error::class . ').');
    failGoogleSignIn('Could not complete Google sign-in. Please try again.');
}
