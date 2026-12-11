<?php
require_once __DIR__ . '/bootstrap.php';

function addDemoHearings(PDO $pdo, int $lawyerId): void {
    $caseNumbers = [
        'Aarav Mehta' => 'CS 104/2026',
        'Nisha Kapoor' => 'RC 58/2026',
        'Devika Sen' => 'SCP 31/2026',
        'Kabir Shah' => 'FA 86/2026',
        'Priya Verma' => 'CS 143/2026',
        'Rohan Das' => 'BA 219/2026',
        'Ishaan Roy' => 'COM 72/2026',
        'Maya Iyer' => 'CS 132/2026',
    ];
    $hearings = [
        [-21, 'Aarav Mehta', 'Mehta property dispute', 'City Civil Court', '10:30', 'Completed', 'Property records submitted.'],
        [-12, 'Nisha Kapoor', 'Kapoor tenancy petition', 'District Court', '11:00', 'Completed', 'Rent receipts entered into the record.'],
        [-6, 'Devika Sen', 'Sen succession petition', 'District Court', '14:30', 'Adjourned', 'Awaiting the certified death certificate.'],
        [-3, 'Kabir Shah', 'Shah contract appeal', 'High Court', '12:00', 'Completed', 'Written arguments filed.'],
        [1, 'Priya Verma', 'Verma interim application', 'City Civil Court', '10:00', 'Upcoming', 'Bring the signed affidavit and bank statements.'],
        [3, 'Rohan Das', 'Das v. State', 'High Court', '11:15', 'Upcoming', 'Prepare the bail application and annexures.'],
        [6, 'Aarav Mehta', 'Mehta property dispute', 'City Civil Court', '10:30', 'Adjourned', 'Awaiting the survey report.'],
        [9, 'Nisha Kapoor', 'Kapoor tenancy petition', 'District Court', '12:00', 'Upcoming', 'Bring the original rent receipts.'],
        [10, 'Aarav Mehta', 'Mehta property dispute', 'City Civil Court', '10:30', 'Upcoming', 'Bring the updated survey report and signed title deed.'],
        [12, 'Ishaan Roy', 'Roy commercial injunction', 'High Court', '15:00', 'Upcoming', 'Print the correspondence and provide a copy to counsel.'],
        [15, 'Devika Sen', 'Sen succession petition', 'District Court', '14:30', 'Upcoming', 'Check the certified copy before filing.'],
        [22, 'Maya Iyer', 'Iyer settlement conference', 'City Civil Court', '11:00', 'Upcoming', 'Bring the latest settlement draft.'],
    ];
    $insert = $pdo->prepare(
        'INSERT INTO diary_entries (lawyer_id, client_name, case_title, court_name, hearing_date, hearing_time, status, notes, case_number)
         VALUES (?, ?, ?, ?, DATE_ADD(CURDATE(), INTERVAL ? DAY), ?, ?, ?, ?)'
    );
    foreach ($hearings as [$offset, $client, $case, $court, $time, $status, $notes]) {
        $insert->execute([$lawyerId, $client, $case, $court, $offset, $time, $status, $notes, $caseNumbers[$client]]);
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(['error' => 'Method not allowed.'], 405);
$input = readJsonPost();
if (($input['demo'] ?? false) !== true) {
    if (!isset($_SESSION['lawyer'])) respond(['error' => 'Sign in with Google to open your diary.'], 401);
    respond(['lawyer' => $_SESSION['lawyer']]);
}
$demoName = 'Demo · Adv. Mira Rao';
if (isset($_SESSION['demo_sample'])) {
    respond(['lawyer' => ['name' => $demoName], 'entries' => $_SESSION['demo_sample']]);
}

try {
    $pdo = db();
    $pdo->beginTransaction();
    $save = $pdo->prepare('INSERT INTO lawyers (name) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)');
    $save->execute([$demoName]);
    $id = (int)$pdo->lastInsertId();
    if ($save->rowCount() === 1) addDemoHearings($pdo, $id);

    $find = $pdo->prepare('SELECT id, client_name, case_title, case_number, court_name, hearing_date, hearing_time, status, notes FROM diary_entries WHERE lawyer_id = ? ORDER BY hearing_date, hearing_time, id');
    $find->execute([$id]);
    $entries = $find->fetchAll();
    $pdo->commit();
    $_SESSION['demo_sample'] = $entries;
    respond(['lawyer' => ['name' => $demoName], 'entries' => $entries]);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    respond(['error' => 'Could not open the diary. Check the MySQL connection and database setup.'], 500);
}
