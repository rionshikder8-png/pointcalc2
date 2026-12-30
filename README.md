# PointCalc 2.0

An advanced esports tournament table maker, point calculation engine and graphics
studio that runs entirely in the browser. No database, no account, no build step.

**Live app:** <https://rionshikder8-png.github.io/pointcalc2/>
**Repository:** <https://github.com/rionshikder8-png/pointcalc2>

Create a tournament, paste your teams, enter match results, and PointCalc 2.0 keeps a
live leaderboard, generates professional result tables, MVP/award graphics and full
banner designs — in English and বাংলা.

![Generated result table](docs/screenshots/table-studio.jpg)

---

## What is inside

| Module | What it does |
| --- | --- |
| **Tournament Workspace** | Create, open, duplicate, rename, delete tournaments. Automatic local save, JSON backup/restore, sample tournament. |
| **Organization Profile** | Per-tournament branding: organization name, logo, organizer, producer, social links, contact, primary/secondary colours, watermark. Saveable as the default for new tournaments. |
| **Team Management** | Bulk paste (one team per line) with duplicate/blank detection, permanent internal IDs, alternate spellings, team logos, groups, reordering, and a name-matching assistant that never merges without confirmation. |
| **Match Management** | Unlimited matches, custom names, notes, pending/completed status, reordering, duplication, live result entry with instant totals, paste-results parser. |
| **Point Calculation Engine** | `placement + (kills × kill value) + bonus − penalty`, editable placement table, configurable tie-breakers with priority order, scoring presets, per-project storage. |
| **Standings** | Live overall and per-match leaderboards, podium, tournament statistics, position movement, "why is this team ranked here" explanations, CSV export. |
| **Table Studio** | 10 table templates (4 free, 6 premium), 11 table types, column show/hide/reorder/relabel, badge styles, four canvas ratios, PNG/JPG/PDF export. |
| **MVP & Sticker Studio** | Award graphics built from real data (MVP, BOOYAH, champion, runner-up, top fragger, most kills, 1st/2nd/3rd, qualified, eliminated), player photo, manual override, 11 original vector badges. |
| **Graphics Studio** | Layered canvas editor: text, images, shapes, stickers and a live leaderboard element. Drag, resize, rotate, layer order, opacity, lock/hide, undo/redo, saved designs, transparent PNG export. |
| **Template Library** | Free and premium table/banner designs with honest locked states and a server-verified unlock flow (rewarded ad callback or premium code). |
| **AI Assistant** | Local analysis engine that answers questions from real data, plus an optional server-side AI provider for chat, screenshot reading and design briefs. |
| **Export Center** | PNG, JPG, PDF, CSV (standings and matches), JSON project, full backup, social-size presets. |
| **Settings** | English/বাংলা, dark/light/system, reduced motion, Bangla numerals, fonts, export defaults, storage usage, local data management. |

Every leaderboard, statistic and graphic reads from **one** tournament data model, so
editing a single result updates every table and graphic immediately.

---

## Quick start

**Option 1 — just open it**

Open `index.html` in a modern browser. The calculator, tables, graphics and exports all
work from `file://`.

**Option 2 — serve it (recommended)**

```bash
# Python (already installed on most systems)
python3 -m http.server 8080
# then open http://localhost:8080
```

or upload the folder to any static host. See [docs/INSTALL.md](docs/INSTALL.md).

**First run**

1. Workspace → **New tournament** (or **Load sample tournament**).
2. Teams → paste your team list → **Import teams**.
3. Matches → **Add match** → enter positions and kills.
4. Standings → verify the leaderboard.
5. Table Studio → pick a template → **PNG**.
6. Graphics Studio → build banners and MVP graphics.

Full walkthrough: [docs/USER-GUIDE.md](docs/USER-GUIDE.md).

---

## Screenshots

| Standings (English) | Standings (বাংলা) |
| --- | --- |
| ![](docs/screenshots/standings.jpg) | ![](docs/screenshots/standings-bangla.jpg) |

| Graphics Studio | MVP Studio |
| --- | --- |
| ![](docs/screenshots/graphics-studio.jpg) | ![](docs/screenshots/mvp-graphic.jpg) |

| Template Library | Mobile |
| --- | --- |
| ![](docs/screenshots/templates.jpg) | ![](docs/screenshots/mobile-standings.jpg) |

Generated output (straight from the app, no mockups):

| Premium table (top 5, 4:5) | Champion banner | MVP award |
| --- | --- | --- |
| ![](docs/screenshots/table-gold-top5.jpg) | ![](docs/screenshots/champion-banner.jpg) | ![](docs/screenshots/mvp-graphic.jpg) |

---

## Project structure

```
pointcalc2/
├── index.html                  # application shell (classic scripts, no bundler)
├── assets/
│   ├── css/                    # tokens, base, components, views, responsive
│   ├── fonts/                  # Hind Siliguri (bundled, SIL OFL 1.1)
│   ├── img/favicon.svg
│   └── js/
│       ├── core/               # util, db, i18n, scoring engine, store, router
│       ├── ui/                 # icons, kit (modals/toasts), view helpers
│       ├── render/             # canvas kit, stickers, table renderer, design
│       │                       # renderer, exporters (PNG/JPG/PDF/CSV/JSON)
│       ├── ai/                 # local analysis engine + provider client
│       ├── views/              # one module per screen
│       └── app.js              # bootstrap, theme, global chrome
├── server/                     # OPTIONAL PHP endpoints (AI proxy, rewards, codes)
│   ├── api/{ai,reward,premium,_common}.php
│   ├── api/config.example.php
│   └── data/                   # reward sessions (protected)
├── docs/                       # install, user guide, configuration, architecture
└── tests/                      # unit, static audit, browser E2E + screenshots
```

No dependencies are required at runtime. `tests/` uses `puppeteer-core` as a dev-only
dependency for the browser test harness.

---

## Data, storage and privacy

- Projects live in **IndexedDB** on the current browser (localStorage fallback), with
  preferences in localStorage. There is no server database and no account.
- Projects are **not** synced between devices. Use Export → Backup (JSON) to move them.
- Uploaded images are validated, dimension-checked and downscaled before storage.
- Imported JSON is sanitised and never executed.
- The browser never holds an AI key, reward secret or premium secret: those live in
  `server/api/config.php` and are only used by the PHP endpoints.

---

## Configuration (optional server features)

Copy `server/api/config.example.php` → `server/api/config.php` and fill in what you need:

| Feature | Config block | Behaviour when not configured |
| --- | --- | --- |
| AI chat / screenshot OCR | `ai` | UI states "No AI provider configured"; all calculations and local analytics keep working. |
| Rewarded-ad unlock | `reward` | Unlock dialog states that no provider is configured; nothing unlocks. |
| Premium access codes | `premium` | Codes cannot be verified; free templates still work. |

Details, hashes and callback signatures: [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

---

## Honest notes

- **AI is optional and never faked.** Without a provider the assistant answers from a
  deterministic local engine built on your tournament data, and labels it as such.
  Screenshot extraction requires a vision-capable model; otherwise the UI says so.
- **Premium unlocking is verified server-side.** No click or timer unlocks a design.
  Entitlement checks in a browser-only app are ultimately a UX gate; the verification
  itself is real and happens in PHP.
- **PDF export embeds a high-resolution render** of the table/graphic (A4 landscape,
  one page). It is a print-ready image sheet, not a text-searchable document.
- **Bundled fonts** are Hind Siliguri under the SIL Open Font License 1.1; English text
  uses the platform UI font stack (SF Pro / Segoe UI / system sans).

---

## Testing

```bash
node tests/scoring.test.mjs      # 25 unit tests for the calculation engine
node tests/audit.mjs             # 2230 static checks (keys, icons, wiring, assets)
node tests/browser-smoke.mjs     # 37 end-to-end checks in headless Chrome
node tests/interaction.mjs       # 34 interaction + layout checks (desktop & mobile)
```

The browser harnesses need `puppeteer-core` and a local Chrome/Chromium:

```bash
npm install puppeteer-core
# Chrome path is set at the top of each harness (default /usr/bin/google-chrome)
```

All four suites pass on the delivered build. Screenshots produced by the harness are in
`tests/screenshots/`.

---

## Deploying to GitHub Pages (free hosting and URL)

This repository is already published as a GitHub Pages project site, which gives a free
`https://<user>.github.io/pointcalc2/` address with HTTPS.

To do the same for a fork or a fresh copy:

1. Push the contents of this folder to the repository's default branch (`main`) with
   `index.html` at the root.
2. Repository → **Settings → Pages** → *Source: Deploy from a branch* → branch `main`,
   folder `/ (root)` → **Save**.
3. Wait for the first build (about a minute), then open
   `https://<user>.github.io/<repo>/`.

The `.nojekyll` file in the root stops Jekyll from processing the static assets.

**What Pages cannot do:** it serves static files only, so the optional PHP endpoints in
`server/api/` (AI proxy, rewarded-ad verification, premium codes) are not executed there.
On Pages those three features show their honest "not configured" states, while every
calculator, table, graphic, export and storage feature works normally. To enable them,
host `server/api/` on any PHP host and point the app at it:

```js
// browser console, once — stored in this browser's preferences
PC.store.setPref('serverBase', 'https://your-php-host.example/pointcalc2/server/');
```

### Custom domain

A custom domain is not free: buy one from any registrar and add it under
**Settings → Pages → Custom domain** (this writes a `CNAME` file). GitHub then serves the
same site over HTTPS on your domain. The free `github.io` address keeps working.

---

## Browser support

Chrome/Edge 111+, Safari 16.4+, Firefox 121+ (desktop and mobile). Requires IndexedDB,
Canvas 2D, CSS backdrop-filter and ES2020. Reduced-motion preferences are respected.

---

## Version

2.0.0 — see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module map.
