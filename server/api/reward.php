<?php
/**
 * PointCalc 2.0 — rewarded-ad verification.
 *
 * The client can NEVER unlock a template by itself. The flow is:
 *   1. client  POST {action:'start'}            -> { session }
 *   2. user    watches the ad with the provider
 *   3. provider (or your relay) calls
 *              GET reward.php?action=callback&session=..&transaction=..&amount=..
 *                  &signature=HMAC_SHA256("session|transaction|amount", secret)
 *   4. client  POST {action:'status', session}  -> { verified: true }  once step 3 happened
 *
 * Without a configured provider the endpoint answers
 * { ok:true, available:false, reason:'not-configured' } and the UI shows an
 * honest unavailable state instead of a fake unlock.
 */

declare(strict_types=1);

require __DIR__ . '/_common.php';

$config = pc_config();
$reward = $config['reward'] ?? [];
$enabled = !empty($reward['enabled']) && !empty($reward['secret']);
$action = pc_action();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    pc_json(['ok' => true]);
}

/* ------------------------------------------------------------- provider callback */
if ($action === 'callback') {
    if (!$enabled) {
        pc_json(['ok' => false, 'error' => 'not-configured'], 403);
    }
    $session = isset($_GET['session']) ? preg_replace('/[^a-z0-9]/i', '', (string) $_GET['session']) : '';
    $transaction = isset($_GET['transaction']) ? preg_replace('/[^a-z0-9_-]/i', '', (string) $_GET['transaction']) : '';
    $amount = isset($_GET['amount']) ? (int) $_GET['amount'] : 0;
    $signature = isset($_GET['signature']) ? (string) $_GET['signature'] : '';
    if ($session === '' || $signature === '') {
        pc_json(['ok' => false, 'error' => 'missing-params'], 400);
    }
    $expected = pc_hmac($session . '|' . $transaction . '|' . $amount, (string) $reward['secret']);
    if (!hash_equals($expected, $signature)) {
        pc_json(['ok' => false, 'error' => 'bad-signature'], 403);
    }

    $sessions = pc_store_read('rewards');
    if (!isset($sessions[$session])) {
        pc_json(['ok' => false, 'error' => 'unknown-session'], 404);
    }
    $minSeconds = (int) ($reward['min_seconds'] ?? 5);
    if (time() - (int) $sessions[$session]['created'] < $minSeconds) {
        pc_json(['ok' => false, 'error' => 'too-fast'], 429);
    }
    $sessions[$session]['verified'] = true;
    $sessions[$session]['verified_at'] = time();
    $sessions[$session]['transaction'] = $transaction;
    $sessions[$session]['amount'] = $amount;
    pc_store_write('rewards', $sessions);
    pc_json(['ok' => true, 'verified' => true]);
}

/* ------------------------------------------------------------------- start */
if ($action === 'start') {
    if (!$enabled) {
        pc_json(['ok' => true, 'available' => false, 'reason' => 'not-configured']);
    }
    $body = pc_input();
    $templateId = isset($body['templateId']) ? preg_replace('/[^a-z0-9_-]/i', '', (string) $body['templateId']) : '';
    $session = bin2hex(random_bytes(16));

    $sessions = pc_store_read('rewards');
    // keep the file small: drop sessions older than a day
    $cutoff = time() - 86400;
    foreach ($sessions as $key => $row) {
        if (($row['created'] ?? 0) < $cutoff) {
            unset($sessions[$key]);
        }
    }
    $sessions[$session] = [
        'created'    => time(),
        'template'   => $templateId,
        'verified'   => false,
    ];
    if (!pc_store_write('rewards', $sessions)) {
        pc_json(['ok' => true, 'available' => false, 'reason' => 'storage-unavailable']);
    }

    pc_json([
        'ok'         => true,
        'available'  => true,
        'session'    => $session,
        'url'        => (string) ($reward['ad_url'] ?? ''),
        'minSeconds' => (int) ($reward['min_seconds'] ?? 5),
    ]);
}

/* ------------------------------------------------------------------ status */
if ($action === 'status') {
    if (!$enabled) {
        pc_json(['ok' => true, 'available' => false, 'reason' => 'not-configured', 'verified' => false, 'pending' => false]);
    }
    $body = pc_input();
    $session = isset($body['session']) ? preg_replace('/[^a-z0-9]/i', '', (string) $body['session']) : '';
    if ($session === '') {
        pc_json(['ok' => false, 'error' => 'missing-session']);
    }
    $sessions = pc_store_read('rewards');
    if (!isset($sessions[$session])) {
        pc_json(['ok' => true, 'verified' => false, 'pending' => false, 'error' => 'unknown-session']);
    }
    $row = $sessions[$session];
    $expired = (time() - (int) $row['created']) > 900; // 15 minutes to finish the ad
    pc_json([
        'ok'       => true,
        'verified' => !empty($row['verified']),
        'pending'  => empty($row['verified']) && !$expired,
        'ttlHours' => (int) ($reward['ttl_hours'] ?? 24),
    ]);
}

pc_json(['ok' => false, 'error' => 'unknown-action']);
