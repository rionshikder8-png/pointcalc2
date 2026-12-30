<?php
/**
 * PointCalc 2.0 — AI proxy.
 *
 * The browser calls this file. The API key lives in config.php and never
 * reaches the client. If AI is not configured the endpoint says so honestly;
 * every calculation in the application keeps working without it.
 *
 * Actions
 *   GET  ?action=status   -> { ok, configured, model, vision, provider }
 *   POST {action:chat}    -> { ok, text }
 *   POST {action:vision}  -> { ok, text }   (JSON array expected in the text)
 */

declare(strict_types=1);

require __DIR__ . '/_common.php';

$config = pc_config();
$ai = $config['ai'] ?? [];
$enabled = !empty($ai['enabled']) && !empty($ai['api_key']) && !empty($ai['base_url']);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    pc_json(['ok' => true]);
}

$action = pc_action();

if ($action === 'status') {
    pc_json([
        'ok'         => true,
        'configured' => $enabled,
        'vision'     => $enabled && !empty($ai['vision']),
        'model'      => $enabled ? (string) $ai['model'] : '',
        'provider'   => $enabled ? 'openai-compatible' : '',
    ]);
}

if (!$enabled) {
    pc_json(['ok' => false, 'error' => 'not-configured'], 200);
}

$body = pc_input();

function pc_ai_call(array $ai, array $messages, int $maxTokens): array
{
    $payload = [
        'model'       => $ai['model'],
        'messages'    => $messages,
        'max_tokens'  => $maxTokens,
        'temperature' => 0.3,
    ];
    $url = rtrim((string) $ai['base_url'], '/') . '/chat/completions';

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $ai['api_key'],
        ],
        CURLOPT_POSTFIELDS     => json_encode($payload),
        CURLOPT_TIMEOUT        => (int) ($ai['timeout'] ?? 45),
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $response = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);

    if ($response === false) {
        return ['ok' => false, 'error' => 'provider-unreachable', 'detail' => $error];
    }
    $decoded = json_decode((string) $response, true);
    if (!is_array($decoded)) {
        return ['ok' => false, 'error' => 'provider-invalid-response'];
    }
    if ($status >= 400) {
        $message = $decoded['error']['message'] ?? ('HTTP ' . $status);
        return ['ok' => false, 'error' => 'provider-error', 'detail' => $message];
    }
    $text = $decoded['choices'][0]['message']['content'] ?? '';
    if (!is_string($text) || trim($text) === '') {
        return ['ok' => false, 'error' => 'empty-response'];
    }
    return ['ok' => true, 'text' => $text];
}

if ($action === 'chat') {
    $messages = $body['messages'] ?? [];
    if (!is_array($messages) || !$messages) {
        pc_json(['ok' => false, 'error' => 'no-messages']);
    }
    $clean = [];
    $system = isset($body['system']) && is_string($body['system']) ? mb_substr($body['system'], 0, 6000) : '';
    if ($system !== '') {
        $clean[] = ['role' => 'system', 'content' => $system];
    }
    foreach (array_slice($messages, -12) as $message) {
        if (!is_array($message)) {
            continue;
        }
        $role = ($message['role'] ?? '') === 'assistant' ? 'assistant' : 'user';
        $content = isset($message['content']) && is_string($message['content'])
            ? mb_substr($message['content'], 0, 4000) : '';
        if ($content !== '') {
            $clean[] = ['role' => $role, 'content' => $content];
        }
    }
    if (!$clean) {
        pc_json(['ok' => false, 'error' => 'no-messages']);
    }
    $result = pc_ai_call($ai, $clean, (int) ($ai['max_tokens'] ?? 800));
    pc_json($result);
}

if ($action === 'vision') {
    if (empty($ai['vision'])) {
        pc_json(['ok' => false, 'error' => 'vision-disabled']);
    }
    $image = isset($body['image']) && is_string($body['image']) ? $body['image'] : '';
    if (!preg_match('#^data:image/(png|jpe?g|webp);base64,#i', $image)) {
        pc_json(['ok' => false, 'error' => 'invalid-image']);
    }
    if (strlen($image) > 8 * 1024 * 1024) {
        pc_json(['ok' => false, 'error' => 'image-too-large']);
    }
    $prompt = isset($body['prompt']) && is_string($body['prompt'])
        ? mb_substr($body['prompt'], 0, 1200)
        : 'Extract the result table as JSON.';
    $messages = [[
        'role'    => 'user',
        'content' => [
            ['type' => 'text', 'text' => $prompt],
            ['type' => 'image_url', 'image_url' => ['url' => $image]],
        ],
    ]];
    $result = pc_ai_call($ai, $messages, 1200);
    pc_json($result);
}

pc_json(['ok' => false, 'error' => 'unknown-action']);
