<?php
/**
 * PointCalc 2.0 — premium access codes.
 *
 * Codes are stored as sha256 hashes in config.php. A valid code returns a
 * signed entitlement token that the browser stores locally. Nothing is
 * granted by clicking a button: the comparison happens here.
 *
 *   POST { action:'verify', code:'XXXX-XXXX' }
 *     -> { ok:true, valid:true, token:'...', expiresAt:'2027-01-01T00:00:00Z' }
 */

declare(strict_types=1);

require __DIR__ . '/_common.php';

$config = pc_config();
$premium = $config['premium'] ?? [];
$enabled = !empty($premium['enabled']) && !empty($premium['secret']) && !empty($premium['codes']);
$action = pc_action();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    pc_json(['ok' => true]);
}

if ($action !== 'verify') {
    pc_json(['ok' => false, 'error' => 'unknown-action']);
}

if (!$enabled) {
    pc_json(['ok' => true, 'valid' => false, 'error' => 'not-configured']);
}

$body = pc_input();
$code = isset($body['code']) && is_string($body['code']) ? trim($body['code']) : '';
if ($code === '' || strlen($code) > 120) {
    pc_json(['ok' => true, 'valid' => false, 'error' => 'invalid']);
}

// simple brute-force guard: 12 attempts per hour per IP
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$guard = pc_store_read('premium_attempts');
$bucket = substr(hash('sha256', $ip . '|' . date('YmdH')), 0, 24);
$count = (int) ($guard[$bucket] ?? 0);
if ($count >= 12) {
    pc_json(['ok' => false, 'error' => 'too-many-attempts'], 429);
}
$guard[$bucket] = $count + 1;
pc_store_write('premium_attempts', $guard);

$hash = hash('sha256', strtoupper($code));
$valid = false;
foreach ((array) $premium['codes'] as $stored) {
    if (is_string($stored) && hash_equals(strtolower(trim($stored)), $hash)) {
        $valid = true;
        break;
    }
}

if (!$valid) {
    pc_json(['ok' => true, 'valid' => false, 'error' => 'invalid']);
}

$ttlDays = max(1, (int) ($premium['ttl_days'] ?? 365));
$expiresAt = time() + ($ttlDays * 86400);
$payload = base64_encode(json_encode(['exp' => $expiresAt, 'scope' => 'premium']));
$token = $payload . '.' . pc_hmac($payload, (string) $premium['secret']);

pc_json([
    'ok'        => true,
    'valid'     => true,
    'token'     => $token,
    'expiresAt' => gmdate('c', $expiresAt),
]);
