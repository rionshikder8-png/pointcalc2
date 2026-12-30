<?php
/**
 * PointCalc 2.0 — server configuration TEMPLATE.
 *
 * Copy this file to `config.php` in the same folder and fill in your values.
 * `config.php` must never be committed to a public repository and must not be
 * readable from the browser (see .htaccess in this folder).
 *
 * The browser never receives any of these values. The AI key, the reward
 * signing secret and the premium token secret stay on the server.
 */

return [
    // ---------------------------------------------------------------- AI ----
    // Any OpenAI-compatible chat-completions endpoint works.
    'ai' => [
        'enabled'   => false,                                  // set true after filling the key
        'base_url'  => 'https://api.openai.com/v1',            // no trailing slash
        'model'     => 'gpt-4o-mini',
        'api_key'   => '',                                     // server-side only
        'vision'    => false,                                  // true only if the model accepts images
        'timeout'   => 45,
        'max_tokens'=> 800,
    ],

    // ------------------------------------------------------- REWARDED ADS ---
    // PointCalc never unlocks a template from a client click or timer.
    // A provider (or a small relay you control) must call the callback URL
    //   server/api/reward.php?action=callback&session=...&signature=...
    // with an HMAC-SHA256 signature of "session|transaction|amount" using the
    // shared secret below. Only then is the reward marked verified.
    'reward' => [
        'enabled'    => false,
        'secret'     => '',            // long random string, server-side only
        'ttl_hours'  => 24,            // how long an unlock lasts
        'min_seconds'=> 5,             // ignore callbacks faster than this
        'ad_url'     => '',            // optional web ad surface opened for the user
    ],

    // ------------------------------------------------------ PREMIUM CODES ---
    // Store sha256 hashes, never the plain codes.
    // Generate one with:  php -r "echo hash('sha256', 'YOUR-CODE'), PHP_EOL;"
    'premium' => [
        'enabled'    => true,
        'codes'      => [
            // 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        ],
        'secret'     => 'change-this-to-a-long-random-string',
        'ttl_days'   => 365,
    ],

    // ------------------------------------------------------------ GENERAL ---
    // Leave empty to accept the same origin only.
    'allowed_origins' => [],
    'data_dir'        => __DIR__ . '/../data',
];
