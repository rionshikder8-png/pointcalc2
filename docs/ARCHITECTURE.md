# Architecture

PointCalc 2.0 is a static, dependency-free single-page application built from classic
scripts and one shared global namespace (`PC`). It loads from a plain file host, needs no
build step, and keeps all state in the browser.

---

## 1. Design goals

1. **One data model.** Every table, statistic, sticker and banner reads the same project
   object, so a single edited result propagates everywhere.
2. **Local-first.** No account, no database, no network required for core features.
3. **Honest optional features.** AI, rewarded ads and premium codes are either really
   working or clearly unavailable — never simulated.
4. **Zero runtime dependencies.** Fonts are bundled; icons are inline SVG; PDF is written
   by hand.
5. **Bilingual by construction.** Every visible string goes through `PC.t()`, including
   canvas-rendered graphics.

---

## 2. Module map

```
index.html
├── assets/css/tokens.css        design tokens (colour, depth, motion, type)
├── assets/css/base.css          reset, background stage, app shell, rail
├── assets/css/components.css    glass panels, controls, tables, modals, toasts
├── assets/css/views.css         per-view layouts (studio, chat, editor…)
├── assets/css/responsive.css    tablet/mobile shells, print rules
│
├── core/util.js                 ids, escaping, maths, similarity, image intake
├── core/db.js                   IndexedDB (+ localStorage fallback)
├── core/i18n.js                 EN/BN dictionary, interpolation, numerals
├── core/scoring.js              pure calculation engine (UMD, unit tested)
├── core/store.js                state, project CRUD, autosave, imports
├── core/router.js               routes, rail, tab bar, view registry
│
├── ui/icons.js                  60+ inline SVG icons, mounted from data-icon
├── ui/kit.js                    toasts, modals, confirms, prompts, focus trap
├── ui/viewkit.js                shared view builders and field binding
│
├── render/canvas-kit.js         fonts, gradients, fit/wrap text, background art
├── render/stickers.js           parametric vector badges (canvas + SVG)
├── render/table-renderer.js     templates + leaderboard canvas renderer
├── render/design-renderer.js    design documents, presets, data binding, layers
├── render/exporters.js          PNG/JPG, hand-written PDF, CSV, JSON, file intake
│
├── ai/engine.js                 deterministic analysis + intent parsing
├── ai/client.js                 provider status/chat/vision against the PHP proxy
│
├── views/*.js                   one module per screen, registered on the router
└── app.js                       bootstrap, theme/motion, chrome, hash routing
```

Load order matters (classic scripts): `util → db → i18n → scoring → icons → kit →
viewkit → store → router → ai → render → views → app`.

---

## 3. State and data flow

```
user action
   │
   ▼
view handler ──► PC.store.update(mutator)
                   ├── mutates project
                   ├── PC.scoring.computeProject(project)  → cached result
                   ├── debounce 400 ms → PC.db.saveProject (IndexedDB)
                   └── emit('change')
                              │
                              ▼
                     app.js coalesces a render (rAF)
                              │
                              ▼
                     PC.router.render() → view.render(root)
                              │
                              ├── DOM (HTML built from state, escaped)
                              └── canvas (table / design renderers)
```

`store.update(mutator, { render, recompute, save })` lets a view opt out of a full
re-render for keystroke-level edits (result inputs, colour pickers) while still updating
the derived result and autosaving. `app.js` coalesces store-driven and explicit renders
into one animation frame.

Derived state is never stored: standings, statistics, MVP candidates and table rows are
always recomputed from the project.

---

## 4. Scoring engine

`assets/js/core/scoring.js` is pure and testable in Node.

```
entryPoints(config, entry) = {
  placement: config.placement[position - 1] ?? 0,
  killPoints: kills × config.killPoints,
  bonus, penalty,
  total: placement + killPoints + bonus − penalty
}
```

`computeProject(project)`:

1. Aggregates every match result per team (duplicate team entries ignored after the first,
   results pointing at deleted teams dropped, negative values clamped).
2. Sorts with `tieCompare` over `config.tieBreakers` (total points always first).
3. Assigns competition ranks — equal on every criterion shares a rank (`1, 1, 3`).
4. Computes `previousRank` by re-aggregating **without the most recent completed match**,
   so movement arrows have a real, explainable baseline.
5. Builds per-match summaries and tournament statistics (best team, top kills, most
   consistent by lowest positional standard deviation, averages, highest match score).

`explainRank(result, teamId)` walks the tie-break chain and names the criterion that
decided the position. `validateProject` reports duplicate positions, duplicate team
entries, orphan results and negative values.

---

## 5. Rendering pipeline

### Tables

`table-renderer.render(ctx, opts)` draws at the logical canvas size:

1. background (gradient + accent glows + optional grid/diagonals + watermark),
2. brand header (logo, tournament name, subtitle, organizer credit, accent rule),
3. heading + accent underline,
4. column header row,
5. rows with badge, logo, fitted team name, right-aligned tabular numbers,
6. footer line.

Row height derives from available height ÷ row count, clamped; text is fitted by
measuring and shrinking, with ellipsis as the last resort. Templates only change tokens
(colours, radii, header/row/badge style), so adding one is a data change.

### Designs (banners, MVP, graphics)

A design document is `{ width, height, background, elements[] }` where elements are
`text | image | shape | sticker | table` with box geometry, rotation, opacity, lock and
visibility. `design.render()` resolves images, paints the background, then draws each
visible element with its transform applied.

Text supports bindings (`champion`, `top2.name`, `mvp.kills`, `standings.5`, `org.*`,
`project.*`, `match.*`, `stats.*`) resolved from live data at paint time.

### Export

- PNG/JPG: `canvas.toBlob` on a rescaled copy (1×–4×); JPG gets a solid background.
- PDF: a hand-written PDF 1.4 file — catalog, pages, one A4 landscape page, an image
  XObject with `DCTDecode` (the JPEG produced by the canvas) and a correct xref table.
  Validated in tests with a real PDF parser (1 page, A4 media box, embedded image).
- CSV: UTF-8 with BOM so Excel opens Bangla names correctly.
- JSON: project or versioned backup payload.

---

## 6. Internationalisation

`core/i18n.js` holds flat key → string tables for `en` and `bn`, with `{placeholder}`
interpolation and optional Bangla numerals. `PC.t()` is the only accessor.

- `data-i18n`, `data-i18n-aria`, `data-i18n-placeholder`, `data-i18n-title` translate
  static markup.
- Views build HTML with `PC.escapeHtml(PC.t('key', vars))`.
- Switching language updates `<html lang>`, CSS variables (Bangla font stack and slightly
  larger base size), re-applies static translations and re-renders the active view.
- Canvas renderers use the same `PC.t()` strings and the bundled Hind Siliguri font, so
  graphics are bilingual too.
- `tests/audit.mjs` fails if any key is missing in either language, or if any used icon
  name is unknown.

---

## 7. Storage and integrity

- `core/db.js` wraps IndexedDB (`projects`, `kv`) with a Promise API and a localStorage
  fallback when IndexedDB is unavailable.
- Autosave is debounced; the top bar reflects `saved / saving / error`.
- `normalizeProject()` is the single gate for anything entering state — new projects,
  loaded projects and imported JSON. It rebuilds ids, clamps numbers, drops orphan results,
  de-duplicates entries and sanitises prototype keys.
- Images pass through `readImageFile()`: MIME allow-list, size limit, decode check,
  dimension limits and downscaling before storage.

---

## 8. Security posture

| Risk | Mitigation |
| --- | --- |
| XSS via names, notes, imported JSON | All interpolated text goes through `escapeHtml`; imported objects are sanitised; no `innerHTML` with raw user data |
| Prototype pollution | `__proto__`/`constructor`/`prototype` stripped on import |
| Arbitrary code from backups | JSON is parsed, validated and never evaluated |
| Huge or hostile images | MIME + byte + dimension checks, downscale, SVG kept as data URL |
| API key leakage | Keys only in `server/api/config.php`; client calls a proxy; audit test checks for hardcoded keys |
| Fake premium unlock | Unlock requires a server-verified reward callback or a hashed code |
| Path traversal on the server | Endpoints take no file paths from the client; data files use fixed names |
| Brute-forced codes | `hash_equals` + per-IP rate limit (12/hour) |

---

## 9. Accessibility and motion

- Visible focus rings, focus trapping and Escape handling in modals.
- Semantic buttons, `aria-current` on navigation, `aria-pressed` on toggles,
  `aria-live` regions for toasts, labelled form fields.
- Reduced motion honoured through a user setting and `prefers-reduced-motion`.
- Contrast checked in tests (page heading ≈ 18.9:1 on the app background).

---

## 10. Testing

| Suite | What it covers |
| --- | --- |
| `tests/scoring.test.mjs` (25) | Formula, presets, clamping, ties, competition ranks, movement baseline, duplicates, orphans, MVP candidates, explanations, validation, 12-team/4-match totals |
| `tests/audit.mjs` (2230 checks) | Translation completeness (both languages), icon names, `data-action` wiring, asset existence, script load order, server files, no hardcoded key |
| `tests/browser-smoke.mjs` (37) | Boot without errors, project creation, bulk teams, match entry with live totals, paste parser, standings math, language/theme switching, every route, canvas painting, PNG/PDF generation, graphics layers, MVP render, premium lock honesty, AI honesty, CSV, backup round-trip, reload persistence, mobile tab bar and overflow |
| `tests/interaction.mjs` (34) | Rename/alias/merge, match duplicate/delete, edit propagation, view modes, tie-break reorder, placement edit, all table types, canvas ratios, badge/column/template changes, drag/undo/transparent export, saved designs, MVP category, rewarded-ad honesty, numerals, motion, storage report, logo upload, default branding, export scale, layout overflow on 12 desktop + 11 mobile routes, contrast |

The browser harnesses drive a real Chrome through `puppeteer-core` (dev dependency only).

---

## 11. Extension points

| Want to… | Change |
| --- | --- |
| Add a table template | `render/table-renderer.js` → `TEMPLATES` |
| Add a banner preset | `render/design-renderer.js` → `CATEGORIES` + `makeDoc` + i18n |
| Add a sticker | `render/stickers.js` → `STICKERS` (+ `mvp.*` i18n) |
| Add a scoring rule | `core/scoring.js` (+ tests) |
| Add a screen | `views/new.js` + `router.register` + route entry + i18n |
| Add a language | `core/i18n.js` → new table + `languages` list |
| Change storage | `core/db.js` (same Promise API) |
| Add a payment/subscription | set `PC.store.setEntitlement({token, expiresAt})` from your verified flow |

---

## 12. Known limits

- PDF pages are image-based (print quality, not selectable text).
- Very large tournaments (100+ teams in one table) shrink row text to keep everything on
  one canvas; split the table by group for readability.
- Browser storage is per-browser; there is no cross-device sync by design.
- Premium entitlement is enforced in the client UI after real server verification; a
  determined user can alter localStorage. Server-side export gating would be required for
  hard enforcement.
