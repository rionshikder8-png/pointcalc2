/**
 * PointCalc 2.0 — interaction & layout QA in headless Chrome.
 * Run: node tests/interaction.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const PORT = 4174;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = path.join(ROOT, 'tests', 'screenshots');
const TMP = path.join(ROOT, 'tests', 'tmp');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      const filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      fs.readFile(filePath, (err, data) => {
        if (err) { res.writeHead(404).end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

async function run() {
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.mkdirSync(TMP, { recursive: true });
  const logoPath = path.join(TMP, 'logo.png');
  fs.writeFileSync(logoPath, Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAP0lEQVR42u3OMQEAAAgDoC251a3gLwSgOXLV' +
    'kiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkqRPCzZ4AAHq0n0kAAAAAElFTkSuQmCC', 'base64'));

  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(BASE + '/index.html', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#app:not([hidden])');
  await sleep(500);

  // start from a clean local state
  await page.evaluate(async () => {
    await PC.db.clearAll();
    await PC.store.refreshProjectList();
    await PC.store.loadSample();
  });
  await sleep(900);

  const seeded = await page.evaluate(() => ({
    teams: PC.store.project.teams.length,
    matches: PC.store.project.matches.length,
    rows: PC.store.result.rows.length,
    top: PC.store.result.rows[0].name
  }));
  check('sample tournament seeds real data', seeded.teams === 8 && seeded.matches === 3 && seeded.rows === 8, JSON.stringify(seeded));

  /* ------------------------------- teams --------------------------------- */
  await page.evaluate(() => PC.router.go('teams'));
  await sleep(400);
  await page.evaluate(() => {
    document.querySelectorAll('[data-team-id]')[0].querySelector('[data-action="team-edit"]').click();
  });
  await page.waitForSelector('.modal input');
  await page.evaluate(() => {
    const input = document.querySelector('.modal input');
    input.value = 'NIGHTFALL PRIME';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('.modal__foot .btn--primary').click();
  });
  await sleep(500);
  const renamed = await page.evaluate(() => PC.store.project.teams[0].name);
  check('team rename works and keeps identity', renamed === 'NIGHTFALL PRIME', renamed);

  await page.evaluate(() => {
    document.querySelectorAll('[data-team-id]')[1].querySelector('[data-action="team-alias"]').click();
  });
  await page.waitForSelector('.modal input');
  await page.evaluate(() => {
    const input = document.querySelector('.modal input');
    input.value = 'DARKX FF';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('.modal__foot .btn--primary').click();
  });
  await sleep(400);
  const alias = await page.evaluate(() => PC.store.project.teams[1].aliases);
  check('team alternate spelling can be added', alias.includes('DARKX FF'), JSON.stringify(alias));

  // matching assistant: an unmatched name arrives from a pasted result
  await page.evaluate(() => {
    PC.store.update((p) => {
      p.meta.unmatchedNames = [{ name: 'NIGHT FALL PRIM', matchId: p.matches[0].id }];
    });
    PC.router.render();
  });
  await sleep(400);
  const suggestion = await page.evaluate(() => document.querySelectorAll('.suggest-card').length);
  check('matching assistant proposes similar names', suggestion > 0, `suggestions=${suggestion}`);

  /* ------------------------------ matches -------------------------------- */
  await page.evaluate(() => PC.router.go('matches'));
  await sleep(400);
  await page.evaluate(() => document.querySelector('[data-action="duplicate-match"]').click());
  await sleep(400);
  const dupCount = await page.evaluate(() => PC.store.project.matches.length);
  check('match duplication works', dupCount === 4, `matches=${dupCount}`);

  await page.evaluate(() => document.querySelector('[data-action="delete-match"]').click());
  await page.waitForSelector('.modal');
  await page.evaluate(() => [...document.querySelectorAll('.modal__foot .btn')].find((b) => b.classList.contains('btn--danger')).click());
  await sleep(400);
  const afterDelete = await page.evaluate(() => PC.store.project.matches.length);
  check('match deletion works', afterDelete === 3, `matches=${afterDelete}`);

  await page.evaluate(() => {
    const row = document.querySelector('#resultGrid [data-team]');
    const kills = row.querySelector('[data-field="kills"]');
    kills.value = 25;
    kills.dispatchEvent(new Event('input', { bubbles: true }));
    kills.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(500);
  const edited = await page.evaluate(() => {
    const teamId = document.querySelector('#resultGrid [data-team]').getAttribute('data-team');
    const row = PC.store.result.rows.find((r) => r.teamId === teamId);
    const entry = PC.store.project.matches[0].results.find((r) => r.teamId === teamId);
    return { kills: entry.kills, total: row.total, matchPoints: row.matchPoints[PC.store.project.matches[0].id] };
  });
  check('edited kills flow into overall standings', edited.kills === 25 && edited.matchPoints === 25 + 12 + 2, JSON.stringify(edited));

  /* ----------------------------- standings ------------------------------- */
  await page.evaluate(() => PC.router.go('standings'));
  await sleep(500);
  await page.evaluate(() => document.querySelector('[data-action="view-mode"][data-mode="match"]').click());
  await sleep(400);
  const matchView = await page.evaluate(() => document.querySelectorAll('.data-table tbody tr').length);
  check('per-match standings view renders', matchView === 8, `rows=${matchView}`);

  await page.evaluate(() => document.querySelector('[data-action="view-mode"][data-mode="overall"]').click());
  await sleep(400);

  const tieReorder = await page.evaluate(() => {
    const before = PC.store.project.scoring.tieBreakers.slice();
    document.querySelector('[data-action="tie-down"][data-key="kills"]').click();
    return { before, after: PC.store.project.scoring.tieBreakers };
  });
  check('tie-breaker priority can be reordered', tieReorder.after[1] !== tieReorder.before[1], JSON.stringify(tieReorder.after));

  const placementEdit = await page.evaluate(() => {
    const input = document.querySelector('[data-placement="0"]');
    input.value = '15';
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return PC.store.project.scoring.placement[0];
  });
  check('placement points are editable', placementEdit === 15, String(placementEdit));
  await page.evaluate(() => {
    const input = document.querySelector('[data-placement="0"]');
    input.value = '12';
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(300);

  /* ---------------------------- table studio ----------------------------- */
  await page.evaluate(() => PC.router.go('tables'));
  await sleep(900);
  for (const type of ['top3', 'top5', 'single', 'multi', 'group', 'qualify', 'eliminate', 'custom', 'final', 'overall']) {
    await page.evaluate((value) => {
      const select = document.querySelector('[data-design="type"]');
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }, type);
    await sleep(320);
  }
  const typeErrors = errors.length;
  check('every table type renders without errors', typeErrors === 0, errors.slice(0, 2).join(' | '));

  await page.evaluate(() => {
    const select = document.querySelector('[data-design="size"]');
    select.value = 'portrait';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(700);
  const portrait = await page.evaluate(() => {
    const c = document.querySelector('#tableCanvas');
    return { w: c.width, h: c.height };
  });
  check('canvas size follows the chosen aspect', portrait.w === 1080 && portrait.h === 1350, JSON.stringify(portrait));

  await page.evaluate(() => {
    const select = document.querySelector('[data-design="badgeStyle"]');
    select.value = 'square';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(600);
  const badge = await page.evaluate(() => PC.store.project.design.badgeStyle);
  check('position badge style can be changed', badge === 'square', badge);

  await page.evaluate(() => {
    const toggle = document.querySelector('[data-col-visible="kills"]');
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(500);
  const colHidden = await page.evaluate(() => PC.store.project.design.columns.find((c) => c.key === 'kills').visible);
  check('columns can be hidden', colHidden === false, String(colHidden));

  await page.evaluate(() => {
    const tpl = document.querySelector('[data-template="neon-grid"]');
    tpl.click();
  });
  await sleep(700);
  const tplApplied = await page.evaluate(() => PC.store.project.design.templateId);
  check('free template applies to the table', tplApplied === 'neon-grid', tplApplied);

  await page.screenshot({ path: path.join(SHOTS, '11-table-neon.png') });

  /* ---------------------------- graphics studio -------------------------- */
  await page.evaluate(() => PC.router.go('graphics'));
  await sleep(900);

  const before = await page.evaluate(() => PC.store.project.meta.graphicsDoc.elements.length);
  await page.evaluate(() => document.querySelector('[data-action="add-shape"]').click());
  await sleep(400);
  await page.evaluate(() => document.querySelector('[data-action="add-table"]').click());
  await sleep(600);
  const after = await page.evaluate(() => PC.store.project.meta.graphicsDoc.elements.length);
  check('graphics studio adds shape and leaderboard layers', after === before + 2, `${before} → ${after}`);

  // drag the selected layer on the canvas
  const dragResult = await page.evaluate(() => {
    const doc = PC.store.project.meta.graphicsDoc;
    const el = doc.elements[doc.elements.length - 1];
    return { id: el.id, x: el.x, y: el.y };
  });
  const canvasBox = await page.evaluate(() => {
    const rect = document.querySelector('#gfxCanvas').getBoundingClientRect();
    const doc = PC.store.project.meta.graphicsDoc;
    const el = doc.elements[doc.elements.length - 1];
    return {
      left: rect.left, top: rect.top, width: rect.width, height: rect.height,
      docW: doc.width, docH: doc.height,
      cx: el.x + el.w / 2, cy: el.y + el.h / 2
    };
  });
  const toScreen = (x, y) => ({
    x: canvasBox.left + (x / canvasBox.docW) * canvasBox.width,
    y: canvasBox.top + (y / canvasBox.docH) * canvasBox.height
  });
  const start = toScreen(canvasBox.cx, canvasBox.cy);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + 40, { steps: 8 });
  await page.mouse.up();
  await sleep(400);
  const moved = await page.evaluate((id) => {
    const el = PC.store.project.meta.graphicsDoc.elements.find((x) => x.id === id);
    return { x: el.x, y: el.y };
  }, dragResult.id);
  check('drag moves the selected layer', Math.abs(moved.x - dragResult.x) > 20, `${dragResult.x} → ${moved.x}`);

  await page.evaluate(() => document.querySelector('[data-action="undo"]').click());
  await sleep(400);
  const undone = await page.evaluate((id) => {
    const el = PC.store.project.meta.graphicsDoc.elements.find((x) => x.id === id);
    return el ? { x: el.x } : null;
  }, dragResult.id);
  check('undo restores the previous position', undone && Math.abs(undone.x - dragResult.x) < 4, JSON.stringify(undone));

  await page.evaluate(() => {
    const toggle = document.querySelector('[data-doc-toggle="transparent"]');
    toggle.checked = true;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(600);
  const transparentPixel = await page.evaluate(() => {
    const canvas = document.querySelector('#gfxCanvas');
    const data = canvas.getContext('2d').getImageData(2, 2, 1, 1).data;
    return data[3];
  });
  check('transparent background leaves alpha at 0', transparentPixel === 0, `alpha=${transparentPixel}`);
  await page.evaluate(() => {
    const toggle = document.querySelector('[data-doc-toggle="transparent"]');
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change', { bubbles: true }));
  });

  await page.evaluate(() => document.querySelector('[data-action="save-design"]').click());
  await page.waitForSelector('.modal input');
  await page.evaluate(() => {
    const input = document.querySelector('.modal input');
    input.value = 'QA Design';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('.modal__foot .btn--primary').click();
  });
  await sleep(500);
  const saved = await page.evaluate(() => PC.store.project.designs.map((d) => d.name));
  check('design can be saved and listed', saved.includes('QA Design'), JSON.stringify(saved));
  await page.screenshot({ path: path.join(SHOTS, '12-graphics-layers.png') });

  /* -------------------------------- MVP ---------------------------------- */
  await page.evaluate(() => PC.router.go('mvp'));
  await sleep(800);
  await page.evaluate(() => {
    const select = document.querySelector('[data-mvp="category"]');
    select.value = 'booyah';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(700);
  const booyah = await page.evaluate(() => PC.store.project.meta.mvp.category);
  check('MVP category switching works', booyah === 'booyah', booyah);
  await page.screenshot({ path: path.join(SHOTS, '13-mvp-booyah.png') });

  /* ------------------------------ templates ------------------------------ */
  await page.evaluate(() => PC.router.go('templates'));
  await sleep(900);
  await page.evaluate(() => {
    const locked = [...document.querySelectorAll('[data-banner-tpl]')].find((el) => el.querySelector('.tpl-tile__lock'));
    locked.click();
  });
  await page.waitForSelector('.modal');
  await page.evaluate(() => document.querySelector('[data-role="ad"]').click());
  await sleep(900);
  const adText = await page.evaluate(() => document.querySelector('[data-role="ad-text"]').textContent);
  check('rewarded ad reports the unconfigured provider honestly', /no rewarded ad provider|not available|not configured|উপলব্ধ/i.test(adText), adText.slice(0, 90));
  const unlockState = await page.evaluate(() => Object.keys(PC.store.getUnlocks()).length);
  check('no unlock was granted by clicking the ad button', unlockState === 0, `unlocks=${unlockState}`);
  await page.evaluate(() => document.querySelector('.modal__close').click());
  await sleep(300);

  /* ------------------------------ settings ------------------------------- */
  await page.evaluate(() => PC.router.go('settings'));
  await sleep(500);
  await page.evaluate(() => document.querySelector('[data-numerals="bn"]').click());
  await sleep(400);
  const latinNumerals = await page.evaluate(() => PC.i18n.num(1234));
  check('Latin numerals are kept while the UI is English', latinNumerals === '1234', latinNumerals);
  await page.evaluate(() => { PC.store.setPref('lang', 'bn'); PC.i18n.setLang('bn'); PC.router.render(); });
  await sleep(500);
  const bnNumerals = await page.evaluate(() => PC.i18n.num(1234));
  check('Bangla numerals render in Bangla UI', bnNumerals === '১২৩৪', bnNumerals);
  await page.evaluate(() => { PC.store.setPref('lang', 'en'); PC.i18n.setLang('en'); PC.store.setPref('banglaNumerals', false); PC.i18n.setBanglaNumerals(false); PC.router.render(); });
  await sleep(400);
  await page.evaluate(() => document.querySelector('[data-section="appearance"]').click());
  await sleep(400);
  await page.evaluate(() => document.querySelector('[data-motion="reduced"]').click());
  await sleep(300);
  const motion = await page.evaluate(() => document.documentElement.getAttribute('data-motion'));
  check('reduced motion setting applies', motion === 'reduced', motion);
  await page.evaluate(() => document.querySelector('[data-motion="full"]').click());
  await sleep(300);
  await page.evaluate(() => document.querySelector('[data-section="data"]').click());
  await sleep(500);
  const storageChip = await page.evaluate(() => document.querySelector('#storageUsed').textContent);
  check('storage usage is reported', storageUsedValid(storageChip), storageChip);
  function storageUsedValid(text) { return /\d/.test(text) || text === '—'; }
  await page.screenshot({ path: path.join(SHOTS, '14-settings.png') });

  /* ---------------------------- organization ----------------------------- */
  await page.evaluate(() => PC.router.go('organization'));
  await sleep(500);
  const fileChooserPromise = page.waitForFileChooser();
  await page.evaluate(() => document.querySelector('[data-action="upload-logo"]').click());
  const fileChooser = await fileChooserPromise;
  await fileChooser.accept([logoPath]);
  await sleep(900);
  const logoSet = await page.evaluate(() => (PC.store.project.org.logo || '').slice(0, 22));
  check('organization logo upload stores an image', logoSet.startsWith('data:image/'), logoSet);

  const orgSaved = await page.evaluate(() => {
    document.querySelector('[data-action="save-default"]').click();
    return PC.store.prefs.defaultOrg && PC.store.prefs.defaultOrg.name;
  });
  check('default branding is stored for new tournaments', orgSaved === 'NOVA ESPORTS', String(orgSaved));
  await page.screenshot({ path: path.join(SHOTS, '15-organization.png') });

  /* ------------------------------- export -------------------------------- */
  await page.evaluate(() => PC.router.go('export'));
  await sleep(500);
  await page.evaluate(() => document.querySelector('[data-scale="3"]').click());
  await sleep(300);
  const scale = await page.evaluate(() => PC.store.prefs.exportScale);
  check('export scale preference applies', Number(scale) === 3, String(scale));
  await page.screenshot({ path: path.join(SHOTS, '16-export.png') });

  /* ------------------------------ layout audit --------------------------- */
  async function auditLayout(label) {
    return page.evaluate((label) => {
      const issues = [];
      const allowed = ['.table-wrap', '.rail', '.segmented', '.match-list', '.chat__log', '.gfx-panel', 'textarea', '.scroll-x', '.score-grid', '.modal__body', '.template-strip', '.tpl-grid', '.sticker-grid', '.column-list', '.chat__form', '.settings-nav'];
      const isAllowed = (el) => allowed.some((sel) => el.closest(sel));
      document.querySelectorAll('#view *').forEach((el) => {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return;
        if (el.scrollWidth - el.clientWidth > 3 && !isAllowed(el) && style.overflowX === 'visible') {
          issues.push(`${label}: ${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} overflows by ${el.scrollWidth - el.clientWidth}px`);
        }
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.right > window.innerWidth + 2 && !isAllowed(el)) {
          issues.push(`${label}: ${el.tagName.toLowerCase()} extends past the viewport (${Math.round(rect.right - window.innerWidth)}px)`);
        }
      });
      const small = [...document.querySelectorAll('#view .text-xs, #view .field__hint, #view .stat__label')]
        .filter((el) => el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 10).length;
      if (small) issues.push(`${label}: ${small} text nodes under 10px`);
      return issues.slice(0, 6);
    }, label);
  }

  const layoutIssues = [];
  for (const route of ['workspace', 'teams', 'matches', 'standings', 'tables', 'graphics', 'mvp', 'templates', 'ai', 'export', 'settings', 'organization']) {
    await page.evaluate((r) => PC.router.go(r), route);
    await sleep(420);
    layoutIssues.push(...await auditLayout('desktop:' + route));
  }
  check('no layout overflow on desktop routes', layoutIssues.length === 0, layoutIssues.slice(0, 4).join(' ; '));

  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const mobileIssues = [];
  for (const route of ['workspace', 'teams', 'matches', 'standings', 'tables', 'graphics', 'mvp', 'templates', 'ai', 'export', 'settings']) {
    await page.evaluate((r) => PC.router.go(r), route);
    await sleep(420);
    mobileIssues.push(...await auditLayout('mobile:' + route));
  }
  check('no layout overflow on mobile routes', mobileIssues.length === 0, mobileIssues.slice(0, 4).join(' ; '));

  // contrast spot check on the primary text colour
  const contrast = await page.evaluate(() => {
    function lum(rgb) {
      const parts = rgb.match(/\d+/g).slice(0, 3).map(Number).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
    }
    const title = document.querySelector('.page-title');
    const bg = getComputedStyle(document.body).backgroundColor;
    const fg = getComputedStyle(title).color;
    const l1 = lum(fg), l2 = lum(bg);
    return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
  });
  check('heading contrast is readable (>= 4.5:1)', contrast >= 4.5, `${contrast}:1`);

  await page.screenshot({ path: path.join(SHOTS, '17-mobile-settings.png') });

  check('no runtime errors during interactions', errors.length === 0, errors.slice(0, 3).join(' | '));

  await browser.close();
  server.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} interaction checks passed`);
  if (failed.length) {
    failed.forEach((f) => console.log(' - ' + f.name + (f.detail ? ' :: ' + f.detail : '')));
    process.exit(1);
  }
}

run().catch((err) => { console.error('Harness error', err); process.exit(2); });
