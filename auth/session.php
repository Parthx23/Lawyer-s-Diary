<?php
declare(strict_types=1);

session_name('lawyers_diary_session');
if (!@session_start([
    'use_strict_mode' => true,
    'use_only_cookies' => true,
    'cookie_httponly' => true,
    'cookie_secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'cookie_samesite' => 'Lax',
    'cookie_path' => '/',
])) {
    error_log('Lawyer’s Diary could not start a PHP session. Check session.save_path permissions.');
    http_response_code(503);
    exit('The diary session is temporarily unavailable.');
}

$_SESSION['csrf'] ??= bin2hex(random_bytes(32));

function csrfMatches(mixed $token): bool {
    return is_string($token) && hash_equals($_SESSION['csrf'], $token);
}

function redirectToDiary(): never {
    header('Location: ../index.php#sign-in', true, 303);
    exit;
}

function failGoogleSignIn(string $message): never {
    $_SESSION['sign_in_message'] = $message;
    redirectToDiary();
}
