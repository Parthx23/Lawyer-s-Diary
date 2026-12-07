<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/case-file-storage.php';

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) respond(['error' => 'Method not allowed.'], 405);
$demo = ($_GET['demo'] ?? '') === '1';
$lawyerId = $_SESSION['lawyer']['id'] ?? null;
$multipart = $method === 'POST' && str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data;');
if ($demo ? !isset($_SESSION['demo_entries']) : !$lawyerId) {
    respond(['error' => $demo ? 'Open the demo diary first.' : 'Sign in with Google to access your diary.'], 401);
}

try {
    if ($method === 'GET') {
        if ($demo) {
            $entries = array_values($_SESSION['demo_entries']);
            usort($entries, static fn ($a, $b) => [$a['hearing_date'], $a['hearing_time'], $a['id']]
                <=> [$b['hearing_date'], $b['hearing_time'], $b['id']]);
            respond(['entries' => $entries]);
        }
        session_write_close();
        $statement = db()->prepare('SELECT id, client_name, case_title, case_number, court_name, hearing_date, hearing_time, status, notes FROM diary_entries WHERE lawyer_id = ? ORDER BY hearing_date, hearing_time, id');
        $statement->execute([$lawyerId]);
        respond(['entries' => $statement->fetchAll()]);
    }

    if ($multipart) {
        requireCsrf();
        if ($demo) respond(['error' => 'Sign in with Google to attach case files.'], 403);
        if (empty($_POST) && empty($_FILES)) respond(['error' => 'Choose a file up to 2 MB.'], 413);
    }
    $input = $multipart ? $_POST : readJsonPost();
    $action = $input['action'] ?? '';
    if (!in_array($action, ['create', 'update', 'delete'], true)) respond(['error' => 'Invalid hearing action.'], 422);
    if ($multipart && $action !== 'create') respond(['error' => 'Attach files to existing hearings from Case files.'], 422);

    $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($action !== 'create' && !$id) respond(['error' => 'Choose a valid hearing.'], 422);

    if (!$demo) {
        session_write_close();
        $pdo = db();
    }

    if ($action === 'delete') {
        if ($demo) {
            if (!isset($_SESSION['demo_entries'][$id])) respond(['error' => 'Hearing not found.'], 404);
            unset($_SESSION['demo_entries'][$id]);
        } else {
            $statement = $pdo->prepare('DELETE FROM diary_entries WHERE id = ? AND lawyer_id = ?');
            $statement->execute([$id, $lawyerId]);
            if ($statement->rowCount() === 0) respond(['error' => 'Hearing not found.'], 404);
        }
        respond(['message' => 'Hearing deleted.']);
    }

    $entry = [];
    foreach (['client_name' => 120, 'case_title' => 180, 'court_name' => 160] as $field => $max) {
        $value = $input[$field] ?? null;
        if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value)) > $max) {
            respond(['error' => 'Check the client name, case title and court name.'], 422);
        }
        $entry[$field] = trim($value);
    }

    $date = $input['hearing_date'] ?? '';
    $time = $input['hearing_time'] ?? '';
    if (!is_string($date) || !preg_match('/\A([1-9][0-9]{3})-([0-9]{2})-([0-9]{2})\z/', $date, $parts)
        || !checkdate((int)$parts[2], (int)$parts[3], (int)$parts[1])
        || !is_string($time) || !preg_match('/\A(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?\z/', $time)
    ) respond(['error' => 'Enter a valid hearing date and time.'], 422);

    $status = $input['status'] ?? '';
    if (!in_array($status, ['Upcoming', 'Completed', 'Adjourned'], true)) {
        respond(['error' => 'Choose a valid status.'], 422);
    }
    $notes = $input['notes'] ?? '';
    if (!is_string($notes) || strlen($notes) > 65535) respond(['error' => 'Shorten the hearing notes.'], 422);

    $caseNumber = $input['case_number'] ?? null;
    if ($caseNumber !== null && (!is_string($caseNumber) || mb_strlen(trim($caseNumber)) > 60)) {
        respond(['error' => 'Enter a case number up to 60 characters.'], 422);
    }
    $entry += [
        'hearing_date' => $date,
        'hearing_time' => strlen($time) === 5 ? $time . ':00' : $time,
        'status' => $status,
        'notes' => trim($notes),
        'case_number' => $caseNumber === null ? null : trim($caseNumber),
    ];

    if ($demo) {
        if ($action === 'update' && !isset($_SESSION['demo_entries'][$id])) respond(['error' => 'Hearing not found.'], 404);
        if ($action === 'create') $id = $_SESSION['demo_next_id']++;
        $entry['case_number'] ??= $_SESSION['demo_entries'][$id]['case_number'] ?? '';
        $_SESSION['demo_entries'][$id] = ['id' => $id] + $entry;
    } elseif ($action === 'update') {
        $statement = $pdo->prepare('UPDATE diary_entries SET client_name=?, case_title=?, court_name=?, hearing_date=?, hearing_time=?, status=?, notes=?, case_number=COALESCE(?,case_number) WHERE id=? AND lawyer_id=?');
        $statement->execute([...array_values($entry), $id, $lawyerId]);
        if ($statement->rowCount() === 0) {
            $check = $pdo->prepare('SELECT 1 FROM diary_entries WHERE id = ? AND lawyer_id = ?');
            $check->execute([$id, $lawyerId]);
            if (!$check->fetchColumn()) respond(['error' => 'Hearing not found.'], 404);
        }
    } else {
        $upload = $multipart ? validatedCaseFile($_FILES['file'] ?? null) : null;
        if ($upload !== null) $pdo->beginTransaction();
        $entry['case_number'] ??= '';
        $statement = $pdo->prepare('INSERT INTO diary_entries (client_name, case_title, court_name, hearing_date, hearing_time, status, notes, case_number, lawyer_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $statement->execute([...array_values($entry), $lawyerId]);
        if ($upload !== null) {
            if (!storeCaseFile($pdo, $lawyerId, (int)$pdo->lastInsertId(), $upload)) {
                throw new RuntimeException('Could not attach the file to the new hearing.');
            }
            $pdo->commit();
            respond(['message' => 'Hearing saved with its attachment.']);
        }
    }
    respond(['message' => $action === 'create' ? 'Hearing added.' : 'Hearing updated.']);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    if ($multipart && $error instanceof PDOException && $error->getCode() === '42S02') {
        respond(['error' => 'Case file storage needs the upgrade_case_files.sql database migration.'], 503);
    }
    if ($error instanceof PDOException && (int)($error->errorInfo[1] ?? 0) === 1451) {
        respond(['error' => 'Remove the files attached to this hearing before deleting it.'], 409);
    }
    if ($error instanceof PDOException && $error->getCode() === '42S22') {
        respond(['error' => 'Update the diary database by importing upgrade_case_numbers.sql.'], 500);
    }
    respond(['error' => 'Could not complete the request. Check the database connection.'], 500);
}
