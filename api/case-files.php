<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/case-file-storage.php';

function caseFileId(mixed $value): int {
    $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if (!$id) respond(['error' => 'Choose a valid hearing or file.'], 422);
    return $id;
}

function caseKey(?string $value): string {
    return mb_strtolower(trim(preg_replace('/\s+/u', ' ', $value ?? '')));
}

function relatedHearingIds(PDO $pdo, int $lawyerId, int $hearingId): array {
    $read = $pdo->prepare('SELECT id, case_number, court_name, client_name, case_title FROM diary_entries WHERE lawyer_id = ?');
    $read->execute([$lawyerId]);
    $hearings = array_column($read->fetchAll(), null, 'id');
    $selected = $hearings[$hearingId] ?? null;
    if (!$selected) respond(['error' => 'Hearing not found.'], 404);

    $court = caseKey($selected['court_name']);
    $number = caseKey($selected['case_number']);
    $client = caseKey($selected['client_name']);
    $title = caseKey($selected['case_title']);
    return array_keys(array_filter($hearings, static function (array $hearing) use ($court, $number, $client, $title): bool {
        if (caseKey($hearing['court_name']) !== $court) return false;
        $otherNumber = caseKey($hearing['case_number']);
        if ($number !== '' && $otherNumber !== '') return $number === $otherNumber;
        return caseKey($hearing['client_name']) === $client && caseKey($hearing['case_title']) === $title;
    }));
}

function downloadCaseFile(PDO $pdo, int $lawyerId, int $fileId): never {
    $read = $pdo->prepare('SELECT f.file_name, f.media_type, f.size_bytes, f.contents
        FROM case_files f JOIN diary_entries h ON h.id = f.hearing_id
        WHERE f.id = ? AND h.lawyer_id = ?');
    $read->execute([$fileId, $lawyerId]);
    $file = $read->fetch();
    if (!$file) respond(['error' => 'File not found.'], 404);

    $fallback = preg_replace('/[^A-Za-z0-9._ -]/', '_', $file['file_name']);
    header('Content-Type: ' . $file['media_type']);
    header('X-Content-Type-Options: nosniff');
    header('Content-Disposition: attachment; filename="' . $fallback . '"; filename*=UTF-8\'\'' . rawurlencode($file['file_name']));
    header('Content-Length: ' . (int)$file['size_bytes']);
    echo $file['contents'];
    exit;
}

$lawyerId = $_SESSION['lawyer']['id'] ?? null;
if (!$lawyerId) respond(['error' => 'Sign in with Google to access case files.'], 401);
$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) respond(['error' => 'Method not allowed.'], 405);
if ($method === 'POST') requireCsrf();
session_write_close();

try {
    $pdo = db();
    if ($method === 'GET') {
        if (isset($_GET['download'])) downloadCaseFile($pdo, $lawyerId, caseFileId($_GET['download']));
        $related = relatedHearingIds($pdo, $lawyerId, caseFileId($_GET['hearing_id'] ?? null));
        $placeholders = implode(',', array_fill(0, count($related), '?'));
        $read = $pdo->prepare("SELECT f.id, f.file_name, f.media_type, f.size_bytes, h.hearing_date
            FROM case_files f JOIN diary_entries h ON h.id = f.hearing_id
            WHERE h.lawyer_id = ? AND f.hearing_id IN ($placeholders) ORDER BY f.id DESC");
        $read->execute([$lawyerId, ...$related]);
        respond(['files' => $read->fetchAll()]);
    }

    if (($_POST['action'] ?? '') === 'remove') {
        $remove = $pdo->prepare('DELETE f FROM case_files f JOIN diary_entries h ON h.id = f.hearing_id
            WHERE f.id = ? AND h.lawyer_id = ?');
        $remove->execute([caseFileId($_POST['file_id'] ?? null), $lawyerId]);
        if (!$remove->rowCount()) respond(['error' => 'File not found.'], 404);
        respond(['message' => 'Case file removed.']);
    }

    $hearingId = caseFileId($_POST['hearing_id'] ?? null);
    $upload = validatedCaseFile($_FILES['file'] ?? null);
    if (!storeCaseFile($pdo, $lawyerId, $hearingId, $upload)) respond(['error' => 'Hearing not found.'], 404);
    respond(['message' => 'Case file attached.'], 201);
} catch (Throwable $error) {
    if ($error instanceof PDOException && ($error->errorInfo[0] ?? null) === '42S02') {
        respond(['error' => 'Case file storage needs the database/migrations/upgrade_case_files.sql migration.'], 503);
    }
    respond(['error' => 'Could not complete the case file request. Try again.'], 500);
}
