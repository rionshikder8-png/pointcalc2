# Configuration

PointCalc 2.0 works with zero configuration. This document covers the optional server
features (AI, rewarded ads, premium codes) and the data formats you may want to script
against.

---

## 1. Server configuration file

```bash
cd server/api
cp config.example.php config.php
```

`config.php` returns a PHP array. It is blocked from web access by `.htaccess` (Apache)
and must be protected on Nginx as shown in [INSTALL.md](INSTALL.md). It is **not** part of
the distributed ZIP.

```php
return [
  'ai'      => ['enabled' => false, 'base_url' => 'https://api.openai.com/v1',
                'model' => 'gpt-4o-mini', 'api_key' => '', 'vision' => false],
  'reward'  => ['enabled' => false, 'secret' => '', 'ttl_hours' => 24,
                'min_seconds' => 5, 'ad_url' => ''],
  'premium' => ['enabled' => true, 'codes' => [], 'secret' => 'long-random-string',
                'ttl_days' => 365],
  'allowed_origins' => [],
  'data_dir' => __DIR__ . '/../data',
];
```

---

## 2. AI provider

### 2a. Requirements

- Any **OpenAI-compatible** `/chat/completions` endpoint.
- For screenshot reading the model must accept images (`vision => true`).
- HTTPS recommended.

### 2b. Configure

```php
'ai' => [
  'enabled'  => true,
  'base_url' => 'https://api.openai.com/v1',
  'model'    => 'gpt-4o-mini',
  'api_key'  => 'sk-...',
  'vision'   => false,
  'timeout'  => 45,
  'max_tokens' => 800,
],
```

Verify:

```
GET https://your-site/pointcalc2/server/api/ai.php?action=status
{"ok":true,"configured":true,"vision":false,"model":"gpt-4o-mini","provider":"openai-compatible"}
```

In the app: **AI Assistant** → the provider chip turns green. Use **Test connection**.

### 2c. What the browser sends

`POST server/api/ai.php` with JSON:

```json
{ "action": "chat",
  "system": "You are a tournament assistant ... standings ...",
  "messages": [{ "role": "user", "content": "Show the top five teams" }] }
```

Response: `{ "ok": true, "text": "..." }` or `{ "ok": false, "error": "..." }`.

The API key is added server-side. It never appears in `index.html`, `assets/js` or any
response. A static audit test (`tests/audit.mjs`) checks that no key is hardcoded in the
client.

### 2d. Vision / OCR

With `vision => true`, the Screenshot Reader sends:

```json
{ "action": "vision", "image": "data:image/png;base64,...",
  "prompt": "Extract ... JSON array with position, team, kills" }
```

The client parses the JSON out of the reply and shows an **editable confirmation screen**.
Nothing is written to a match until you press Import. If the reply cannot be parsed the UI
reports that nothing was imported.

---

## 3. Rewarded ads

PointCalc never unlocks a premium template from a click, a timer or a client-side flag.
The reward must be confirmed by your ad provider (or a small relay you control) calling
the server.

### 3a. Flow

```
client  POST reward.php {action:'start', templateId}
server  -> {ok:true, available:true, session:'<32 hex>', url:'', minSeconds:5}

user    watches the ad (provider UI or provider web surface)

provider GET reward.php?action=callback
              &session=<session>&transaction=<id>&amount=<n>
              &signature=HMAC_SHA256("session|transaction|amount", secret)

client  POST reward.php {action:'status', session}
server  -> {ok:true, verified:true, ttlHours:24}
client  unlocks the template locally for ttlHours
```

### 3b. Callback signature

```
payload   = session + "|" + transaction + "|" + amount
signature = lowercase hex HMAC-SHA256(payload, reward.secret)
```

PHP example (your relay):

```php
$session = 'abc123';
$transaction = 'TX-9001';
$amount = 1;
$signature = hash_hmac('sha256', $session . '|' . $transaction . '|' . $amount, $SECRET);
$url = "https://your-site/pointcalc2/server/api/reward.php?action=callback"
     . "&session=$session&transaction=$transaction&amount=$amount&signature=$signature";
file_get_contents($url);
```

Node example:

```js
import crypto from 'node:crypto';
const signature = crypto.createHmac('sha256', SECRET)
  .update(`${session}|${transaction}|${amount}`).digest('hex');
```

Sessions are stored in `server/data/rewards.json` (locked file writes), expire after
15 minutes for polling and are pruned after a day. Callbacks faster than `min_seconds`
are rejected, so an instant "ad" cannot unlock anything.

### 3c. When no provider is configured

`start` returns `{ok:true, available:false, reason:'not-configured'}`. The unlock dialog
shows "Rewarded ads are not available" and explains that a provider must be configured.
Nothing unlocks.

---

## 4. Premium access codes

Generate a hash for each code:

```bash
php -r "echo hash('sha256', 'POINTCALC-PRO-2026'), PHP_EOL;"
```

Put the hash (uppercase or lowercase, both accepted) in `config.php`:

```php
'premium' => [
  'enabled' => true,
  'codes'   => ['<sha256 of POINTCALC-PRO-2026>'],
  'secret'  => 'a-long-random-string',
  'ttl_days'=> 365,
],
```

The client sends the code to `premium.php`; the server compares hashes with
`hash_equals`, rate-limits attempts per IP (12/hour) and returns a signed entitlement
token with an expiry. The token is stored locally (`pc2.entitlement`).

**Honesty note:** in a browser-only application the entitlement check is ultimately a UX
gate — a determined user can edit localStorage. The verification itself is real and
server-side, and exports do not phone home. For hard enforcement you would move export
generation to the server.

---

## 5. Project data model

A project (stored in IndexedDB, exported as JSON):

```jsonc
{
  "id": "proj_x1",
  "schema": 2,
  "name": "Weekend Showdown",
  "title": "WEEKEND SHOWDOWN",
  "subtitle": "Season 4 · Grand Final",
  "season": "S4",
  "edition": "Grand Final",
  "type": "battle-royale",
  "createdAt": "2026-12-30T06:00:00.000Z",
  "updatedAt": "2026-12-30T07:10:00.000Z",

  "org": {
    "name": "NOVA ESPORTS", "logo": "data:image/png;base64,...",
    "organizer": "Nova", "producer": "Studio",
    "tournamentName": "WEEKEND SHOWDOWN", "subtitle": "",
    "social": { "facebook": "", "youtube": "", "instagram": "",
                "tiktok": "", "discord": "", "website": "" },
    "contact": { "email": "", "phone": "" },
    "primary": "#2f7cff", "secondary": "#8b5cf6",
    "watermarkText": "NOVA", "watermarkImage": ""
  },

  "scoring": {
    "killPoints": 1,
    "placement": [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0],
    "maxTeams": 12,
    "bonusEnabled": true,
    "penaltyEnabled": true,
    "tieBreakers": ["points", "kills", "placement", "firsts", "seconds"]
  },

  "teams": [
    { "id": "team_a", "name": "NIGHTFALL", "aliases": ["NIGHT FALL"],
      "logo": "", "group": "A" }
  ],

  "matches": [
    { "id": "match_1", "name": "Match 01", "notes": "", "status": "completed",
      "results": [
        { "teamId": "team_a", "position": 1, "kills": 14, "bonus": 2, "penalty": 0 }
      ] }
  ],

  "design": { "templateId": "glass-night", "columns": [], "size": "landscape" },
  "designs": [ { "id": "design_1", "name": "Champion", "doc": { } } ],
  "presets": [ { "id": "preset_1", "name": "League A", "scoring": { } } ],
  "meta": { "selectedMatch": "match_1", "mvp": { }, "aiChat": [] }
}
```

Rules enforced on load and import:

- Unknown teams in a result are dropped; a team may appear once per match.
- Numeric fields are clamped to sane ranges; negative values become 0.
- Missing arrays/objects are created; IDs are generated when absent.
- `__proto__`, `constructor` and `prototype` keys are stripped from imported JSON.

---

## 6. Storage keys

| Key | Store | Contents |
| --- | --- | --- |
| `pointcalc2` / `projects` | IndexedDB | Full project objects |
| `pointcalc2` / `kv` | IndexedDB | Reserved key/value |
| `pc2.prefs` | localStorage | Language, theme, motion, export defaults, default branding |
| `pc2.lang` | localStorage | Selected language |
| `pc2.unlocks` | localStorage | Temporarily unlocked template IDs with expiry |
| `pc2.entitlement` | localStorage | Signed premium token |
| `pc2.lastProject` | localStorage | Last opened project ID |
| `pc2.project.<id>` | localStorage | Fallback project storage when IndexedDB is unavailable |

Clearing site data deletes all of it. Export backups first.

---

## 7. Adding templates

Table templates live in `assets/js/render/table-renderer.js` (`TEMPLATES`). Each entry:

```js
{
  id: 'my-theme', name: 'My Theme', premium: false,
  theme: { bg1, bg2, accent, accent2, text, muted, border, rowBg, rowAlt,
           headerBg, headerText, glow, grid, gridColor, gridStep, diagonal },
  radius: 16, headerStyle: 'gradient', rowStyle: 'glass', badgeStyle: 'medal'
}
```

Banner presets live in `assets/js/render/design-renderer.js` (`makeDoc`). Add a category
to `CATEGORIES`, build elements with `textEl`, `imageEl`, `shapeEl`, `stickerEl`,
`tableEl`, and add the translation keys `graphics.preset.<category>` in
`assets/js/core/i18n.js` (both languages — the audit test enforces this).

Stickers live in `assets/js/render/stickers.js` (`STICKERS` + `PALETTES`). Add an entry,
reuse or add an icon path, and add `mvp.<key>` translations.

---

## 8. Extending the scoring engine

`assets/js/core/scoring.js` is a dependency-free UMD module (works in Node for tests).
`computeProject(project)` returns `{ config, rows, stats, matches, baseline }`.
Rows carry `rank, previousRank, change, tied, played, kills, placement, bonus, penalty,
total, matchPoints, matchPositions, positions, firsts, seconds`.

Add a tie-breaker by extending `TIEBREAKER_KEYS`, `tieCompare` and the label map in
`assets/js/views/standings.js`, then add tests in `tests/scoring.test.mjs`.

---

## 9. Troubleshooting the server endpoints

| Response | Meaning |
| --- | --- |
| `{"ok":false,"error":"not-configured"}` | `config.php` missing or feature disabled |
| `{"ok":false,"error":"provider-unreachable"}` | Outbound HTTPS blocked by the host |
| `{"ok":false,"error":"provider-error"}` | Provider rejected the request (key/model/quota) |
| `{"ok":false,"error":"vision-disabled"}` | `vision => false` while the model supports images |
| `{"ok":true,"available":false}` | Rewarded ads not configured |
| `{"ok":false,"error":"bad-signature"}` | Callback HMAC did not match `reward.secret` |
| `{"ok":false,"error":"too-many-attempts"}` | Premium code rate limit (12/hour/IP) |

All endpoints answer with JSON and HTTP 200 for expected states, so the UI can show a
clear message instead of a network error.
