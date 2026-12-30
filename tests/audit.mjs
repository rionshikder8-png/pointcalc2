/**
 * Static audits: translation keys, icon names, data-action wiring, asset links.
 * Run: node tests/audit.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const problems = [];
let checks = 0;

function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

const jsFiles = walk('assets/js').filter((f) => f.endsWith('.js'));
const allJs = jsFiles.map((f) => ({ file: f, code: read(f) }));

/* --------------------------------- i18n ---------------------------------- */
const i18n = read('assets/js/core/i18n.js');
const enBlock = i18n.slice(i18n.indexOf('en: {'), i18n.indexOf('bn: {'));
const bnBlock = i18n.slice(i18n.indexOf('bn: {'));
const enKeys = new Set([...enBlock.matchAll(/^\s*'([a-z0-9._]+)':/gim)].map((m) => m[1]));
const bnKeys = new Set([...bnBlock.matchAll(/^\s*'([a-z0-9._]+)':/gim)].map((m) => m[1]));

for (const { file, code } of allJs) {
  for (const match of code.matchAll(/\bt\(\s*'([a-z0-9._]+)'/g)) {
    if (match[1].endsWith('.')) continue; // dynamic prefix, verified by the list below
    checks++;
    if (!enKeys.has(match[1])) problems.push(`missing EN key "${match[1]}" used in ${file}`);
    if (!bnKeys.has(match[1])) problems.push(`missing BN key "${match[1]}" used in ${file}`);
  }
}
// keys referenced dynamically in arrays (nav.*, settings.*, graphics.preset.*)
const dynamicKeys = [
  ...['workspace', 'teams', 'matches', 'standings', 'tables', 'graphics', 'mvp', 'templates', 'organization', 'ai', 'export', 'settings'].map((n) => 'nav.' + n),
  ...['general', 'appearance', 'defaults', 'data', 'about', 'dark', 'light', 'system'].map((n) => 'settings.' + n),
  ...['announcement', 'match', 'result', 'mvp', 'booyah', 'top3', 'top5', 'final', 'champion', 'custom'].map((n) => 'graphics.preset.' + n),
  ...['landscape', 'portrait', 'square', 'story'].map((n) => 'tables.' + n)
];
for (const key of dynamicKeys) {
  checks++;
  if (!enKeys.has(key)) problems.push(`missing EN key "${key}" (dynamic)`);
  if (!bnKeys.has(key)) problems.push(`missing BN key "${key}" (dynamic)`);
}
for (const key of enKeys) {
  checks++;
  if (!bnKeys.has(key)) problems.push(`Bangla translation missing for "${key}"`);
}
for (const key of bnKeys) {
  checks++;
  if (!enKeys.has(key)) problems.push(`English translation missing for "${key}"`);
}

/* --------------------------------- icons --------------------------------- */
const iconsSrc = read('assets/js/ui/icons.js');
const iconNames = new Set([...iconsSrc.matchAll(/^\s{4}'?([a-z-]+)'?:\s*'</gm)].map((m) => m[1]));
for (const { file, code } of allJs) {
  for (const match of code.matchAll(/PC\.icon\(\s*'([a-z-]+)'/g)) {
    checks++;
    if (!iconNames.has(match[1])) problems.push(`unknown icon "${match[1]}" used in ${file}`);
  }
}
// data-icon attributes in HTML and templates
for (const rel of ['index.html', ...jsFiles]) {
  const code = rel === 'index.html' ? read(rel) : read(rel);
  for (const match of code.matchAll(/data-icon="([a-z-]+)"/g)) {
    checks++;
    if (!iconNames.has(match[1])) problems.push(`unknown data-icon "${match[1]}" in ${rel}`);
  }
}

/* ----------------------------- data actions ------------------------------ */
const globalActions = new Set(['toggle-rail', 'close-rail', 'toggle-lang', 'toggle-theme', 'open-settings', 'open-project-switcher']);
for (const { file, code } of allJs) {
  const actions = new Set([...code.matchAll(/data-action="([a-z-]+)"/g)].map((m) => m[1]));
  for (const action of actions) {
    checks++;
    const registered = code.includes(`[data-action="${action}"]`) && code.indexOf(`[data-action="${action}"]`) !== code.indexOf(`data-action="${action}"`);
    if (!registered && !globalActions.has(action)) {
      problems.push(`data-action "${action}" in ${file} has no handler in the same file`);
    }
  }
}

/* ------------------------------- assets ---------------------------------- */
const html = read('index.html');
for (const match of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)) {
  checks++;
  if (!fs.existsSync(path.join(ROOT, match[1]))) problems.push(`missing asset ${match[1]}`);
}
// scripts referenced but not on disk / files not referenced
const scriptOrder = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
for (const src of scriptOrder) {
  checks++;
  if (!fs.existsSync(path.join(ROOT, src))) problems.push(`script missing: ${src}`);
}
for (const file of jsFiles) {
  checks++;
  if (!scriptOrder.includes(file.replace(/\\/g, '/'))) problems.push(`script not loaded by index.html: ${file}`);
}

/* ------------------------------ server API ------------------------------- */
for (const file of ['server/api/ai.php', 'server/api/reward.php', 'server/api/premium.php', 'server/api/_common.php', 'server/api/config.example.php']) {
  checks++;
  if (!fs.existsSync(path.join(ROOT, file))) problems.push(`missing server file ${file}`);
}
const aiClient = read('assets/js/ai/client.js');
checks++;
if (/api[_-]?key\s*[:=]\s*['"][A-Za-z0-9_-]{8,}/i.test(aiClient)) problems.push('possible hardcoded API key in ai/client.js');

/* --------------------------------- report -------------------------------- */
console.log(`${checks} static checks`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  [...new Set(problems)].forEach((p) => console.log(' - ' + p));
  process.exit(1);
} else {
  console.log('All static checks passed.');
}
