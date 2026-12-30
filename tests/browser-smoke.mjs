/**
 * PointCalc 2.0 — end-to-end smoke test in headless Chrome.
 * Run: node tests/browser-smoke.mjs
 * Requires puppeteer-core + a local Chrome/Chromium binary.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = path.join(ROOT, 'tests', 'screenshots');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: !!condition, detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      let filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(ROOT)) { res.writeHead(403).end('forbidden'); return; }
      fs.readFile(filePath, (err, data) => {
        if (err) { res.writeHead(404).end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--force-device-scale-factor=1']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });

  const consoleErrors = [];
  const consoleWarns = [];
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') consoleErrors.push(text);
    if (msg.type() === 'warning' || msg.type() === 'warn') consoleWarns.push(text);
  });
  page.on('pageerror', (err) => consoleErrors.push('pageerror: ' + err.message));

  await page.goto(BASE + '/index.html', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#app:not([hidden])', { timeout: 15000 });
  await sleep(600);

  check('application boots without page errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  check('no missing i18n keys on boot', !consoleWarns.some((w) => /missing i18n key/.test(w)),
    consoleWarns.filter((w) => /missing i18n key/.test(w)).slice(0, 6).join(', '));

  // ---------------------------------------------------------------- create project
  await page.evaluate(() => {
    PC.views.workspaceCreate();
  });
  await page.waitForSelector('.modal input[data-path="name"]');
  await page.evaluate(() => {
    const input = document.querySelector('.modal input[data-path="name"]');
    input.value = 'Test Cup';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const title = document.querySelector('.modal input[data-path="title"]');
    title.value = 'TEST CUP';
    title.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('.modal__foot .btn')];
    buttons.find((b) => b.classList.contains('btn--primary')).click();
  });
  await sleep(700);
  const projectInfo = await page.evaluate(() => ({
    id: PC.store.project && PC.store.project.id,
    name: PC.store.project && PC.store.project.name,
    view: PC.router.current()
  }));
  check('tournament creation works', projectInfo.name === 'Test Cup' && !!projectInfo.id, JSON.stringify(projectInfo));
  check('creation lands on team management', projectInfo.view === 'teams');

  // ---------------------------------------------------------------- teams
  await page.evaluate(() => {
    const area = document.querySelector('#bulkTeams');
    area.value = 'NIGHTFALL\nDARK X\nREX ESPORTS\nSHADOW JOD\nRION GAMING\nnightfall\n\nBLAZE X';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-action="import-teams"]').click();
  });
  await sleep(500);
  const teamCount = await page.evaluate(() => PC.store.project.teams.length);
  check('bulk team import de-duplicates', teamCount === 6, `teams=${teamCount}`);

  const bulkStats = await page.evaluate(() => document.querySelector('#bulkStats') ? document.querySelector('#bulkStats').textContent : '');
  check('duplicate feedback shown while typing', bulkStats.length > 0, bulkStats);

  // ---------------------------------------------------------------- matches
  await page.evaluate(() => PC.router.go('matches'));
  await sleep(300);
  await page.evaluate(() => document.querySelector('[data-action="add-match"]').click());
  await sleep(400);
  const matchCount = await page.evaluate(() => PC.store.project.matches.length);
  check('match creation works', matchCount === 1);

  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#resultGrid [data-team]')];
    const values = [
      { position: 1, kills: 14 },
      { position: 2, kills: 11 },
      { position: 3, kills: 9 },
      { position: 4, kills: 8 },
      { position: 5, kills: 7 },
      { position: 6, kills: 6 }
    ];
    rows.forEach((row, i) => {
      const v = values[i];
      const pos = row.querySelector('[data-field="position"]');
      pos.value = v.position;
      pos.dispatchEvent(new Event('input', { bubbles: true }));
      const kills = row.querySelector('[data-field="kills"]');
      kills.value = v.kills;
      kills.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  await sleep(600);
  const firstTotal = await page.evaluate(() => {
    const row = document.querySelector('#resultGrid [data-team]');
    return row ? row.querySelector('[data-total]').textContent : null;
  });
  check('live row total updates (12 + 14 kills)', firstTotal === '26', `total=${firstTotal}`);

  const storedEntry = await page.evaluate(() => {
    const m = PC.store.project.matches[0];
    return m.results.find((r) => r.position === 1) || null;
  });
  check('result persisted in project state', storedEntry && storedEntry.kills === 14, JSON.stringify(storedEntry));

  // paste parser
  await page.evaluate(() => {
    document.querySelector('[data-action="toggle-paste"]').click();
    const area = document.querySelector('#pasteArea');
    area.value = '1 NIGHTFALL 12\n2 DARK X 8\n3 REX ESPORTS 5';
    document.querySelector('[data-action="parse-paste"]').click();
  });
  await page.waitForSelector('.modal .ocr-row');
  const parsedRows = await page.evaluate(() => document.querySelectorAll('.modal .ocr-row').length);
  check('paste parser reads 3 lines', parsedRows === 3, `rows=${parsedRows}`);
  await page.evaluate(() => {
    [...document.querySelectorAll('.modal__foot .btn')].find((b) => b.textContent.includes('Apply') || b.classList.contains('btn--primary')).click();
  });
  await sleep(500);

  // ---------------------------------------------------------------- standings
  await page.evaluate(() => PC.router.go('standings'));
  await sleep(500);
  const standings = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.standings-table tbody tr')];
    return rows.map((row) => ({
      rank: row.querySelector('.badge-pos').textContent.trim(),
      team: row.querySelector('.cell-team__name').textContent.trim(),
      total: row.querySelector('.strong.num, td.num.strong') ? row.querySelector('td.num.strong').textContent.trim() : ''
    }));
  });
  check('standings table renders every team', standings.length === 6, `rows=${standings.length}`);
  const engineTop = await page.evaluate(() => PC.store.result.rows[0].name);
  check('leaderboard ranks by computed points', standings[0] && standings[0].team === engineTop, `${standings[0] && standings[0].team} vs ${engineTop}`);

  await page.screenshot({ path: path.join(SHOTS, '01-standings.png') });

  // explain modal
  await page.evaluate(() => document.querySelector('[data-action="explain"]').click());
  await page.waitForSelector('.modal');
  const explainText = await page.evaluate(() => document.querySelector('.modal__body').textContent.trim());
  check('rank explanation modal explains the criteria', explainText.length > 20, explainText.slice(0, 80));
  await page.evaluate(() => document.querySelector('.modal__close').click());
  await sleep(300);

  // ---------------------------------------------------------------- language + theme
  await page.evaluate(() => document.querySelector('[data-action="toggle-lang"]').click());
  await sleep(400);
  const bnState = await page.evaluate(() => ({
    lang: document.documentElement.getAttribute('lang'),
    title: document.querySelector('.page-title').textContent,
    font: getComputedStyle(document.body).fontFamily
  }));
  check('Bangla switching applies instantly', bnState.lang === 'bn' && /হিন্দ|Hind/.test(bnState.font), JSON.stringify(bnState).slice(0, 120));
  check('Bangla heading renders translated text', /[অ-৺]/.test(bnState.title), bnState.title);

  await page.screenshot({ path: path.join(SHOTS, '02-standings-bangla.png') });

  await page.evaluate(() => document.querySelector('[data-action="toggle-lang"]').click());
  await sleep(300);

  await page.evaluate(() => document.querySelector('[data-action="toggle-theme"]').click());
  await sleep(400);
  const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  check('theme toggle switches appearance', theme === 'light' || theme === 'dark', `theme=${theme}`);
  await page.screenshot({ path: path.join(SHOTS, '03-light-theme.png') });
  await page.evaluate(() => { PC.store.setPref('theme', 'dark'); PC.applyTheme(); });

  // ---------------------------------------------------------------- every route renders
  const routes = await page.evaluate(() => PC.router.routes.map((r) => r.name));
  const routeErrors = [];
  for (const route of routes) {
    const before = consoleErrors.length;
    await page.evaluate((r) => PC.router.go(r), route);
    await sleep(450);
    const info = await page.evaluate(() => {
      const view = document.querySelector('#view .view');
      return { html: view ? view.innerHTML.length : 0, title: document.querySelector('.page-title') ? document.querySelector('.page-title').textContent : '' };
    });
    if (info.html < 200) routeErrors.push(`${route}: empty (${info.html})`);
    if (consoleErrors.length > before) routeErrors.push(`${route}: ${consoleErrors.slice(before).join(' | ')}`);
  }
  check('all navigation routes render content', routeErrors.length === 0, routeErrors.join(' ; '));

  // ---------------------------------------------------------------- table studio canvas
  await page.evaluate(() => PC.router.go('tables'));
  await sleep(900);
  const tableCanvas = await page.evaluate(() => {
    const canvas = document.querySelector('#tableCanvas');
    if (!canvas) return { ok: false };
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let nonBlank = 0;
    for (let i = 0; i < data.length; i += 400) {
      if (data[i] > 12 || data[i + 1] > 12 || data[i + 2] > 12) nonBlank++;
    }
    return { ok: true, nonBlank, width: canvas.width, height: canvas.height };
  });
  check('table studio paints a real graphic', tableCanvas.ok && tableCanvas.nonBlank > 100, JSON.stringify(tableCanvas));
  await page.screenshot({ path: path.join(SHOTS, '04-table-studio.png') });

  const pngSize = await page.evaluate(async () => {
    const canvas = document.querySelector('#tableCanvas');
    const blob = await PC.exporters.canvasToBlob(canvas, 'image/png');
    return blob.size;
  });
  check('PNG export produces a file', pngSize > 5000, `${pngSize} bytes`);

  const pdfHeader = await page.evaluate(async () => {
    const canvas = document.querySelector('#tableCanvas');
    const scaled = PC.exporters.rescale(canvas, 0.4, '#000');
    const blob = await PC.exporters.canvasToBlob(scaled, 'image/jpeg', 0.9);
    const buffer = new Uint8Array(await blob.arrayBuffer());
    const pdf = PC.exporters.buildPdf(buffer, scaled.width, scaled.height, { title: 'Test' });
    const head = new Uint8Array(await pdf.slice(0, 8).arrayBuffer());
    return { size: pdf.size, header: String.fromCharCode(...head) };
  });
  check('PDF builder writes a valid header', pdfHeader.header.startsWith('%PDF') && pdfHeader.size > 2000, JSON.stringify(pdfHeader));

  // ---------------------------------------------------------------- graphics studio
  await page.evaluate(() => PC.router.go('graphics'));
  await sleep(900);
  const gfx = await page.evaluate(() => {
    const before = PC.store.project.meta.graphicsDoc.elements.length;
    document.querySelector('[data-action="add-text"]').click();
    return before;
  });
  await sleep(600);
  const gfxAfter = await page.evaluate(() => ({
    count: PC.store.project.meta.graphicsDoc.elements.length,
    canvas: !!document.querySelector('#gfxCanvas')
  }));
  check('graphics studio adds a layer', gfxAfter.count === gfx + 1 && gfxAfter.canvas, JSON.stringify(gfxAfter));

  const gfxPixels = await page.evaluate(() => {
    const canvas = document.querySelector('#gfxCanvas');
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let nonBlank = 0;
    for (let i = 0; i < data.length; i += 800) if (data[i] + data[i + 1] + data[i + 2] > 30) nonBlank++;
    return nonBlank;
  });
  check('graphics canvas renders content', gfxPixels > 50, `samples=${gfxPixels}`);
  await page.screenshot({ path: path.join(SHOTS, '05-graphics-studio.png') });

  // ---------------------------------------------------------------- MVP studio
  await page.evaluate(() => PC.router.go('mvp'));
  await sleep(800);
  const mvpPixels = await page.evaluate(() => {
    const canvas = document.querySelector('#mvpCanvas');
    if (!canvas) return 0;
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let nonBlank = 0;
    for (let i = 0; i < data.length; i += 900) if (data[i] + data[i + 1] + data[i + 2] > 30) nonBlank++;
    return nonBlank;
  });
  check('MVP award graphic renders', mvpPixels > 40, `samples=${mvpPixels}`);
  await page.screenshot({ path: path.join(SHOTS, '06-mvp-studio.png') });

  // ---------------------------------------------------------------- templates + premium honesty
  await page.evaluate(() => PC.router.go('templates'));
  await sleep(900);
  const lockedCount = await page.evaluate(() => document.querySelectorAll('.tpl-tile__lock').length);
  check('premium templates are locked for a fresh install', lockedCount > 0, `locked=${lockedCount}`);
  await page.evaluate(() => {
    const locked = [...document.querySelectorAll('[data-table-tpl]')].find((el) => el.querySelector('.tpl-tile__lock'));
    locked.click();
  });
  await page.waitForSelector('.modal');
  const unlockText = await page.evaluate(() => document.querySelector('.modal__body').textContent);
  check('unlock flow never claims a free unlock', /verified|verify|যাচাই/i.test(unlockText), unlockText.slice(0, 100));
  await page.evaluate(() => document.querySelector('.modal__close').click());
  await sleep(300);
  const stillLocked = await page.evaluate(() => {
    const id = [...document.querySelectorAll('[data-table-tpl]')].find((el) => el.querySelector('.tpl-tile__lock')).getAttribute('data-table-tpl');
    return PC.store.templateAccess(PC.tableRenderer.byId(id)).access;
  });
  check('premium template stays locked without verification', stillLocked === 'locked', stillLocked);
  await page.screenshot({ path: path.join(SHOTS, '07-templates.png') });

  // ---------------------------------------------------------------- AI (no provider)
  await page.evaluate(() => PC.router.go('ai'));
  await sleep(900);
  const aiState = await page.evaluate(() => ({
    status: document.querySelector('#providerText') ? document.querySelector('#providerText').textContent : '',
    ocr: document.querySelector('#ocrNotice') ? !document.querySelector('#ocrNotice').hidden : false
  }));
  check('AI reports the missing provider honestly', /no ai provider|not configured|কনফিগার/i.test(aiState.status) && aiState.ocr, JSON.stringify(aiState));

  await page.evaluate(() => {
    const input = document.querySelector('#chatInput');
    input.value = 'Show the top five teams';
    document.querySelector('#chatForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await sleep(700);
  const chatReply = await page.evaluate(() => {
    const bubbles = [...document.querySelectorAll('.msg--assistant .msg__bubble')];
    return bubbles[bubbles.length - 1].textContent;
  });
  check('local assistant answers from real data', /NIGHTFALL|1\.|Top 5/i.test(chatReply) && chatReply.length > 20, chatReply.slice(0, 90));
  await page.screenshot({ path: path.join(SHOTS, '08-ai.png') });

  // ---------------------------------------------------------------- export center + csv
  await page.evaluate(() => PC.router.go('export'));
  await sleep(500);
  const csv = await page.evaluate(() => PC.exporters.csvStandings(PC.store.project, PC.store.result));
  check('CSV export includes every team and a BOM', csv.startsWith('\uFEFF') && csv.split('\r\n').length >= 7, `${csv.split('\r\n').length} lines`);

  // ---------------------------------------------------------------- backup round trip
  const roundTrip = await page.evaluate(async () => {
    const payload = await PC.store.exportProjectObject(PC.store.project.id);
    const json = JSON.parse(JSON.stringify(payload));
    const imported = await PC.store.importProjectObject(json);
    const ok = imported.teams.length === PC.store.project.teams.length &&
      imported.matches.length === PC.store.project.matches.length;
    await PC.store.deleteProject(imported.id);
    return { ok, name: imported.name };
  });
  check('backup export/import round-trips', roundTrip.ok, JSON.stringify(roundTrip));

  const invalidImport = await page.evaluate(async () => {
    try { await PC.store.importProjectObject({ nonsense: true }); return 'accepted'; }
    catch (e) { return 'rejected'; }
  });
  check('invalid backup is rejected', invalidImport === 'rejected', invalidImport);

  // ---------------------------------------------------------------- persistence across reload
  const beforeReload = await page.evaluate(() => ({
    id: PC.store.project.id,
    teams: PC.store.project.teams.length,
    matches: PC.store.project.matches.length
  }));
  await sleep(800);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('#app:not([hidden])');
  await sleep(900);
  const afterReload = await page.evaluate(() => ({
    id: PC.store.project && PC.store.project.id,
    teams: PC.store.project ? PC.store.project.teams.length : 0,
    matches: PC.store.project ? PC.store.project.matches.length : 0,
    mode: PC.db.mode
  }));
  check('project survives a reload', afterReload.id === beforeReload.id && afterReload.teams === beforeReload.teams,
    JSON.stringify(afterReload));

  // ---------------------------------------------------------------- scoring settings persist
  const scoringChange = await page.evaluate(() => {
    PC.store.update((p) => { p.scoring.killPoints = 2; });
    return PC.store.result.rows[0].total;
  });
  const expectedTotal = await page.evaluate(() => {
    const row = PC.store.result.rows[0];
    return row.placement + row.kills * 2 + row.bonus - row.penalty;
  });
  check('kill point changes recalculate instantly', scoringChange === expectedTotal, `${scoringChange} vs ${expectedTotal}`);
  await page.evaluate(() => { PC.store.update((p) => { p.scoring.killPoints = 1; }); });

  // ---------------------------------------------------------------- responsive
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.evaluate(() => PC.router.go('standings'));
  await sleep(600);
  const mobile = await page.evaluate(() => {
    const bar = document.querySelector('#tabbar');
    const body = document.body;
    return {
      tabbar: bar ? getComputedStyle(bar).display : 'none',
      overflow: body.scrollWidth - window.innerWidth,
      tableScroll: !!document.querySelector('.table-wrap')
    };
  });
  check('mobile layout uses the tab bar', mobile.tabbar === 'flex', JSON.stringify(mobile));
  check('no horizontal page overflow on mobile', mobile.overflow <= 1, `overflow=${mobile.overflow}px`);
  await page.screenshot({ path: path.join(SHOTS, '09-mobile-standings.png') });

  await page.evaluate(() => PC.router.go('teams'));
  await sleep(500);
  await page.screenshot({ path: path.join(SHOTS, '10-mobile-teams.png') });

  // ---------------------------------------------------------------- final console state
  const missingKeys = consoleWarns.filter((w) => /missing i18n key/.test(w));
  check('no missing translation keys during the whole run', missingKeys.length === 0, missingKeys.slice(0, 8).join(', '));
  check('no console errors during the whole run', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));

  await browser.close();
  server.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log('FAILED:');
    failed.forEach((f) => console.log(' - ' + f.name + (f.detail ? ' :: ' + f.detail : '')));
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Harness error', err);
  process.exit(2);
});
