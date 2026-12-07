<?php
declare(strict_types=1);

const MAX_CASE_FILE_BYTES = 2 * 1024 * 1024;
const CASE_FILE_TYPES = [
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'webp' => 'image/webp',
    'pdf' => 'application/pdf',
    'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

function isWordDocument(string $path): bool {
    if (!class_exists(ZipArchive::class)) {
        respond(['error' => 'Word file uploads need the PHP ZIP extension on this server.'], 503);
    }
    $zip = new ZipArchive();
    if ($zip->open($path, ZipArchive::RDONLY) !== true) return false;
    try {
        return $zip->locateName('[Content_Types].xml') !== false
            && $zip->locateName('_rels/.rels') !== false
            && $zip->locateName('word/document.xml') !== false
            && $zip->locateName('word/vbaProject.bin', ZipArchive::FL_NOCASE) === false;
    } finally {
        $zip->close();
    }
}

function validatedCaseFile(?array $upload): array {
    $error = $upload['error'] ?? UPLOAD_ERR_NO_FILE;
    if (in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
        respond(['error' => 'Choose a file up to 2 MB.'], 413);
    }
    $path = $upload['tmp_name'] ?? '';
    if ($error !== UPLOAD_ERR_OK || !is_string($path) || !is_uploaded_file($path)) {
        respond(['error' => 'Choose one file to upload.'], 422);
    }
    $size = filesize($path);
    if (!$size) respond(['error' => 'Choose a file with content.'], 422);
    if ($size > MAX_CASE_FILE_BYTES) respond(['error' => 'Choose a file up to 2 MB.'], 413);

    $name = basename(str_replace('\\', '/', (string)$upload['name']));
    $name = trim(preg_replace('/[\x00-\x1f\x7f]/', '', $name));
    if (!mb_check_encoding($name, 'UTF-8') || mb_strlen($name) > 255) {
        respond(['error' => 'Rename the file using up to 255 characters.'], 422);
    }
    $extension = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    $type = CASE_FILE_TYPES[$extension] ?? '';
    $detected = (new finfo(FILEINFO_MIME_TYPE))->file($path);
    $matches = match ($extension) {
        'jpg', 'jpeg', 'png', 'webp' => $detected === $type && (@getimagesize($path)['mime'] ?? '') === $type,
        'pdf' => $detected === $type && file_get_contents($path, false, null, 0, 5) === '%PDF-',
        'docx' => in_array($detected, [$type, 'application/zip'], true) && isWordDocument($path),
        default => false,
    };
    if (!$matches) respond(['error' => 'Choose a valid JPG, PNG, WebP, PDF, or Word (.docx) file.'], 415);
    return [$name, $type, $size, $path];
}

function storeCaseFile(PDO $pdo, int $lawyerId, int $hearingId, array $upload): bool {
    [$name, $type, $size, $path] = $upload;
    $pdo->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);
    $store = $pdo->prepare('INSERT INTO case_files (hearing_id, file_name, media_type, size_bytes, contents)
        SELECT id, ?, ?, ?, ? FROM diary_entries WHERE id = ? AND lawyer_id = ?');
    $file = fopen($path, 'rb');
    if ($file === false) throw new RuntimeException('Uploaded file could not be opened.');
    try {
        $store->bindValue(1, $name);
        $store->bindValue(2, $type);
        $store->bindValue(3, $size, PDO::PARAM_INT);
        $store->bindValue(4, $file, PDO::PARAM_LOB);
        $store->bindValue(5, $hearingId, PDO::PARAM_INT);
        $store->bindValue(6, $lawyerId, PDO::PARAM_INT);
        $store->execute();
    } finally {
        fclose($file);
    }
    return $store->rowCount() > 0;
}
