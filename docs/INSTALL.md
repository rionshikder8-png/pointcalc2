# Installation

PointCalc 2.0 is a static web application. Everything except the optional AI proxy,
rewarded-ad verification and premium code check runs in the browser, so installation is
just "put the files somewhere the browser can read them".

---

## 1. Requirements

| Requirement | Notes |
| --- | --- |
| A modern browser | Chrome/Edge 111+, Safari 16.4+, Firefox 121+ |
| A static file host **or** local web server | Apache, Nginx, GitHub Pages, Netlify, cPanel, XAMPP, `python -m http.server` |
| PHP 8.0+ | **Optional.** Only for `server/api/*.php` (AI, rewarded ads, premium codes) |

No MySQL, no Composer, no Node server, no build step, no background workers.

---

## 2. Local use

### 2a. Open the file directly

Double-click `index.html`. All calculators, tables, graphics and exports work.

Two caveats on `file://`:

- Storage behaviour varies by browser. Chrome and Firefox usually allow IndexedDB on
  `file://`; Safari may only allow localStorage. Export a backup if you care about the data.
- Server endpoints (`server/api/*.php`) are unreachable, so AI, rewarded ads and premium
  codes show their honest "not configured" states.

### 2b. Serve locally (recommended)

```bash
cd pointcalc2
python3 -m http.server 8080
```

Open <http://localhost:8080>.

On Windows without Python, either install Python or drop the folder into `htdocs` of an
existing XAMPP/WAMP install and open <http://localhost/pointcalc2/>.

---

## 3. Shared hosting / production

1. Upload the contents of the `pointcalc2` folder to your web root or a subfolder
   (for example `public_html/pointcalc2/`).
2. Keep the folder structure intact — `assets/css`, `assets/js`, `assets/fonts`,
   `assets/img` are referenced by relative paths.
3. Open `https://your-domain/pointcalc2/`.

### Optional PHP endpoints

Only needed for AI, rewarded ads and premium codes:

```bash
cd server/api
cp config.example.php config.php
# edit config.php: API key, reward secret, premium code hashes
```

Check that:

- `server/data/` is writable by PHP (`chmod 770 server/data` on Linux).
- `.htaccess` files were uploaded (they block direct access to `config.php`,
  `_common.php` and `server/data/`). On Nginx, add the equivalent deny rules — see below.
- The site is served over **HTTPS** if you use the AI provider (mixed-content and
  provider policies).

Quick check: open `https://your-domain/pointcalc2/server/api/ai.php?action=status`.
You should see JSON such as:

```json
{"ok":true,"configured":false,"vision":false,"model":"","provider":""}
```

`configured:false` is expected until you fill in `config.php`.

### Nginx equivalents

```nginx
location ~* /pointcalc2/server/(api/(config|_common)\.php|data/) {
    deny all;
    return 403;
}
```

Also make sure `.woff2` is served with `font/woff2` (default in modern Nginx/Apache
configs) and that `.json` is not forced to download.

---

## 4. Subfolder vs. root

All paths inside the application are relative, so both work:

- `https://example.com/` (root)
- `https://example.com/tournaments/pointcalc2/` (subfolder)

The PHP client resolves `server/api/...` relative to the page. If you host the PHP
endpoints on a **different** domain, set the base in the app: Settings → AI provider
(or `PC.store.setPref('serverBase', 'https://api.example.com/pointcalc/')` in the
console) and enable CORS with `allowed_origins` in `config.php`.

---

## 5. Updating

1. Export a backup of each project (Workspace → Export backup) before replacing files.
2. Replace `index.html` and `assets/`.
3. Keep `server/api/config.php` (it is not part of the distributed ZIP).
4. Re-open the app; stored projects are read from IndexedDB and normalised on load.

---

## 6. Uninstalling / clearing data

Settings → Local data → **Delete all local projects**, or clear the site data in your
browser. Removing the folder from the server removes the application but not the
browser-side projects.
