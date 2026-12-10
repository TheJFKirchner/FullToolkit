#!/usr/bin/env node

/**
 * Pictures the slides of the deck this file sits in as contact sheet pages, sheet-1.png, sheet-2.png, ...: six slides a page (3 across,
 * 2 down), each laid out at its real 1280x720 and shown at 640x360, labelled with its number and id. One hidden Chrome
 * or Edge start per page (Chrome first; the next browser when one writes no picture), plus one that prints the deck's
 * console errors, failed requests and each visual script's checks as check: lines ("page errors: none" when clean).
 * First, when a file presentation.html is made from changed after the last build, one warning line naming it (deck.js
 * staleLine): the pictures are then of the page as last built.
 * No per-slide pictures unless --full asks for one. Old pictures in the output folder are removed first.
 * No dependencies. Images are for checking the deck, not for sending it.
 *
 * Usage, from the deck folder: node screenshot.js [<output-dir> or -] [slide-id ...] [--full <slide-id>] [--dev] [--browser <path>]
 * (A first word naming this deck's own folder or its presentation.html, as the earlier form typed it, is taken and dropped.)
 * slide-id ...: sheet pages of only those slides.
 * --full <slide-id>: also one full-size 1280x720 picture of that slide, NN-id.png.
 * --dev: the same sheets of the deck's dev view (labels and marks), built in memory and kept in the temporary folder.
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

/* One contact sheet page: up to six slides, 3 across and 2 down. Each slide is an iframe laid out at its real 1280x720
   and scaled to 640x360, so the thumbnail is the real slide, smaller. */
const PER_PAGE = 6, COLS = 3, CAPTION = 24, GAP = 10;
function sheetHtml(tiles) {
  const figs = tiles.map(t => `<figure><div class="f"><iframe scrolling="no" src="${t.src}"></iframe></div><figcaption>${t.label}</figcaption></figure>`).join('');
  return '<!doctype html><html><head><meta charset="utf-8"><style>' +
    `html,body{margin:0;overflow:hidden}body{padding:${GAP}px;background:#5B6770;font:600 13px Segoe UI,sans-serif}` +
    `.g{display:grid;grid-template-columns:repeat(${COLS},640px);gap:${GAP}px}figure{margin:0;background:#fff}` +
    '.f{position:relative;width:640px;height:360px;overflow:hidden}' +
    'iframe{position:absolute;left:0;top:0;border:0;width:1280px;height:720px;transform:scale(.5);transform-origin:0 0}' +
    `figcaption{height:${CAPTION}px;line-height:${CAPTION}px;padding:0 8px;color:#002D72}` +
    `</style></head><body><div class="g">${figs}</div></body></html>`;
}

function main() {
  const args = process.argv.slice(2);
  const b = args.indexOf('--browser');
  const given = b !== -1 ? args.splice(b, 2)[1] : null;
  const fi = args.indexOf('--full');
  const full = fi !== -1 ? args.splice(fi, 2)[1] : null;
  // Git Bash paths (/c/Users/...) as Windows paths
  const fix = p => (process.platform === 'win32' && typeof p === 'string' ? p.replace(/^\/([a-zA-Z])(?=\/|$)/, (m, d) => `${d.toUpperCase()}:`) : p);
  const di = args.indexOf('--dev'), dev = di !== -1;
  if (dev) args.splice(di, 1);
  const words = args.map(fix);
  if (fi !== -1 && !full) {
    console.error('Usage, from the deck folder: node screenshot.js [<output-dir> or -] [slide-id ...] [--full <slide-id>] [--dev] [--browser <path>]');
    process.exit(1);
  }
  // the deck is the folder this file sits in; a first word naming it (the earlier form) is dropped, one naming another deck stops
  const same = (x, y) => (process.platform === 'win32' ? path.resolve(x).toLowerCase() === path.resolve(y).toLowerCase() : path.resolve(x) === path.resolve(y));
  if (words.length && (same(words[0], __dirname) || (/\.html?$/i.test(words[0]) && same(path.dirname(path.resolve(words[0])), __dirname)))) words.shift();
  else if (words.length && fs.existsSync(words[0]) && fs.statSync(words[0]).isDirectory() && ['slides', 'presentation.html'].some(f => fs.existsSync(path.join(words[0], f)))) {
    console.error(`STOP: ${words[0]} is another deck: this screenshot.js pictures its own folder, ${__dirname}. Run the one in that deck's folder (from that folder: node screenshot.js)`);
    process.exit(1);
  }
  let htmlPath = path.join(__dirname, 'presentation.html');
  let [outDir, ...only] = words;
  if (!fs.existsSync(htmlPath)) { console.error(`STOP: ${htmlPath} not found: build first (node deck.js build)`); process.exit(1); }
  let deckDir = path.dirname(path.resolve(htmlPath));
  if (!dev && path.basename(htmlPath) === 'presentation.html' && fs.existsSync(path.join(deckDir, 'slides'))) {
    const said = require('./deck.js').staleLine(deckDir);   // a file it is made from changed after the last build: one line first
    if (said) console.log(said);
  }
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

  if (full && !ids.includes(full)) {
    console.error(`STOP: no slide with the id ${full} for --full.`);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  // old pictures of any run (per-slide files, sheet pages) go first, so none can be mistaken for new ones
  fs.readdirSync(outDir).filter(f => /^\d\d+-.*\.png$/.test(f) || /^sheet.*\.(png|html)$/.test(f)).forEach(f => fs.rmSync(path.join(outDir, f), { force: true }));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-shot-'));
  const base = pathToFileURL(path.resolve(htmlPath)).href;
  const label = id => `${String(ids.indexOf(id) + 1).padStart(2, '0')}-${id}`;
  const src = id => (empty ? `${base}?export` : `${base}?export#/${id}`);
  let failed = 0, starts = 0;
  const run = (b, size, budget, file, url) => { starts++; return spawnSync(b, [
    ...SANDBOX, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`,
    `--window-size=${size}`, `--virtual-time-budget=${budget}`, `--screenshot=${file}`, url,
  ], { stdio: 'ignore', timeout: 120000 }); };
  // the first picture decides the browser: one that writes no picture gives way to the next
  let decided = false;
  const shoot = (size, budget, file, url) => {
    let result = run(browser, size, budget, file, url);
    while (!decided && !fs.existsSync(file) && browsers.indexOf(browser) < browsers.length - 1) {
      tried.push(`${path.basename(browser)} wrote no picture`);
      browser = browsers[browsers.indexOf(browser) + 1];
      result = run(browser, size, budget, file, url);
    }
    decided = true;
    return result;
  };

  // Contact sheet pages: six slides each, one browser start per page
  const pages = [];
  for (let i = 0; i < wanted.length; i += PER_PAGE) pages.push(wanted.slice(i, i + PER_PAGE));
  const sheets = [];
  pages.forEach((group, p) => {
    const page = path.resolve(outDir, `sheet-${p + 1}.html`), file = path.resolve(outDir, `sheet-${p + 1}.png`);
    fs.writeFileSync(page, sheetHtml(group.map(id => ({ src: src(id), label: label(id) }))));
    const rows = Math.ceil(group.length / COLS);
    const result = shoot(`${GAP * 2 + COLS * 640 + (COLS - 1) * GAP},${GAP * 2 + rows * (360 + CAPTION) + (rows - 1) * GAP}`,
      8000 + group.length * 1000, file, pathToFileURL(page).href);
    try { fs.rmSync(page); } catch (e) { /* ignore */ }
    if (fs.existsSync(file)) sheets.push([p + 1, file]);
    else group.forEach(id => { failed++; console.log(`FAILED ${id}${result.error ? ': ' + result.error.message : ''}`); });
  });

  // --full: one slide at its real size
  let fullFile = null;
  if (full) {
    const file = path.resolve(outDir, `${label(full)}.png`);
    shoot('1280,720', 6000, file, src(full));
    if (fs.existsSync(file)) fullFile = file;
    else console.log(`FAILED ${full} (full-size picture)`);
  }

  const checks = empty ? [] : (starts++, pageErrors(browser, htmlPath, html, profile, deckDir));
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* profile may still be locked */ }
  if (dev) try { fs.rmSync(path.dirname(htmlPath), { recursive: true, force: true }); } catch (e) { /* ignore */ }   // the dev page's temporary copy
  sheets.forEach(([n, s]) => console.log(`Contact sheet ${n} of ${pages.length} (read this image): ${s}`));
  if (fullFile) console.log(`Full slide (read this image): ${fullFile}`);
  console.log(`\n${wanted.length - failed} of ${wanted.length} slides on ${sheets.length} sheet page${sheets.length === 1 ? '' : 's'} in ${path.resolve(outDir)} (${path.basename(browser)}; ${starts} browser start${starts === 1 ? '' : 's'}${tried.length ? '; ' + tried.join('; ') : ''})`);
  checks.forEach(c => console.log(`  ${c}`));
  if (failed || (full && !fullFile)) process.exit(1);
}

main();
