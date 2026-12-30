<?php
/**
 * PointCalc 2.0 — shared helpers for the optional PHP endpoints.
 * Nothing here is required for the calculator, tables or graphics: those run
 * entirely in the browser.
 */

declare(strict_types=1);

function pc_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }
    $path = __DIR__ . '/config.php';
    if (!is_file($path)) {
        $config = ['configured' => false];
        return $config;
    }
    $loaded = require $path;
    $config = is_array($loaded) ? $loaded : [];
    $config['configured'] = true;
    return $config;
}

function pc_json(array $payload, int $status = 200): void
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, max-age=0');
        header('X-Content-Type-Options: nosniff');
        $origins = pc_config()['allowed_origins'] ?? [];
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if ($origin !== '' && (in_array($origin, (array) $origins, true) || in_array('*', (array) $origins, true))) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Headers: Content-Type');
            header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
        }
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function pc_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function pc_action(): string
{
    $fromQuery = isset($_GET['action']) ? (string) $_GET['action'] : '';
    if ($fromQuery !== '') {
        return $fromQuery;
    }
    $body = pc_input();
    return isset($body['action']) ? (string) $body['action'] : 'status';
}

function pc_data_dir(): string
{
    $config = pc_config();
    $dir = $config['data_dir'] ?? (__DIR__ . '/../data');
    if (!is_dir($dir)) {
        @mkdir($dir, 0770, true);
    }
    return rtrim($dir, '/');
}

/**
 * Tiny JSON-file store with an exclusive lock. Used for rewarded-ad sessions.
 */
function pc_store_read(string $name): array
{
    $file = pc_data_dir() . '/' . preg_replace('/[^a-z0-9_-]/i', '', $name) . '.json';
    if (!is_file($file)) {
        return [];
    }
    $raw = @file_get_contents($file);
    $data = $raw ? json_decode($raw, true) : [];
    return is_array($data) ? $data : [];
}

function pc_store_write(string $name, array $data): bool
{
    $file = pc_data_dir() . '/' . preg_replace('/[^a-z0-9_-]/i', '', $name) . '.json';
    $handle = @fopen($file, 'c+');
    if ($handle === false) {
        return false;
    }
    $ok = false;
    if (flock($handle, LOCK_EX)) {
        ftruncate($handle, 0);
        rewind($handle);
        $ok = fwrite($handle, json_encode($data, JSON_UNESCAPED_SLASHES)) !== false;
        fflush($handle);
        flock($handle, LOCK_UN);
    }
    fclose($handle);
    @chmod($file, 0660);
    return $ok;
}

function pc_hmac(string $payload, string $secret): string
{
    return hash_hmac('sha256', $payload, $secret);
}
