<?php
declare(strict_types=1);
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function requireCsrf(): void {
    if (!csrfMatches($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
        respond(['error' => 'This request has expired. Refresh the diary and try again.'], 403);
    }
}

function readJsonPost(): array {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) respond(['error' => 'The request must contain a JSON object.'], 400);
    return $input;
}
