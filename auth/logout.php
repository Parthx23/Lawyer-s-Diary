<?php
declare(strict_types=1);
require_once __DIR__ . '/session.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}
if (!csrfMatches($_POST['csrf'] ?? null)) {
    http_response_code(403);
    exit('The sign-out request has expired.');
}

unset($_SESSION['lawyer'], $_SESSION['google_flow'], $_SESSION['open_after_sign_in']);
session_regenerate_id(true);
$_SESSION['csrf'] = bin2hex(random_bytes(32));
redirectToDiary();
