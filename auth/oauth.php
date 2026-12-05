<?php
declare(strict_types=1);

function googleConfig(): ?array {
    require_once __DIR__ . '/../config.php';

    $id = getenv('GOOGLE_CLIENT_ID') ?: (defined('GOOGLE_CLIENT_ID') ? GOOGLE_CLIENT_ID : '');
    $secret = getenv('GOOGLE_CLIENT_SECRET') ?: (defined('GOOGLE_CLIENT_SECRET') ? GOOGLE_CLIENT_SECRET : '');
    $callback = getenv('GOOGLE_REDIRECT_URI') ?: (defined('GOOGLE_REDIRECT_URI') ? GOOGLE_REDIRECT_URI : '');
    if (!$id || !$secret) return null;

    return [
        'id' => $id,
        'secret' => $secret,
        'callback' => $callback ?: 'http://127.0.0.1:8012/auth/callback.php',
    ];
}

function base64Url(string $value): string {
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function exchangeGoogleCode(array $config, array $flow, string $code): array {
    $curl = curl_init('https://oauth2.googleapis.com/token');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query([
            'code' => $code,
            'client_id' => $config['id'],
            'client_secret' => $config['secret'],
            'redirect_uri' => $config['callback'],
            'code_verifier' => $flow['verifier'],
            'grant_type' => 'authorization_code',
        ], '', '&', PHP_QUERY_RFC3986),
        CURLOPT_HTTPHEADER => ['Accept: application/json', 'Content-Type: application/x-www-form-urlencoded'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);
    $response = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);

    if ($status !== 200 || $response === false) throw new RuntimeException('Google token exchange failed.');
    $token = json_decode($response, true, 16, JSON_THROW_ON_ERROR)['id_token'] ?? '';
    $segments = is_string($token) ? explode('.', $token) : [];
    if (count($segments) !== 3) throw new RuntimeException('Google ID token missing.');

    // This ID token comes only from our direct TLS connection to Google's token endpoint.
    // Validate the application and the one-time login request before trusting its identity.
    $payload = base64_decode(strtr($segments[1], '-_', '+/'), true);
    if ($payload === false) throw new RuntimeException('Invalid Google ID token.');
    $claims = json_decode($payload, true, 16, JSON_THROW_ON_ERROR);
    if (!is_array($claims)) throw new RuntimeException('Invalid Google ID claims.');
    $subject = $claims['sub'] ?? '';
    $nonce = $claims['nonce'] ?? '';
    $expires = $claims['exp'] ?? null;
    if (!in_array($claims['iss'] ?? '', ['https://accounts.google.com', 'accounts.google.com'], true)
        || ($claims['aud'] ?? null) !== $config['id']
        || (isset($claims['azp']) && $claims['azp'] !== $config['id'])
        || !is_int($expires) || $expires <= time()
        || !is_string($nonce) || !hash_equals($flow['nonce'], $nonce)
        || !is_string($subject) || !preg_match('/\A[\x21-\x7e]{1,255}\z/', $subject)
    ) throw new RuntimeException('Google identity verification failed.');

    $name = $claims['name'] ?? '';
    return [$subject, is_string($name) && trim($name) !== '' ? mb_substr(trim($name), 0, 120) : 'Google user'];
}

function googleDiary(PDO $pdo, string $subject, string $name): array {
    $find = $pdo->prepare('SELECT lawyer_id FROM google_accounts WHERE google_sub = ?');
    $find->execute([$subject]);
    $id = $find->fetchColumn();
    if ($id === false) {
        try {
            $pdo->beginTransaction();
            $create = $pdo->prepare('INSERT INTO lawyers (name) VALUES (?)');
            $create->execute(['Google diary ' . bin2hex(random_bytes(16))]);
            $id = $pdo->lastInsertId();
            $link = $pdo->prepare('INSERT INTO google_accounts (google_sub, lawyer_id) VALUES (?, ?)');
            $link->execute([$subject, $id]);
            $pdo->commit();
        } catch (PDOException $error) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            if ($error->getCode() !== '23000') throw $error;
            $find->execute([$subject]);
            $id = $find->fetchColumn();
            if ($id === false) throw $error;
        }
    }

    return ['id' => (int)$id, 'name' => $name];
}
