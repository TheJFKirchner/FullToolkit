#!/usr/bin/env node

/**
 * Screenshots every slide of a presentation with a headless Chrome or Edge already on the machine (Chrome first; the
 * next browser when one writes no picture), then joins them into one contact sheet, sheet.png: read that one image,
 * not each slide. Prints the deck's console errors, failed requests and each visual script's checks as check: lines ("page
 * errors: none" when clean).
 * No dependencies. Images are for checking the deck, not for sending it.
 *
 * Usage: node screenshot.js <deck folder or presentation.html> [<output-dir> or -] [slide-id ...] [--browser <path>] [--dev]
 * --dev: the same sheet of the deck's dev view (labels and marks), built in memory and kept in the temporary folder.
 * Default output: the temporary folder, deck-shots/<deck folder name>/. Never the deck folder.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const BROWSERS = [   // Chrome first: hidden Edge writes no picture on some machines
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
  ...(() => { try { return fs.readdirSync('/opt/pw-browsers').filter(d => /^chromium/.test(d)).flatMap(d => ['chrome-linux', 'chrome-linux64'].map(x => path.join('/opt/pw-browsers', d, x, 'chrome'))); } catch (e) { return []; } })(),   // Playwright's Chromium, when that is all there is
];
const SANDBOX = process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : [];   // a browser started as root needs it
/* Put first in a copy of the deck that only this script reads: console errors, uncaught errors and files that did not
   load (reveal.js, ECharts, styles.css, an image), written on <html> for --dump-dom. */
const RECORDER = `<script>(function () {
  var r = document.documentElement;
  function add(k, s) { s = String(s).replace(/\\s+/g, ' ').slice(0, 240); var v = r.getAttribute(k) || '';
    if ((' | ' + v).indexOf(' | ' + s + ' | ') === -1) r.setAttribute(k, v + s + ' | '); }
  var ce = console.error;
  console.error = function () { try { add('data-shot-console', Array.prototype.map.call(arguments, function (a) {
    return a && a.message ? a.message : String(a); }).join(' ')); } catch (e) {} return ce.apply(console, arguments); };
  window.addEventListener('error', function (e) { var t = e.target;
    if (t && t !== window && (t.src || t.href)) add('data-shot-failed', t.src || t.href);
    else add('data-shot-console', e.message || 'error'); }, true);
  window.addEventListener('unhandledrejection', function (e) {
    add('data-shot-console', 'unhandled: ' + (e.reason && e.reason.message || e.reason)); });
})();</script>`;
const unesc = t => String(t).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/* The deck's console errors and failed requests: one --dump-dom of a copy with the recorder first and the deck folder
   as its base. Returns check: lines. */
function pageErrors(browser, htmlPath, html, profile, baseDir) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-errors-'));
  const file = path.join(tmp, 'probe.html');
  const base = pathToFileURL((baseDir || path.dirname(path.resolve(htmlPath))) + path.sep).href;
  fs.writeFileSync(file, html.replace(/<head[^>]*>/i, m => `${m}\n<base href="${base}">\n${RECORDER}`));
  const r = spawnSync(browser, [...SANDBOX, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`,
    '--window-size=1280,720', '--virtual-time-budget=6000', '--dump-dom', pathToFileURL(file).href + '?export'],
    { encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  const dom = r.stdout || '';
  if (!dom) return ['check: page errors: not read (the browser gave back no page)'];
  const list = k => { const m = dom.match(new RegExp(`${k}="([^"]*)"`)); return m ? unesc(m[1]).split(' | ').map(s => s.trim()).filter(Boolean) : []; };
  const errors = list('data-shot-console'), failed = list('data-shot-failed');
  // each visual script's checks as the page ran them (data-checks on its box, written by host-runtime.js)
  const visual = [...dom.matchAll(/<div\b[^>]*\bdata-visual\b[^>]*>/g)].flatMap(m => {
    const file = (m[0].match(/\bdata-visual-file="([^"]*)"/) || [])[1] || 'visual', c = (m[0].match(/\bdata-checks="([^"]*)"/) || [])[1];
    return c ? unesc(c).split('\n').filter(Boolean).map(x => `check: ${unesc(file)}: ${x}`) : [];
  });
  if (!errors.length && !failed.length && !visual.length) return ['check: page errors: none'];
  return errors.map(e => `check: page error: ${e}`)
    .concat(failed.map(f => `check: failed request: ${f}${/^https?:/.test(f) ? ' (no internet? reveal.js and the charts load from it)' : ''}`), visual);
}

function main() {
  const args = process.argv.slice(2);
  const b = args.indexOf('--browser');
  const given = b !== -1 ? args.splice(b, 2)[1] : null;
  // Git Bash paths (/c/Users/...) as Windows paths
  const fix = p => (process.platform === 'win32' && typeof p === 'string' ? p.replace(/^\/([a-zA-Z])(?=\/|$)/, (m, d) => `${d.toUpperCase()}:`) : p);
  const di = args.indexOf('--dev'), dev = di !== -1;
  if (dev) args.splice(di, 1);
  let [htmlPath, outDir, ...only] = args.map(fix);
  if (!htmlPath) {
    console.error('Usage: node screenshot.js <deck folder or presentation.html> [<output-dir> or -] [slide-id ...] [--browser <path>]');
    process.exit(1);
  }
  if (!fs.existsSync(htmlPath)) { const d = require('./deck.js').resolveDeck(htmlPath); if (d) htmlPath = d; }   // a deck's name: decks/<name>
  if (fs.existsSync(htmlPath) && fs.statSync(htmlPath).isDirectory()) htmlPath = path.join(htmlPath, 'presentation.html');
  if (!fs.existsSync(htmlPath)) { console.error(`STOP: ${htmlPath} not found`); process.exit(1); }
  let deckDir = path.dirname(path.resolve(htmlPath));
  if (dev) {   // the dev view: built in memory, written to the temporary folder with the deck folder as its base
    const dtmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-dev-')), page = path.join(dtmp, 'presentation.html');
    const base = pathToFileURL(deckDir + path.sep).href;
    fs.writeFileSync(page, require('./deck.js').devPage(deckDir, { server: false }).replace(/<head[^>]*>/i, m => `${m}\n<base href="${base}">`));
    htmlPath = page;
    if (!outDir || outDir === '-') outDir = path.join(os.tmpdir(), 'deck-shots', path.basename(deckDir) + '-dev');
  }
  // default (no folder, or -): the temporary folder; for looking, never kept with the deck
  if (!outDir || outDir === '-') outDir = path.join(os.tmpdir(), 'deck-shots', path.basename(path.dirname(path.resolve(htmlPath))));
  const browsers = [...new Set([given, ...BROWSERS].filter(Boolean).filter(p => fs.existsSync(p)).map(p => path.resolve(p)))];
  if (!browsers.length) {
    console.error('STOP: no Chrome or Edge found. Pass --browser <path to the browser>, or look at the deck in a browser instead.');
    process.exit(1);
  }
  let browser = browsers[0];
  const tried = [];

  const html = fs.readFileSync(htmlPath, 'utf8');
  const start = html.indexOf('<!-- SLIDES:START -->');
  const end = html.indexOf('<!-- SLIDES:END -->');
  const slidesHtml = start !== -1 && end !== -1 ? html.slice(start, end) : html;
  const ids = [...slidesHtml.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(m => m[1]);
  const empty = !ids.length && !only.length;   // a new deck with no slides: one picture of the empty page
  if (empty) { ids.push('empty'); console.log('The deck has no slides yet: shooting the empty page.'); }
  const wanted = only.length ? ids.filter(id => only.includes(id)) : ids;
  if (wanted.length === 0) {
    console.error('STOP: no slides with an id matching ' + only.join(', ') + '.');
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  if (!only.length) fs.readdirSync(outDir).filter(f => /^\d\d+-.*\.png$/.test(f)).forEach(f => fs.rmSync(path.join(outDir, f)));   // pictures of slides since removed
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-shot-'));
  const base = pathToFileURL(path.resolve(htmlPath)).href;
  let failed = 0;

  wanted.forEach((id, k) => {
    const n = String(ids.indexOf(id) + 1).padStart(2, '0');
    const file = path.resolve(outDir, `${n}-${id}.png`);
    if (fs.existsSync(file)) fs.rmSync(file);
    const shoot = b => spawnSync(b, [
      ...SANDBOX, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      `--user-data-dir=${profile}`,
      '--window-size=1280,720', '--virtual-time-budget=6000',
      `--screenshot=${file}`,
      empty ? `${base}?export` : `${base}?export#/${id}`,
    ], { stdio: 'ignore', timeout: 60000 });
    let result = shoot(browser);
    // the first slide decides the browser: one that writes no picture gives way to the next
    while (k === 0 && !fs.existsSync(file) && browsers.indexOf(browser) < browsers.length - 1) {
      tried.push(`${path.basename(browser)} wrote no picture`);
      browser = browsers[browsers.indexOf(browser) + 1];
      result = shoot(browser);
    }
    if (fs.existsSync(file)) {
      console.log(`${n}-${id}.png`);
    } else {
      failed++;
      console.log(`FAILED ${id}${result.error ? ': ' + result.error.message : ''}`);
    }
  });

  // Contact sheet: two slides a row at half size, each captioned with its number and id
  const shots = wanted.map(id => `${String(ids.indexOf(id) + 1).padStart(2, '0')}-${id}.png`).filter(f => fs.existsSync(path.resolve(outDir, f)));
  const sheet = path.resolve(outDir, 'sheet.png');
  if (fs.existsSync(sheet)) fs.rmSync(sheet);
  if (shots.length) {
    const page = path.resolve(outDir, 'sheet.html');
    const tiles = shots.map(f => `<figure><img src="${f}"><figcaption>${f.slice(0, -4)}</figcaption></figure>`).join('');
    fs.writeFileSync(page, '<!doctype html><html><body style="margin:0;padding:10px;background:#5B6770;font:600 13px Segoe UI,sans-serif;">' +
      '<style>div{display:grid;grid-template-columns:640px 640px;gap:10px}figure{margin:0;background:#fff}img{display:block;width:640px;height:360px}' +
      `figcaption{padding:3px 8px;color:#002D72}</style><div>${tiles}</div></body></html>`);
    spawnSync(browser, [...SANDBOX, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`,
      `--window-size=1310,${20 + Math.ceil(shots.length / 2) * 394}`, '--virtual-time-budget=2000', `--screenshot=${sheet}`,
      pathToFileURL(page).href], { stdio: 'ignore', timeout: 60000 });
    try { fs.rmSync(page); } catch (e) { /* ignore */ }
  }

  const checks = empty ? [] : pageErrors(browser, htmlPath, html, profile, deckDir);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* profile may still be locked */ }
  if (dev) try { fs.rmSync(path.dirname(htmlPath), { recursive: true, force: true }); } catch (e) { /* ignore */ }   // the dev page's temporary copy
  if (fs.existsSync(sheet)) console.log(`Contact sheet (read this one image): ${sheet}`);
  console.log(`\n${wanted.length - failed} of ${wanted.length} slides saved to ${path.resolve(outDir)} (${path.basename(browser)}${tried.length ? '; ' + tried.join('; ') : ''})`);
  checks.forEach(c => console.log(`  ${c}`));
  if (failed) process.exit(1);
}

main();
