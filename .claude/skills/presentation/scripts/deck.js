#!/usr/bin/env node
/**
 * deck.js: a slide deck made of design-library items, one file per slide. No dependencies.
 *
 *   node deck.js new <name or folder> --title "..." [--theme TH-02]      a plain name goes in decks/<name>
 *   node deck.js show <id> [<deck>] [--data <file> | --from "<report>::<section>::<table>"]
 *       an item's parts (spots or data slots); with data, the columns that fit and a ready add command
 *   node deck.js show <deck> <slide> [--diffs]
 *       the figures a slide's words can follow ({largest:$short}, {row[West]}, {diff[West,East]} ...): each with its value now
 *   node deck.js data <deck> <slide> --data <file> | --from "..." [--slot label=<col>] [--slot value=<col>[,<col>]] [--no-build]
 *       data for a slide's words (a text or figure slide above all), kept in the slide file and refilled like a chart's
 *   node deck.js add <deck> <id> [<item id>] [--after <slide>] [--id <name>] [--section <name>] [--headline "..."]
 *       [--data <file.csv|.json> | --from "<report folder>::<section>[::<table>]"] [--slot <name>=<col>[,<col>]] ...
 *       [--format $short|short|$,|,|%|none] [--agg sum|mean] [--spot chart-2]
 *   node deck.js animate <deck> [<slide>] <AN id> [--spot chart] [--data ... | --from ...] [--slot ...] [and add's options]
 *       an animation as a slide of its own, or into the spot of an existing slide that holds what it moves
 *   node deck.js own <deck> [--after <slide>] [--id <name>] [--section <name>] [--headline "..."]
 *   node deck.js list <deck>
 *   node deck.js dev <deck> [--port N]      the deck in dev mode on 127.0.0.1: labels, marks, click a text to reword it
 *   node deck.js refill <deck> [<slide>]
 *   node deck.js theme <deck> <TH id>
 *   node deck.js place <deck> <slide> left|right|full
 *   node deck.js build <deck>
 *   node deck.js check <deck> [--browser <path>]
 *
 * <deck> is the deck folder (or its presentation.html). Each slide is slides/NN-<name>.html; the number orders them.
 * presentation.html is built from those files. Copied items follow the design library's support/using-items.md,
 * "Adding an item to a project". Engine adapted from github.com/ryanbbrown/revealjs-skill (MIT).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const http = require('http');
const { pathToFileURL } = require('url');

const SKILL = path.join(__dirname, '..');
const BASE_CSS = path.join(SKILL, 'references', 'base-styles.css');
const SLIDE_ID = /^(FR|EX|LV|CH|CP|BD|UN|DE|BK)-\d{2,}$/;
const ITEM_ID = /^(CT|TB|HC)-\d{2,}$/;
/* The slide spots an added item may go into: a chart only into a chart spot (a figure or table spot sizes to its text, so a
   chart there draws at no height); a table into a chart or table spot; a hero card into a chart, table or figure spot. */
const SPOT_FOR = { CT: /^chart/, TB: /^(chart|table)/, HC: /^(chart|table|figure)/ };
const spotFor = (itemId, spots) => ['chart', 'table', 'figure'].map(k => spots.find(s => s.replace(/-\d+$/, '') === k)).find(s => s && (SPOT_FOR[itemId.slice(0, 2)] || /^$/).test(s));
const PERIOD = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(\s*'?\d{2,4})?$|^\d{4}[-/]\d{1,2}(-\d{1,2})?$|^q[1-4]\s*'?\d{2,4}$|^\d{4}\s*q[1-4]$|^\d{4}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;
const SAMPLE = /Sample values|Heading: what|Caption: the|What is measured, the period and the basis|"(Group|Measure|Part|Item) [A-Z]"/;
const VALUE_FLAGS = new Set(['title', 'theme', 'after', 'at', 'id', 'section', 'headline', 'data', 'from', 'slot', 'format', 'agg', 'spot', 'library', 'browser', 'by', 'top', 'port']);
const BROWSERS = [   // Chrome first: hidden Edge writes no picture on some machines
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
  ...(() => { try { return fs.readdirSync('/opt/pw-browsers').filter(d => /^chromium/.test(d)).flatMap(d => ['chrome-linux', 'chrome-linux64'].map(x => path.join('/opt/pw-browsers', d, x, 'chrome'))); } catch (e) { return []; } })(),   // Playwright's Chromium, when that is all there is
];
const SANDBOX = process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : [];   // a browser started as root needs it
/* The wording the report, deck and dashboard checks warn on: the design library's support/wording.json, or this copy of
   it when no library is found. Phrases and patterns are case-insensitive regular expressions (a dot is any character). */
const WORDING = {
  long_dashes: ['\u2014', '\u2013'],
  phrases: ['notably', 'key insight', 'underscores', 'highlights that', 'it is worth noting', "it's worth noting", 'robust', 'leverage',
    'crucial', 'delve', 'in conclusion', 'game.changer', 'deep dive', 'seamless'],
  patterns: [{ name: 'not X but Y', pattern: "\\b(is|are|was|were|it'?s)\\s+not\\s+(just|only|merely|simply)\\b[^.]{0,80}\\b(but|it'?s)\\b" }],
  needs_evidence: ['significant', 'significantly'],
  unfilled: ['\\{[a-z0-9_.|:$-]+\\}', '\\bundefined\\b', '\\bNaN\\b', '\\bWORD:'],
};
const ME = `node "${__filename}"`;

function stop(msg) { console.error('STOP: ' + msg); process.exit(1); }
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escA = t => esc(t).replace(/"/g, '&quot;');
const unesc = t => String(t).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/* A name built from a column name: spaces for underscores, a capital first letter, known acronyms in their own casing (pmpm as PMPM).
   The built-in list, plus a deck's own: a line --acronyms: "LOB ER"; in the settings at the top of its styles.css. */
const ACRONYMS = ['PMPM', 'PMPY', 'HCC', 'YTD', 'YoY', 'MoM', 'QoQ', 'ID', 'IBNR', 'ER', 'ICU'];
let DECK_ACRONYMS = [];
const pretty = c => {
  const known = new Map([...ACRONYMS, ...DECK_ACRONYMS].map(a => [a.toLowerCase(), a]));
  return String(c).replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').map(w => known.get(w.toLowerCase()) || w).join(' ').replace(/^./, x => x.toUpperCase());
};
const slug = t => String(t).toLowerCase().replace(/<[^>]+>/g, '').replace(/\{[^{}]*\}/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
  .filter(w => !/^(the|a|an|of|in|by|and|to|for|on|is|was|at|word)$/.test(w)).slice(0, 4).join('-') || 'slide';
const rel = (from, to) => path.relative(from, to).split(path.sep).join('/') || '.';
/* A built file (presentation.html, styles.css, the host copies, dev-checked.json) written with one kind of line ending: the one the
   file on disk mostly has (git on Windows checks files out with CRLF), LF for a new file. Not written at all when only line endings
   would change, so a build with nothing new leaves git status clean (git counts a file of another size as changed without a look). */
function writeText(file, text) {
  const lf = String(text).replace(/\r\n/g, '\n');
  let old = null;
  try { old = fs.readFileSync(file, 'utf8'); } catch (e) { /* a new file */ }
  const crlf = old === null ? 0 : (old.match(/\r\n/g) || []).length, lone = old === null ? 0 : (old.match(/\n/g) || []).length - crlf;
  if (old !== null && old.replace(/\r\n/g, '\n') === lf && !(crlf && lone)) return false;   // same words, one kind of ending: leave it
  fs.writeFileSync(file, crlf > lone ? lf.replace(/\n/g, '\r\n') : lf);
  return true;
}

/* ---------------------------------------------------------------- arguments */
/* Git Bash paths (/c/Users/...) as Windows paths. */
const fixPath = p => (process.platform === 'win32' && typeof p === 'string' ? p.replace(/^\/([a-zA-Z])(?=\/|$)/, (m, d) => `${d.toUpperCase()}:`) : p);
function parseArgs(argv) {
  const pos = [], opt = {}, slots = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(fixPath(a)); continue; }
    const k = a.slice(2);
    if (!VALUE_FLAGS.has(k)) { opt[k] = true; continue; }
    if (argv[i + 1] === undefined) stop(`--${k} needs a value`);
    if (k === 'slot') slots.push(argv[++i]); else opt[k] = fixPath(argv[++i]);
  }
  return { pos, opt, slots };
}

/* ---------------------------------------------------------------- a small HTML tree (as in the library's item.js) */
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
function parse(html) {
  const root = { tag: '#root', children: [] }, stack = [root];
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let last = 0, m;
  const top = () => stack[stack.length - 1];
  while ((m = re.exec(html))) {
    if (m.index > last) top().children.push(html.slice(last, m.index));
    last = re.lastIndex;
    if (m[0].startsWith('<!--')) { top().children.push({ comment: m[0] }); continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) { const i = stack.map(n => n.tag).lastIndexOf(tag); if (i > 0) stack.length = i; continue; }
    const node = { tag, attrs: attrsOf(m[3].replace(/\/\s*$/, '')), children: [] };
    top().children.push(node);
    if (tag === 'script' || tag === 'style') {
      const end = html.toLowerCase().indexOf(`</${tag}`, last);
      node.raw = html.slice(last, end === -1 ? html.length : end);
      last = end === -1 ? html.length : html.indexOf('>', end) + 1;
      re.lastIndex = last;
    } else if (!VOID.test(tag) && !/\/\s*$/.test(m[3])) stack.push(node);
  }
  if (last < html.length) top().children.push(html.slice(last));
  return root;
}
function attrsOf(s) {
  const out = [];
  for (const a of s.matchAll(/([^\s=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"']+))?/g)) out.push([a[1], a[2] === undefined ? null : a[2].replace(/^["']|["']$/g, '')]);
  return out;
}
const attr = (n, k) => { const a = n.attrs && n.attrs.find(x => x[0] === k); return a ? (a[1] === null ? '' : a[1]) : null; };
function setAttr(n, k, v) { const a = n.attrs.find(x => x[0] === k); if (v === null) n.attrs = n.attrs.filter(x => x[0] !== k); else if (a) a[1] = v; else n.attrs.push([k, v]); }
function serialize(n) {
  if (typeof n === 'string') return n;
  if (n.comment) return n.comment;
  const inner = n.raw !== undefined ? n.raw : n.children.map(serialize).join('');
  if (n.tag === '#root') return inner;
  const open = `<${n.tag}${n.attrs.map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${v}"`)).join('')}>`;
  return VOID.test(n.tag) ? open : `${open}${inner}</${n.tag}>`;
}
function walk(n, fn, parent) { if (typeof n !== 'object' || n.comment) return; if (fn(n, parent) === false) return; (n.children || []).forEach(c => walk(c, fn, n)); }
const elements = n => (n.children || []).filter(c => typeof c === 'object' && !c.comment);
const textOf = n => (typeof n === 'string' ? n : n.comment || n.raw !== undefined ? '' : (n.children || []).map(textOf).join(''));
/* pre before the own text of every element inside n that has some (a quote and its cite both get it) */
function prefixAll(n, pre, skipEl) {
  let any = false;
  walk(n, x => {
    if (x.raw !== undefined || (skipEl && x !== n && skipEl(x))) return false;
    const i = (x.children || []).findIndex(c => typeof c === 'string' && c.trim());
    if (i !== -1 && !x.children[i].trim().startsWith(pre.trim())) { x.children[i] = x.children[i].replace(/^(\s*)/, `$1${pre}`); any = true; }
  });
  return any;
}
function prefixText(n, pre) {   // put pre before the first visible text inside n
  for (let i = 0; i < n.children.length; i++) {
    const c = n.children[i];
    if (typeof c === 'string') { if (c.trim()) { n.children[i] = c.replace(/^(\s*)/, `$1${pre}`); return true; } }
    else if (!c.comment && c.raw === undefined && prefixText(c, pre)) return true;
  }
  return false;
}

/* ---------------------------------------------------------------- the deck folder */
/* Where decks go. Default: decks/ beside the project's CLAUDE.md (the nearest one above), else decks/ here.
   The project map can override it: a "Decks: <folder>" line, or a map row whose "Holds" cell starts with "Decks"
   (or an older per-deck row "Deck: ...", whose parent folder is used). */
function decksHome(from) {
  for (let d = path.resolve(from), i = 0; i < 10; i++, d = path.dirname(d)) {
    const md = path.join(d, 'CLAUDE.md');
    if (fs.existsSync(md)) {
      const t = fs.readFileSync(md, 'utf8');
      const line = t.match(/^\s*Decks:\s*`?([^`\n]+?)`?\s*$/m), old = t.match(/^\|\s*`?([^`|]+?)`?\s*\|\s*Deck:[^|]*\|/m);
      const isDeck = p => fs.existsSync(path.join(p, 'slides')) || fs.existsSync(path.join(p, 'presentation.html'));
      /* a row whose Holds cell starts "Decks": the decks folder, unless its folder is one deck's own (decks/<name>/), which names its parent */
      const rows = [...t.matchAll(/^\|\s*`?([^`|]+?)`?\s*\|\s*Decks\b[^|]*\|/gm)].map(m => path.resolve(d, m[1].trim().replace(/[\\/]+$/, '')));
      const row = rows.find(p => !isDeck(p)) || (rows.length ? path.dirname(rows[0]) : null);
      if (line) return { folder: path.resolve(d, line[1].trim()), why: `set by the project map in ${md}` };
      if (row) return { folder: row, why: `set by the project map in ${md}` };
      if (old) return { folder: path.dirname(path.resolve(d, old[1].trim().replace(/[\\/]+$/, ''))), why: `where the project map's deck rows are (${md})` };
      return { folder: path.join(d, 'decks'), why: 'the default: decks/ beside the project\'s CLAUDE.md' };
    }
    if (d === path.dirname(d)) break;
  }
  return { folder: path.resolve(from, 'decks'), why: 'the default: decks/ in this folder (no project CLAUDE.md found above it)' };
}
const plainName = p => !/[\\/]/.test(p) && !/^[a-zA-Z]:/.test(p) && !/\.html?$/i.test(p);
function resolveDeck(p) {
  let d = path.resolve(p);
  if (/\.html?$/i.test(d)) d = path.dirname(d);
  if (fs.existsSync(d)) return d;
  if (plainName(p)) { const h = path.join(decksHome(process.cwd()).folder, p); if (fs.existsSync(h)) return h; }
  return null;
}
function deckOf(p) {
  if (!p) stop('give the deck: its folder, or its name when it is in the decks folder');
  const d = resolveDeck(p);
  if (!d) stop(`no deck "${p}" (looked for ${path.resolve(p)}${plainName(p) ? ` and ${path.join(decksHome(process.cwd()).folder, p)}` : ''})`);
  try { const m = fs.readFileSync(path.join(d, 'styles.css'), 'utf8').match(/--acronyms:\s*["']([^"']*)["']/); DECK_ACRONYMS = m ? m[1].split(/[\s,]+/).filter(Boolean) : []; } catch (e) { DECK_ACRONYMS = []; }   // the deck's own acronyms
  return d;
}
function fileKey(f) { const m = f.match(/^(\d+)([a-z]?)-/i); return [Number(m[1]), m[2].toLowerCase(), f]; }
function slideFiles(dir) {
  const s = path.join(dir, 'slides');
  if (!fs.existsSync(s)) {
    if (fs.existsSync(path.join(dir, 'presentation.html'))) stop(`${dir} is a deck made by the old scripts (no slides/ folder). It still opens; edit its slides by hand in presentation.html between SLIDES:START and SLIDES:END. check, theme and screenshot work on it; add, own, place, refill and build do not.`);
    stop(`no slides/ folder in ${dir}. Make a deck first: ${ME} new <folder> --title "..."`);
  }
  return fs.readdirSync(s).filter(f => /^\d+[a-z]?-[^.]+\.html$/i.test(f)).sort((a, b) => {
    const x = fileKey(a), y = fileKey(b); return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2].localeCompare(y[2]);
  });
}
function readSlide(dir, f) {
  const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8');
  const open = text.match(/<section\b([^>]*)>/);
  return { file: f, text, id: open ? (open[1].match(/\bid="([^"]*)"/) || [])[1] || '' : '', attrs: open ? open[1] : '' };
}
function findSlide(dir, files, key) {
  if (key === undefined) stop('say which slide: its number, its id or its file name (deck.js list shows them)');
  const k = String(key);
  let i = /^\d+$/.test(k) ? Number(k) - 1 : files.findIndex(f => f === k || f.replace(/\.html$/, '') === k);
  if (i < 0) i = files.findIndex(f => readSlide(dir, f).id === k || f.replace(/^\d+[a-z]?-/, '').replace(/\.html$/, '') === k);
  if (i < 0 || i >= files.length) stop(`no slide "${k}". ${ME} list "${dir}" shows them`);
  return i;
}
function titleOf(dir) {
  const p = path.join(dir, 'presentation.html');
  const t = fs.existsSync(p) ? (fs.readFileSync(p, 'utf8').match(/<title>([\s\S]*?)<\/title>/) || [])[1] : null;
  return t ? unesc(t) : path.basename(dir);
}
/* Renumber the slide files 01, 02 ... in the given order (names after the number kept). */
function renumber(dir, order) {
  const s = path.join(dir, 'slides'), w = String(order.length).length > 2 ? 3 : 2;
  const named = order.map((f, i) => ({ from: f, to: `${String(i + 1).padStart(w, '0')}-${f.replace(/^\d+[a-z]?-/, '')}` }));
  named.forEach((n, i) => { if (n.from !== n.to && fs.existsSync(path.join(s, n.from))) fs.renameSync(path.join(s, n.from), path.join(s, `~${i}.tmp`)); });
  named.forEach((n, i) => { if (n.from !== n.to && fs.existsSync(path.join(s, `~${i}.tmp`))) fs.renameSync(path.join(s, `~${i}.tmp`), path.join(s, n.to)); });
  return named.map(n => n.to);
}

/* ---------------------------------------------------------------- the design library */
/* A library folder holds items/<type folder>/ and support/ (item.js, host-runtime.js, host-motion.js, host.css). */
const inLib = (l, f) => path.join(l, 'support', f);
function findLibrary(dir, given, quiet) {
  const cands = [];
  if (given) cands.push(path.resolve(given));
  for (let d = path.resolve(dir), i = 0; i < 10; i++, d = path.dirname(d)) {
    const md = path.join(d, 'CLAUDE.md');
    if (fs.existsSync(md)) {
      const m = fs.readFileSync(md, 'utf8').match(/Design library:\**\s*`?([^`\n|]+?)`?\s*(?:\||$)/m);
      if (m) { const p = m[1].trim().replace(/^\[[^\]]*\]\(([^)]+)\)$/, '$1').replace(/^~(?=[\\/])/, os.homedir()); cands.push(path.resolve(d, p)); }
    }
    if (d === path.dirname(d)) break;
  }
  const home = path.resolve(SKILL, '..', '..', '..');   // the folder holding .claude
  cands.push(path.join(home, 'design-library'), path.join(home, 'Toolkit Update', 'design-library'));
  for (let d = path.resolve(dir); ; d = path.dirname(d)) {
    cands.push(path.join(d, 'design-library'), path.join(d, 'Toolkit Update', 'design-library'));
    if (d === path.dirname(d)) break;
  }
  const hit = cands.find(c => fs.existsSync(inLib(c, 'item.js')));
  if (!hit && quiet) return null;
  if (!hit) stop(`design library not found (no support/item.js). Looked in:\n  ${[...new Set(cands)].slice(0, 6).join('\n  ')}\nAdd --library <folder>, or a "Design library: <path>" line to the project's CLAUDE.md.`);
  return hit;
}
/* The drawing-library files a slide may load: the pinned addresses in the design library's LIBRARIES (support/item.js), the
   only ones a library item hands out, as the report template and the dashboard take them. null when no library is found. */
function pinnedScripts(dir) {
  const l = findLibrary(dir, null, true);
  if (!l) return null;
  try { const I = require(inLib(l, 'item.js')); return I.LIBRARY_URLS || (I.LIBRARIES || []).flatMap(x => x.urls || []); } catch (e) { return null; }
}
let ITEM = null;
function lib(dir, given) { if (!ITEM) { const l = findLibrary(dir, given); ITEM = require(inLib(l, 'item.js')); ITEM.folder = l; } return ITEM; }
function themeFrom(libFolder, id) {
  if (!/^TH-\d{2,}$/.test(id || '')) stop('a theme is a library id such as TH-02 (the library\'s support/index/themes.md lists them)');
  const r = spawnSync(process.execPath, [inLib(libFolder, 'item.js'), 'theme', id, '--json', '--fonts'], { cwd: libFolder, encoding: 'utf8' });
  if (r.status) stop((r.stderr || r.stdout).trim().replace(/^STOP: /, ''));
  return JSON.parse(r.stdout);
}
function themeBlock(t) {
  return `/* THEME:START ${t.id} ${t.name}: written by deck.js theme; do not edit */\n:root {\n` +
    Object.entries(t.css).map(([k, v]) => `  ${k}: ${v};`).join('\n') + `\n  --series: ${t.series.join(' ')};\n}\n` +
    (t.fonts ? t.fonts.trim() + '\n' : '') + '/* THEME:END */';
}
function applyTheme(dir, libFolder, id) {
  const t = themeFrom(libFolder, id), f = path.join(dir, 'styles.css');
  if (!fs.existsSync(f)) stop(`no styles.css in ${dir}`);
  let css = fs.readFileSync(f, 'utf8');
  const block = themeBlock(t);
  if (/\/\* THEME:START[\s\S]*?\/\* THEME:END \*\//.test(css)) css = css.replace(/\/\* THEME:START[\s\S]*?\/\* THEME:END \*\//, () => block);
  else {   // a deck from the old scripts: its tokens sit in the first :root block; the theme goes after it and wins
    const m = css.match(/^:root \{[\s\S]*?^\}/m);
    css = m ? css.slice(0, m.index + m[0].length) + '\n\n' + block + css.slice(m.index + m[0].length) : block + '\n\n' + css;
  }
  writeText(f, css);
  const keep = t.licence ? path.basename(t.licence) : null;
  fs.readdirSync(dir).filter(x => /-OFL\.txt$/i.test(x) && x !== keep).forEach(x => { fs.rmSync(path.join(dir, x)); t.removed = (t.removed || []).concat(x); });   // the font left with the theme that brought it
  if (t.licence && fs.existsSync(path.join(libFolder, t.licence))) fs.copyFileSync(path.join(libFolder, t.licence), path.join(dir, keep));
  return t;
}

/* ---------------------------------------------------------------- styles.css and the built page */
const SETTINGS = `/* Deck look. Change the settings below for spacing and sizes, then open presentation.html again.
   Theme colours and fonts: deck.js theme <deck> <TH id> rewrites the THEME block. */
:root {
  /* Spacing */
  --slide-padding: 72px;         /* left and right edges of every slide */
  --slide-padding-top: 48px;
  --slide-padding-bottom: 84px;  /* leaves room for the section bar */
  --content-gap: 26px;           /* between the headline and the body */
  --split-gap: 40px;             /* between a chart and its commentary */

  /* Sizes (pt on the fixed 1280 x 720 slide) */
  --base-font-size: 32px;
  --text-size: 16pt;
  --h1-size: 46pt;
  --h2-size: 28pt;
  --h3-size: 18pt;
  --footnote-size: 10pt;
  --box-radius: 2px;

  /* Title and divider slides */
  --section-divider-bg: var(--paper);
  --divider-text: var(--navy);

  /* Names add and refill build from column names keep these acronyms (PMPM, HCC, YTD, YoY, ID ... are built in) */
  --acronyms: "";
}`;
const DECK_EXTRA = `/* ---- library items on a slide (deck.js) ---- */
.reveal .slides [data-item] { min-height: 0; min-width: 0; }
.reveal .slides [data-item] .chart[data-echart] { height: auto; flex: 1 1 0; min-height: 0; }
.reveal .slides [data-item][data-spot^="chart"]:has(> .chart) { flex: 1 1 0; }   /* a chart put in a slide's chart spot grows as the chart it replaced did */
.reveal .slides [data-item] .chart[data-draw] { height: auto; flex: 1 1 0; min-height: 0; }
.reveal .slides [data-item] .lib-cards { gap: 16px; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); }
.reveal .lib-table { margin: 0; width: 100%; }
.reveal .lib-table th, .reveal .lib-table td { padding: 9px 12px; text-align: right; border-bottom: 1px solid var(--rule); font-size: 13pt; color: var(--ink); }
.reveal .lib-table th { font-size: 9.5pt; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); border-bottom: 2px solid var(--navy); }
.reveal .lib-table .left, .reveal .lib-table th.left { text-align: left; }
.reveal .lib-table tfoot td { font-weight: 700; border-top: 2px solid var(--navy); border-bottom: none; }
.reveal .lib-panel h2 { font-size: 15pt; max-width: none; }
/* where the chart sits (deck.js place): full width puts the commentary under it, bullets side by side */
.reveal [data-place="full"] > .commentary { justify-content: flex-start; }
.reveal [data-place="full"] > .commentary ul { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: var(--split-gap); }
.reveal [data-place="full"] > .commentary ul li { margin-bottom: 0; }`;

function baseRest() {
  const base = fs.readFileSync(BASE_CSS, 'utf8').replace(/\r\n/g, '\n');
  const m = base.match(/^:root \{[\s\S]*?^\}/m);
  return (m ? base.slice(m.index + m[0].length) : base).trim();
}
function stylesCss(theme, hostCss) {
  return `${SETTINGS}\n\n${themeBlock(theme)}\n\n/* ---- base look (from the presentation skill; adapted from github.com/ryanbbrown/revealjs-skill, MIT) ---- */\n${baseRest()}\n\n` +
    `/* ---- host.css, copied from the design library ---- */\n${hostCss.trim()}\n\n${DECK_EXTRA}\n`;
}

const ENGINE = `(function () {
      if (location.search.indexOf('export') !== -1) document.documentElement.classList.add('is-export');
      var isExport = document.documentElement.classList.contains('is-export');
      Reveal.initialize({ width: 1280, height: 720, margin: 0, controls: false, progress: false, slideNumber: false, hash: true,
        transition: isExport ? 'none' : 'slide', backgroundTransition: 'fade', center: false });
      /* Bottom section bar, built from data-section on the slides. A slide with no data-section continues the
         previous one; data-section="" ends the sections. */
      var bar = document.querySelector('.section-bar'), slides = [], sections = [], count;
      function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
      function buildBar() {
        slides = Reveal.getSlides(); sections = []; var last = '';
        slides.forEach(function (s) {
          if (s.dataset.section !== undefined) last = s.dataset.section;
          s._sec = -1; if (!last) return;
          var top = sections[sections.length - 1];
          if (!top || top.name !== last) { top = { name: last, first: s, count: 0 }; sections.push(top); }
          top.count++; s._sec = sections.length - 1; s._pos = top.count;
        });
        bar.innerHTML = ''; bar.appendChild(el('div', 'bar-title', document.title));
        var list = el('div', 'bar-list');
        sections.forEach(function (sec) {
          var li = el('div', 'bar-item'); li.title = sec.name; li.appendChild(el('span', 'bar-name', sec.name));
          var track = el('span', 'bar-track'); sec.fill = el('i'); track.appendChild(sec.fill); li.appendChild(track);
          li.addEventListener('click', function () { var i = Reveal.getIndices(sec.first); Reveal.slide(i.h, i.v); });
          list.appendChild(li); sec.li = li;
        });
        bar.appendChild(list); count = el('div', 'bar-count'); bar.appendChild(count);
      }
      function updateBar() {
        var cur = Reveal.getCurrentSlide(); if (!cur || !count) return;
        sections.forEach(function (sec, k) {
          sec.fill.style.width = (k < cur._sec ? 100 : k === cur._sec ? Math.round(100 * cur._pos / sec.count) : 0) + '%';
          sec.li.classList.toggle('is-current', k === cur._sec); sec.li.classList.toggle('is-done', cur._sec > k);
        });
        count.textContent = (slides.indexOf(cur) + 1) + ' / ' + slides.length;
        bar.classList.toggle('is-hidden', cur._sec === -1 || cur.dataset.bar === 'hide' || !sections.length);
      }
      function placeBar() {
        var s = Reveal.getScale(), box = document.querySelector('.reveal');
        bar.style.setProperty('--deck-scale', s); bar.style.width = (1280 * s) + 'px';
        bar.style.left = Math.max(0, (box.offsetWidth - 1280 * s) / 2) + 'px';
        bar.style.bottom = Math.max(0, (box.offsetHeight - 720 * s) / 2) + 'px';
      }
      /* Library animations on a slide (data-trigger="manual") play each time their slide shows; host-motion.js keeps
         them in their end state until then, and in export and print. */
      function playMotion(slide) {
        if (!window.ItemMotion || !slide) return;
        Array.prototype.forEach.call(slide.querySelectorAll('[data-item^="AN-"][data-trigger="manual"]'), function (el) { window.ItemMotion.play(el); });
      }
      Reveal.on('ready', function () { placeBar(); buildBar(); updateBar(); if (window.ItemHost) window.ItemHost.draw(); playMotion(Reveal.getCurrentSlide()); });
      /* a freeform item draws to its box's size: draw it again when its slide shows (hidden slides have no size) */
      function drawFree(slide) { if (window.ItemHost && window.ItemHost.drawOne && slide) Array.prototype.forEach.call(slide.querySelectorAll('.chart[data-draw]'), function (b) { window.ItemHost.drawOne(b); }); }
      Reveal.on('slidechanged', function (e) { updateBar(); playMotion(e.currentSlide); drawFree(e.currentSlide); });
      Reveal.on('resize', placeBar);
    })();`;

function shell(o) {
  return `<!doctype html>
<!-- Built by deck.js from the files in slides/. Edit those, then run deck.js build: changes made here are lost. -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(o.title)}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reset.css">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.css">
  <link rel="stylesheet" href="styles.css">
${o.css ? `  <style id="item-css">\n${o.css}\n  </style>\n` : ''}  <script src="https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js"></script>
${(o.srcs || []).map(u => `  <script src="${u}"></script>\n`).join('')}</head>
<body>
  <div class="reveal">
    <div class="slides">
<!-- SLIDES:START -->
${o.slides}
<!-- SLIDES:END -->
    </div>
    <div class="section-bar is-hidden" aria-label="Progress"></div>
  </div>
  <script src="https://cdn.jsdelivr.net/npm/reveal.js@5.1.0/dist/reveal.js"></script>
  <script id="deck-engine">
    ${ENGINE}
  </script>
${o.motion ? `  <script id="host-motion">\n${o.motion}\n  </script>\n` : ''}${o.js.map(j => `  <script class="item-js">\n${j}\n  </script>\n`).join('')}${(o.maps || []).map(m => `  <script class="item-map">\n${m}\n  </script>\n`).join('')}  <script id="host-runtime">
${o.runtime}
  </script>
</body>
</html>
`;
}

/* A slide file: the <section>, then any <style> and <script> of its own. */
function splitSlide(text, file) {
  const a = text.indexOf('<section'), b = text.lastIndexOf('</section>');
  if (a === -1 || b === -1) return { file, section: '', styles: [], scripts: [], bad: 'no <section> ... </section>' };
  const outside = text.slice(0, a) + text.slice(b + 10);
  const styles = [...outside.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1].trim()).filter(Boolean);
  const scripts = [...outside.matchAll(/<script(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1].trim()).filter(Boolean);
  // a freeform item's drawing library: <script src="..."> in the slide file, loaded once in the deck's head when it is one of
  // the design library's pinned files (pinnedScripts); checkStatic reports any other address
  const srcs = [...outside.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/g)].map(m => m[1]);
  return { file, section: text.slice(a, b + 10), styles, scripts, srcs, offset: (text.slice(0, a).match(/\n/g) || []).length };
}

/* The library's host files, kept current in the deck when the library is found (the deck keeps its copies otherwise):
   host-runtime.js and host-motion.js beside the deck, host.css inside styles.css. */
function refreshHost(dir) {
  const l = findLibrary(dir, null, true);
  if (!l) return;
  // compared and written by writeText: the library's copy and the deck's can carry different line endings (CRLF on Windows)
  ['host-runtime.js', 'host-motion.js'].forEach(f => { const s = inLib(l, f); if (fs.existsSync(s)) writeText(path.join(dir, f), fs.readFileSync(s, 'utf8')); });
  const css = path.join(dir, 'styles.css'), host = inLib(l, 'host.css');
  if (!fs.existsSync(css) || !fs.existsSync(host)) return;
  const text = fs.readFileSync(css, 'utf8').replace(/\r\n/g, '\n'), mark = '/* ---- host.css, copied from the design library ---- */', end = '/* ---- library items on a slide (deck.js) ---- */';
  const a = text.indexOf(mark), b = text.indexOf(end);
  if (a === -1 || b === -1) return;
  writeText(css, text.slice(0, a + mark.length) + '\n' + fs.readFileSync(host, 'utf8').replace(/\r\n/g, '\n').trim() + '\n\n' + text.slice(b));
}
/* A change to one slide rebuilds presentation.html unless --no-build is given: workers changing slides side by side
   each pass it, and one build runs when every change is in. */
const NOT_BUILT = 'The deck was not rebuilt (--no-build): run build when every change is in.';
function rebuild(a, dir) { if (a.opt['no-build']) return NOT_BUILT; build(dir, true); return 'presentation.html rebuilt.'; }
/* The deck's page and its parts, from the slide files. Writes nothing (build writes the page; dev serves it with dev marks). */
function render(dir, opt) {
  const files = slideFiles(dir);
  const rt = path.join(dir, 'host-runtime.js'), mo = path.join(dir, 'host-motion.js');
  if (!fs.existsSync(rt)) stop(`${rt} is missing and no design library was found to copy it from`);
  const parts = files.map(f => splitSlide(fillText(fs.readFileSync(path.join(dir, 'slides', f), 'utf8'), { dev: !!(opt && opt.dev) }).text, f));   // placeholders in the words filled from the slide's data
  const uniq = a => [...new Set(a)];
  const moving = parts.some(p => /data-item="AN-/.test(p.section));
  if (moving && !fs.existsSync(mo)) stop(`${mo} is missing and no design library was found to copy it from`);
  const pinned = pinnedScripts(dir) || [];   // any other script address stays out of the deck; checkStatic says so
  const html = shell({
    title: titleOf(dir),
    css: uniq(parts.flatMap(p => p.styles)).join('\n'),
    js: uniq(parts.flatMap(p => p.scripts)),
    srcs: uniq(parts.flatMap(p => p.srcs || [])).filter(u => pinned.includes(u)),
    motion: moving ? fs.readFileSync(mo, 'utf8').trim() : '',
    runtime: fs.readFileSync(rt, 'utf8').trim(),
    // maps the slides draw (maps/<name>.js, copied by add): once each, before host-runtime.js registers them
    maps: fs.existsSync(path.join(dir, 'maps')) ? fs.readdirSync(path.join(dir, 'maps')).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(dir, 'maps', f), 'utf8').trim()) : [],
    slides: parts.map(p => `<!-- slides/${p.file} -->\n${p.section}`).join('\n\n'),
  });
  return { html, parts, files };
}
function build(dir, quiet) {
  refreshHost(dir);
  const { html, parts, files } = render(dir);
  writeText(path.join(dir, 'presentation.html'), html);   // slide files and host copies checked out with CRLF come in beside LF text: one ending, unwritten when unchanged
  const problems = checkStatic(dir, parts);
  if (quiet) return problems;
  console.log(`Built ${path.join(dir, 'presentation.html')}: ${files.length} slide${files.length === 1 ? '' : 's'}.`);
  if (problems.length) console.log(`\n${problems.length} to fix (file:line):\n${problems.map(p => '  ' + p).join('\n')}`);
  else console.log('Static checks: nothing to fix.');
  const typed = typedWarning(dir, files);
  if (typed) console.log(typed);
  console.log(`\nNext: ${ME} check "${dir}"   then   node "${path.join(__dirname, 'screenshot.js')}" "${dir}"`);
  return problems;
}

/* ---------------------------------------------------------------- checks without a browser */
function checkChart(o) {
  const out = [];
  const series = [].concat(o.series || []);
  if (!series.length) return ['chart has no series yet'];
  const cat = [].concat(o.xAxis || [], o.yAxis || []).find(a => a && a.type === 'category' && Array.isArray(a.data));
  const isTime = cat && cat.data.length && cat.data.filter(d => PERIOD.test(String(d && d.value !== undefined ? d.value : d))).length >= cat.data.length / 2;
  if (series.length > 4 && !series.every(s => s.stack)) out.push(`${series.length} series; a slide reads 4 at most`);
  series.forEach((s, i) => {
    if (!s.type) out.push(`series ${i + 1} has no "type"`);
    if (!Array.isArray(s.data) || !s.data.length) { if (!(s.itemStyle && s.itemStyle.opacity === 0)) out.push(`series ${i + 1}${s.name ? ' (' + s.name + ')' : ''} has no data`); return; }
    const limit = s.type === 'pie' ? 5 : isTime ? 24 : 12;
    if (s.type !== 'heatmap' && s.data.length > limit) out.push(`series ${i + 1} has ${s.data.length} ${isTime ? 'periods' : 'points'}; a slide reads ${limit} (${isTime ? 'use quarters' : 'group the rest as Other'})`);
  });
  if (o.tooltip && o.tooltip.show !== false && !o.tooltip.formatter) out.push('"tooltip" is set by the deck; remove it from the chart');
  if (o.toolbox || o.dataZoom || o.timeline || o.brush) out.push('toolbox, dataZoom, timeline and brush are for exploring; remove them');
  const nums = series.flatMap(s => (s.data || []).map(d => (d && typeof d === 'object' && !Array.isArray(d) ? d.value : d)).flat()).filter(v => typeof v === 'number');
  const big = nums.some(v => Math.abs(v) >= 10000);
  [].concat(o.xAxis || [], o.yAxis || []).forEach(a => {
    if (a && a.type === 'value' && a.show !== false && big && !(a.axisLabel && a.axisLabel.formatter)) out.push('value axis shows raw numbers: give its axisLabel a formatter ("${value:short}", "{value:comma}", "{value}%")');
  });
  series.forEach((s, i) => { if (s.label && s.label.show && big && !s.label.formatter && !(s.data || []).every(d => d && d.label && d.label.formatter)) out.push(`series ${i + 1} labels show raw numbers: give its label a formatter ("\${c:short}", "{c:comma}")`); });
  /* label formats that do not suit their values: a token the deck cannot read (printed as typed), a % on values in the thousands */
  const formatters = [];
  const look = (x, where) => { if (x && typeof x === 'object') { if (typeof x.formatter === 'string') formatters.push({ f: x.formatter, where }); } };
  series.forEach((s, i) => { look(s.label, i); look(s.endLabel, i); (s.data || []).forEach(d => d && typeof d === 'object' && !Array.isArray(d) && look(d.label, i)); if (s.markLine) look(s.markLine.label, -1); });
  ['xAxis', 'yAxis'].forEach(k => [].concat(o[k] || []).forEach((a, i) => a && look(a.axisLabel, { axis: k, i })));
  const valuesOf = (i, k) => (series[i] ? (series[i].data || []).map(d => { const v = d && typeof d === 'object' && !Array.isArray(d) ? d.value : d; return Array.isArray(v) ? v[k === undefined ? v.length - 1 : k] : v; }) : nums).filter(v => typeof v === 'number');
  const axisValues = w => series.map((s, i) => ((s[`${w.axis}Index`] || 0) === w.i && s.type !== 'scatter' ? valuesOf(i) : [])).flat();
  formatters.forEach(({ f, where }) => {
    for (const m of f.matchAll(/\{(c|value|a|b|@\[\d+\])(?::([^}]*))?\}/g)) if (m[2] !== undefined && !/^(short|comma)$/.test(m[2])) out.push(`label format "${f}" prints "${m[0]}" as typed: use {c:short}, {c:comma}, {c} or {value}`);
    const pct = f.match(/\{(c|value|@\[(\d+)\])(?::\w+)?\}\s*%/);
    if (pct) {
      const vs = where && where.axis ? axisValues(where) : where === -1 ? nums : valuesOf(where, pct[2] !== undefined ? +pct[2] : undefined);
      if (vs.some(v => Math.abs(v) >= 1000)) out.push(`label format "${f}" puts % after values in the thousands: give it a format that suits them ("\${c:short}", "{c:comma}")`);
    }
  });
  const ends = series.filter(s => s.type === 'line' && s.endLabel && s.endLabel.show);
  const right = o.grid && !Array.isArray(o.grid) ? o.grid.right : undefined;
  if (ends.length && !(typeof right === 'number' && right >= 60)) out.push('line end labels need room: set "grid": {"right": 130, ...}');
  return out;
}
function lineAt(text, idx) { return (text.slice(0, idx).match(/\n/g) || []).length + 1; }
/* The visible wording of a library item (slide, chart, table, card, animation): every element's own text. */
const normText = t => unesc(String(t).replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ').replace(/&#\d+;/g, ' ')).replace(/^\s*WORD:\s*/, '').replace(/\s+/g, ' ').trim();
const SAMPLE_CACHE = {};
function sampleTexts(libFolder, id) {
  if (SAMPLE_CACHE[id]) return SAMPLE_CACHE[id];
  const set = new Set();
  try {
    const I = require(inLib(libFolder, 'item.js'));
    walk(parse(I.copyOf(I.get(id)).html), n => {
      if (n.raw !== undefined) return false;
      const t = normText((n.children || []).filter(c => typeof c === 'string').join(' '));
      if (t.length >= 4 && /[a-z]{3}/i.test(t)) set.add(t);
    });
  } catch (e) { /* not in this library */ }
  return (SAMPLE_CACHE[id] = set);
}
function sampleWording(libFolder, text) {
  const ids = [...new Set([...text.matchAll(/data-(?:from|item)="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)).filter(x => /^[A-Z]{2}-\d{2,}$/.test(x)))];
  const samples = new Set(ids.flatMap(i => [...sampleTexts(libFolder, i)]));
  const out = [], seen = new Set();
  if (!samples.size) return out;
  walk(parse(text), n => {
    if (n.raw !== undefined || attr(n, 'data-rows') !== null || attr(n, 'data-spot') === 'kicker') return false;   // scripts and data rows hold data; the kicker is the section name
    const own = (n.children || []).filter(c => typeof c === 'string').join(' '), t = normText(own);
    if (t && samples.has(t) && !seen.has(t) && !/^\s*WORD:/.test(own.trim())) { seen.add(t); out.push(t); }
  });
  return out;
}
/* The wording check: every slide's visible text, by spot, against the shared list. WORD: lines have their own check. */
let WORDS = null;
function loadWording(libFolder) {
  if (WORDS) return WORDS;
  let d = null;
  try { if (libFolder && fs.existsSync(inLib(libFolder, 'wording.json'))) d = JSON.parse(fs.readFileSync(inLib(libFolder, 'wording.json'), 'utf8')); } catch (e) { d = null; }
  if (!d || typeof d !== 'object') d = WORDING;
  const fix = s => String(s).replace(/\x08/g, '\\b');   // a JSON "\b" is a backspace; the list means a word edge
  const rx = (p, edge) => { try { return new RegExp(edge ? `(?<![\\w])${fix(p)}(?![\\w])` : fix(p), 'i'); } catch (e) { return null; } };
  WORDS = {
    dashes: (d.long_dashes || []).map(String).filter(Boolean),
    phrases: (d.phrases || []).map(p => [p, rx(p, true)]).filter(x => x[1]),
    patterns: (d.patterns || []).filter(x => x && x.pattern).map(x => [x.name || x.pattern, rx(x.pattern)]).filter(x => x[1]),
    unfilled: (d.unfilled || []).filter(p => !/WORD/.test(p)).map(p => rx(p)).filter(Boolean),
    evidence: (d.needs_evidence || []).map(p => rx(p, true)).filter(Boolean),
  };
  return WORDS;
}
const snip = (t, i) => { const a = Math.max(0, i - 35); return (a ? '...' : '') + t.slice(a, a + 90) + (a + 90 < t.length ? '...' : ''); };
/* Visible text of a slide, by its nearest spot (scripts, styles and table data rows left out). */
function spotTexts(section) {
  const buckets = new Map();
  const go = (n, label) => {
    if (typeof n === 'string') { if (n.trim()) buckets.set(label, (buckets.get(label) || '') + ' ' + n); return; }
    if (n.comment || n.raw !== undefined || attr(n, 'data-rows') !== null) return;
    const s = attr(n, 'data-spot');
    (n.children || []).forEach(c => go(c, s || label));
  };
  go(parse(section), 'slide');
  return [...buckets].map(([k, v]) => [k, unesc(v.replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, c) => String.fromCharCode(+c))).replace(/\s+/g, ' ').trim()]).filter(x => x[1]);
}
function wordingProblems(f, text, section, libFolder) {
  const W = loadWording(libFolder), out = [], seen = new Set();
  spotTexts(section).forEach(([spot, t]) => {
    const i0 = text.indexOf(`data-spot="${spot}"`), at = i0 >= 0 ? `:${lineAt(text, i0)}` : '';
    const hits = W.dashes.filter(d => t.includes(d)).map(d => [`a long dash ("${d}")`, t.indexOf(d)]);
    W.phrases.forEach(([p, r]) => { const m = r.exec(t); if (m) hits.push([`the phrase "${p}"`, m.index]); });
    W.patterns.forEach(([n, r]) => { const m = r.exec(t); if (m) hits.push([`"${n}"`, m.index]); });
    W.unfilled.forEach(r => { const m = r.exec(t); if (m && !(FILL_SPOT.test(spot) && new RegExp(`^${PH_SRC}$`).test(m[0]))) hits.push([`unfilled "${m[0]}"`, m.index]); });   // a placeholder left in a words spot has its own line
    hits.forEach(([what, i]) => { const l = `${f}${at} wording: ${spot}: ${what} in "${snip(t, i)}"`; if (!seen.has(l)) { seen.add(l); out.push(l); } });
    W.evidence.forEach(r => { const m = r.exec(t); if (m) out.push(`${f}${at} check this is supported: ${spot}: "${m[0]}" in "${snip(t, m.index)}". Say what shows it (a test, a range, a comparison) or use a plainer word`); });
  });
  return out;
}
/* deck.js check: a slide holding a chart, table or hero card whose commentary (bullets and text spots) is empty or still
   sample wording. Only slides with such a visual are looked at; title, agenda, divider and statement slides never are. */
function commentaryProblems(dir, files, libFolder) {
  const out = [];
  files.forEach(f => {
    const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8'), p = splitSlide(text, f);
    if (!p.section) return;
    let visual = null;
    const notes = [];
    walk(parse(p.section), n => {
      if (n.raw !== undefined) return false;
      const spot = attr(n, 'data-spot') || '', item = attr(n, 'data-item') || '';
      if (/^(chart|table)(-\d+)?$/.test(spot) || /^(CT|TB|HC)-\d/.test(item)) { visual = visual || spot || item; return false; }   // the visual's own words are not commentary
      if (/^(bullets|text)(-\d+)?$/.test(spot)) { notes.push(n); return false; }
    });
    if (!visual) return;
    const ids = [...new Set([...p.section.matchAll(/data-(?:from|item)="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)).filter(x => /^[A-Z]{2}-\d{2,}$/.test(x)))];
    const samples = new Set(libFolder ? ids.flatMap(i => [...sampleTexts(libFolder, i)]) : []);
    const real = notes.some(n => {
      const lis = []; walk(n, x => { if (x.tag === 'li') { lis.push(x); return false; } });
      return (lis.length ? lis : [n]).some(x => { const raw = textOf(x).replace(/\s+/g, ' ').trim(); return raw && !/^WORD:/.test(raw) && !samples.has(normText(raw)); });
    });
    if (real) return;
    const at = (text.match(/data-spot="(bullets|text)/) || {}).index;
    out.push(notes.length
      ? `slides/${f}${at !== undefined ? ':' + lineAt(text, at) : ''} commentary: the slide holds a ${/^(CT|TB|HC)/.test(visual) ? 'chart, table or hero card' : visual.replace(/-\d+$/, '')} and its bullets and text spots are empty or still sample wording. Say what the reader should take from it there`
      : `slides/${f} commentary: the slide holds a ${/^(CT|TB|HC)/.test(visual) ? 'chart, table or hero card' : visual.replace(/-\d+$/, '')} and no bullets or text spot to say what it shows. Use a library slide with one, or add <p data-spot="text"> beside it`);
  });
  return out;
}
// A note, not a problem: headlines that hold no digit. Slides with no chart, table or figure of their own (a title, a section divider, a quote) are left out.
function checkStatic(dir, parts) {
  const out = [], ids = {}, libFolder = findLibrary(dir, null, true), pinned = pinnedScripts(dir);
  parts.forEach(p => {
    const f = `slides/${p.file}`;
    if (p.bad) { out.push(`${f}: ${p.bad}`); return; }
    (p.srcs || []).filter(u => !pinned || !pinned.includes(u)).forEach(u => out.push(`${f}: <script src="${u}"> is not loaded: ${pinned
      ? 'a slide loads only the pinned drawing-library files listed in the design library\'s support/item.js LIBRARIES (a new library: add its row there)'
      : 'no design library was found to check it against the pinned files in its support/item.js LIBRARIES'}`));
    const text = fs.readFileSync(path.join(dir, 'slides', p.file), 'utf8');
    const id = (p.section.match(/<section\b[^>]*\bid="([^"]*)"/) || [])[1];
    if (!id) out.push(`${f}: the <section> has no id`);
    else if (ids[id]) out.push(`${f}: id "${id}" is also used by slides/${ids[id]}`); else ids[id] = p.file;
    const manual = new Set();
    const routes = s => `name a column (change "MANUAL ${s}" to it) and run ${ME} refill "${dir}" ${id}; or type the figures and change data-manual="${s}" to data-typed="${s}" (add-a-slide.md, "Acting on a MANUAL line")`;
    for (const m of text.matchAll(/data-manual="([^"]*)"/g)) m[1].split(/\s+/).filter(Boolean).forEach(s => { manual.add(s); out.push(`${f}:${lineAt(text, m.index)} MANUAL: ${s} is not filled from data yet - ${routes(s)}`); });
    const typedSlots = new Set([...text.matchAll(/data-typed="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)));
    text.split('\n').forEach((l, i) => {
      for (const m of l.matchAll(/MANUAL ([a-z][a-z0-9-]*)/g)) if (!manual.has(m[1])) { manual.add(m[1]); out.push(`${f}:${i + 1} MANUAL: ${m[1]} is on placeholder data${typedSlots.has(m[1]) ? ' (marked data-typed, but "MANUAL ' + m[1] + '" is still there)' : ''} - ${routes(m[1])}`); }
      if (/WORD/.test(l)) out.push(`${f}:${i + 1} to reword: ${l.trim().slice(0, 110)}`);
      else if (/\bdata-sample\b/.test(l)) out.push(`${f}:${i + 1} sample values from the library: fill it (add with a chart id and --data) or edit its data, then delete data-sample`);
      else if (SAMPLE.test(l) && !/application\/json|^\s*[{"]/.test(l)) out.push(`${f}:${i + 1} library sample text: ${l.trim().slice(0, 90)}`);
    });
    if (libFolder) sampleWording(libFolder, p.section).forEach(t => {
      const i = text.split('\n').findIndex(l => normText(l.replace(/<[^>]+>/g, ' ')).includes(t.slice(0, 40)));
      out.push(`${f}${i >= 0 ? ':' + (i + 1) : ''} still the library sample's wording: "${t.slice(0, 80)}${t.length > 80 ? '...' : ''}"`);
    });
    wordingProblems(f, text, p.section, libFolder).forEach(x => out.push(x));
    fillText(text).problems.forEach(q => out.push(`${f}:${q.line} figure: ${q.spot}: ${q.ph} left as written: ${q.why}. ${ME} show "${dir}" ${id || p.file} lists the metrics`));
    const wordsData = [...text.matchAll(/<div\b[^>]*\bdata-words\b[^>]*>/g)].map(m => [m.index, elementEnd(text, m.index)]);   // data kept for the words: never drawn
    for (const m of text.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
      const at = lineAt(text, m.index), words = wordsData.some(([x, y]) => m.index > x && (y === -1 || m.index < y));
      let o;
      try { o = JSON.parse(m[1]); } catch (e) { out.push(`${f}:${at} ${words ? 'the data for the words' : 'chart JSON'} is not valid: ${e.message}`); continue; }
      if (words) continue;
      if (SAMPLE.test(m[1])) out.push(`${f}:${at} chart still holds library sample labels (Group A, Measure A ...)`);
      checkChart(o).forEach(w => out.push(`${f}:${at} ${w}`));
    }
    let still = p.section;   // an animation's own buttons belong to it; everything else on a slide is fixed
    for (const m of [...p.section.matchAll(/<div\b[^>]*\bdata-item="AN-[^"]*"[^>]*>/g)].reverse()) { const e = elementEnd(p.section, m.index); if (e !== -1) still = still.slice(0, m.index) + still.slice(e); }
    for (const m of still.matchAll(/<(select|input|button|details|iframe|textarea)\b/g)) out.push(`${f}:${lineAt(text, text.indexOf(m[0]))} <${m[1]}> on a slide: a slide shows one fixed cut, no controls`);
    const h = p.section.match(/data-spot="headline"[^>]*>([\s\S]*?)<\/h[12]>/);
    if (h && h[1].replace(/<[^>]+>/g, '').trim().length > 120) out.push(`${f}: headline over 2 lines (120 characters)`);
    for (const m of text.matchAll(/data-source="([^"]+)"/g)) { const s = unesc(m[1]); const where = s.split('::')[0]; if (!fs.existsSync(path.resolve(dir, where))) out.push(`${f}:${lineAt(text, m.index)} data-source "${s}" not found from the deck folder`); }
  });
  return out;
}

/* ---------------------------------------------------------------- data */
const toNum = v => (typeof v === 'string' && /^\s*-?\d+(\.\d+)?([eE][-+]?\d+)?\s*$/.test(v) ? Number(v) : v);
function readTable(file) {
  const t = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  let rows;
  if (/\.json$/i.test(file)) {
    rows = JSON.parse(t);
    if (!Array.isArray(rows)) rows = rows && Array.isArray(rows.rows) ? rows.rows : stop(`${file} is not a list of rows`);
  } else {
    const lines = t.split(/\r?\n/).filter(l => l.trim());
    const cells = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
    const head = cells(lines[0] || '').map(h => h.trim());
    rows = lines.slice(1).map(l => { const c = cells(l), r = {}; head.forEach((h, i) => { r[h] = c[i] === undefined ? '' : c[i]; }); return r; });
  }
  return rows.map(r => { const o = {}; Object.keys(r).forEach(k => { o[k] = toNum(r[k]); }); return o; });
}
function runReport(folder, analytic, table) {
  const go = a => {
    const cmd = ['run.py', 'data', a, ...(table ? [table] : []), '--json'];
    let r = spawnSync('python', cmd, { cwd: folder, encoding: 'utf8' });
    if (r.error) r = spawnSync('python3', cmd, { cwd: folder, encoding: 'utf8' });
    const s = r.stdout || '', at = Math.min(...['[', '{'].map(c => { const i = s.indexOf(c); return i === -1 ? 1e9 : i; }));
    try { r.rows = at < 1e9 ? JSON.parse(s.slice(at)) : null; } catch (e) { r.rows = null; }
    return r;
  };
  let r = go(analytic);
  if ((r.status || !Array.isArray(r.rows)) && /^s\d+_/.test(analytic)) r = go(analytic.replace(/^s\d+_/, ''));
  if (r.status || !Array.isArray(r.rows)) {
    const said = ((r.stderr || '') + (r.stdout || '')).trim().split(/\r?\n/).filter(l => /STOP|Error|It has/i.test(l)).slice(-2).join(' / ');
    stop(`python run.py data ${analytic}${table ? ' ' + table : ''} failed in ${folder}: ${said || 'no rows'}\nSee what it offers: ${ME} add <deck> CT-34 --from "${folder}"`);
  }
  return r.rows.map(x => { const o = {}; Object.keys(x).forEach(k => { o[k] = toNum(x[k]); }); return o; });
}
/* A report folder as typed: from here, the deck folder, or the project root (nearest folder above with a CLAUDE.md). */
function reportFolder(given, dir) {
  const g = given.trim().replace(/^["']|["']$/g, '').replace(/[\\/]+$/, '') || '.';
  let root = dir;
  for (let d = dir, i = 0; i < 8; i++, d = path.dirname(d)) if (fs.existsSync(path.join(d, 'CLAUDE.md'))) { root = d; break; }
  const tried = [...new Set([path.resolve(g), path.resolve(dir, g), path.resolve(root, g)])];
  const hit = tried.find(d => fs.existsSync(path.join(d, 'run.py')));
  if (!hit) stop(`no report folder (run.py) for "${given}". Looked in:\n  ${tried.join('\n  ')}`);
  return hit;
}
/* Every section's tables and columns, with the section's title and description when the report's list gives them. */
function catalog(folder) {
  const py = args => { let r = spawnSync('python', ['run.py', ...args], { cwd: folder, encoding: 'utf8' }); if (r.error) r = spawnSync('python3', ['run.py', ...args], { cwd: folder, encoding: 'utf8' }); return ((r.stdout || '') + '\n' + (r.stderr || '')).split(/\r?\n/); };
  const lines = [];
  const read = (src, withTitles) => {
    let about = '';
    src.forEach(l => {
      const s = l.match(/^\s*\d+\.\s+(\S+?)(?:\.py)?\s+\S+\s+(.*?)\s+\|\s+(.*)$/);
      if (s) { about = `${s[1]}: "${s[2].trim()}" | ${s[3].trim()}`; return; }
      const m = l.match(/^\s*(\w+)\(\): (.*)$/);
      if (!m) return;
      [...m[2].matchAll(/table (\S+) \[([^\]]*)\]/g)].forEach(t => lines.push(`  ${m[1]}::${t[1]}   columns: ${t[2]}${withTitles && about ? `\n      ${about}` : ''}`));
      about = '';
    });
  };
  read(py(['list']), true);
  if (!lines.length) read(py(['data']), false);
  return lines.length ? lines.join('\n') : '  (run.py listed nothing; run python run.py list there)';
}
/* The source a slide records: a file path, or "<report folder>::<section>[::<table>]", relative to the deck folder. */
function loadSource(src, dir) {
  if (src.includes('::')) {
    const [f, a, t] = src.split('::').map(s => s.trim());
    const folder = path.resolve(dir, f);
    if (!fs.existsSync(path.join(folder, 'run.py'))) stop(`report folder ${folder} not found (data-source "${src}")`);
    return { rows: runReport(folder, a, t), label: `${path.basename(folder)} report, ${a.replace(/^s\d+_/, '')}${t ? ' ' + t : ''}` };
  }
  const file = path.resolve(dir, src);
  if (!fs.existsSync(file)) stop(`data file ${file} not found (data-source "${src}" is read from the deck folder)`);
  return { rows: readTable(file), label: path.basename(file) };
}
function parseShape(s) {
  if (!s) return null;
  const o = {};
  s.split(';').map(x => x.trim()).filter(Boolean).forEach(x => { const [k, v] = x.split('='); o[k.trim()] = v === undefined ? true : v.trim(); });
  return o.by || o.top || o.order ? o : null;
}
const shapeText = sh => [sh.by ? `agg=${sh.agg}` : '', sh.by ? `by=${sh.by}` : '', sh.month ? 'month' : '', sh.split ? `split=${sh.split}` : '', sh.split ? `value=${sh.value}` : '',
  sh.order ? `order=${sh.order}` : '', sh.top ? `top=${sh.top}` : ''].filter(Boolean).join('; ');
/* Raw rows: summed (or averaged) by one column, days as months when asked; with split, one column per group of
   another column (value is the column summed); then the first `top` rows. */
function applyShape(rows, sh) {
  if (!sh) return rows;
  let out = rows;
  if (sh.by) {
    [sh.by, sh.split, sh.value].filter(Boolean).forEach(c => { if (rows.length && !(c in rows[0])) stop(`the data has no column "${c}" (data-shape); columns: ${Object.keys(rows[0]).join(', ')}`); });
    const key = r => { let v = r[sh.by]; if (sh.month && typeof v === 'string' && ISO_DAY.test(v)) v = v.slice(0, 7); return v; };
    const empty = v => v === undefined || v === null || v === '';
    const groups = new Map();
    rows.forEach(r => { const k = key(r); if (empty(k)) return; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
    const agg = vs => { const s = vs.reduce((a, b) => a + b, 0); return sh.agg === 'mean' ? s / (vs.length || 1) : s; };
    if (sh.split) {
      const tot = new Map();
      rows.forEach(r => { const g = r[sh.split]; if (!empty(g) && typeof r[sh.value] === 'number') tot.set(String(g), (tot.get(String(g)) || 0) + r[sh.value]); });
      const parts = [...tot].sort((a, b) => b[1] - a[1]).map(x => x[0]);
      out = [...groups].map(([k, rs]) => { const o = { [sh.by]: k }; parts.forEach(p => { o[p] = agg(rs.filter(r => String(r[sh.split]) === p).map(r => r[sh.value]).filter(v => typeof v === 'number')); }); return o; });
      out.parts = parts;
    } else {
      const nums = Object.keys(rows[0] || {}).filter(c => c !== sh.by && rows.some(r => typeof r[c] === 'number'));
      out = [...groups].map(([k, rs]) => { const o = { [sh.by]: k, count: rs.length }; nums.forEach(c => { o[c] = agg(rs.map(r => r[c]).filter(v => typeof v === 'number')); }); return o; });
    }
    const parts = out.parts;
    if (sh.order === 'label') out.sort((a, b) => String(a[sh.by]).localeCompare(String(b[sh.by])));
    else if (sh.order) out.sort((a, b) => (Number(b[sh.order]) || 0) - (Number(a[sh.order]) || 0));
    out.parts = parts;
  }
  if (!sh.by && sh.order && sh.order !== 'label') out = out.slice().sort((a, b) => (toNumber(b[sh.order]) || 0) - (toNumber(a[sh.order]) || 0));   // largest first, no grouping
  if (sh.top && out.length > Number(sh.top)) { const parts = out.parts; out = out.slice(0, Number(sh.top)); out.parts = parts; }
  return out;
}
/* Numbers: % turns fractions into percents; whole formats round to whole numbers, $short and short too once
   values reach 100 (so $499 sits beside $1.2K, never $499.22); the rest keep two decimals. */
const WHOLE = f => f === '$0' || f === '0';
/* data-format: the item's number format, then any column's own after a semicolon ("$short; trend_pct=%.1"). A format may end in a
   decimal count (",.1"): cells and the words show that many decimals; chart labels and axes show the format without it. */
function fmtFor(fmt, col) {
  const parts = String(fmt || 'none').split(';').map(x => x.trim()).filter(Boolean);
  const own = col === undefined ? null : parts.find(p => p.includes('=') && p.slice(0, p.indexOf('=')).trim() === String(col));
  return own ? own.slice(own.indexOf('=') + 1).trim() : parts.find(p => !p.includes('=')) || 'none';
}
const fmtBase = f => String(f).replace(/\.[0-3]$/, '');
const fmtValid = f => f === 'none' || /^none\.[0-3]$/.test(f) || !!FORMATS[fmtBase(f)];
const fmtAllValid = fmt => String(fmt).split(';').map(x => x.trim()).filter(Boolean).every(p => fmtValid(p.includes('=') ? p.slice(p.indexOf('=') + 1).trim() : p));
function tidy(rows, cols, fmtAll) {
  cols.forEach(c => {
    const vs = rows.map(r => r[c]).filter(v => typeof v === 'number'), fmt = fmtBase(fmtFor(fmtAll, c));
    const pct = fmt === '%' && vs.length && vs.every(v => Math.abs(v) <= 1.5);
    const whole = WHOLE(fmt) || (/short/.test(fmt || '') && vs.some(v => Math.abs(v) >= 100));
    const k = pct ? 10 : whole ? 1 : 100;
    rows.forEach(r => { if (typeof r[c] === 'number') r[c] = Math.round((pct ? r[c] * 100 : r[c]) * k) / k; });
  });
  return rows;
}
function short(v) {
  const a = Math.abs(v), u = a >= 1e9 ? ['B', 1e9] : a >= 1e6 ? ['M', 1e6] : a >= 1e3 ? ['K', 1e3] : ['', 1], n = v / u[1];
  return n.toLocaleString('en-US', { maximumFractionDigits: u[1] === 1 ? (a >= 100 ? 0 : 2) : Math.abs(n) < 10 ? 1 : 0 }) + u[0];
}
function fmtNum(v, f) {
  if (typeof v !== 'number') return v;
  const dec = /^(.*)\.([0-3])$/.exec(String(f));   // a decimal count: that many decimals, always shown
  if (dec) return fmtFixed(v, { '$0': '$,', '0': ',', none: ',', '': ',' }[dec[1]] || dec[1], Number(dec[2]));
  const s = v < 0 ? '-' : '', a = Math.abs(v), comma = (x, d = 2) => x.toLocaleString('en-US', { maximumFractionDigits: d });
  if (f === '$short') return s + '$' + short(a);
  if (f === 'short') return s + short(a);
  if (f === '$0') return s + '$' + comma(Math.round(a), 0);
  if (f === '0') return s + comma(Math.round(a), 0);
  if (f === '$,') return s + '$' + comma(a);
  if (f === '%') return s + comma(Math.round(a * 10) / 10) + '%';
  return s + comma(a);
}
const FORMATS = {
  '$short': { c: '${c:short}', value: '${value:short}' }, short: { c: '{c:short}', value: '{value:short}' },
  '$0': { c: '${c:comma}', value: '${value:comma}' }, '0': { c: '{c:comma}', value: '{value:comma}' },
  '$,': { c: '${c:comma}', value: '${value:comma}' }, ',': { c: '{c:comma}', value: '{value:comma}' }, '%': { c: '{c}%', value: '{value}%' },
};
const FORMAT_NAMES = '$short, short, $0 (whole dollars), 0 (whole numbers), $, , , %, none; a decimal count after it (,.1 %.1) for cells and words; a column\'s own after a semicolon ("$short; trend_pct=%.1")';
function guessFormat(col, rows) {
  const vs = rows.map(r => r[col]).filter(v => typeof v === 'number');
  if (/paid|cost|amount|revenue|spend|premium|price|dollar|billed|allowed|charge/i.test(col)) return vs.some(v => Math.abs(v) >= 10000) ? '$short' : '$0';
  if (/rate|share|pct|percent|ratio/i.test(col)) return '%';
  return vs.some(v => Math.abs(v) >= 10000) ? 'short' : vs.some(v => Math.abs(v) >= 100) ? '0' : ',';
}

/* ---------------------------------------------------------------- charts: fill marks with "col", refill keeps edits */
function colsOfChart(o) { const out = []; const go = x => { if (Array.isArray(x)) return x.forEach(go); if (!x || typeof x !== 'object') return; if (typeof x.col === 'string') out.push(...x.col.split(',')); Object.values(x).forEach(go); }; go(o); return out; }
/* After the library's fill: write on each data object which column it holds, and give series readable names. */
function annotate(I, o, map, rows) {
  const count = {}, has = c => rows.length && c in rows[0];
  I.marks(o).forEach(m => {
    const spec = m.obj.slot, names = I.slotNames(spec);
    if (spec.includes(':')) { const c = (map[names[0]] || [])[0]; if (c !== undefined && has(c)) m.obj.col = c; return; }
    if (names.length > 1) { m.obj.col = names.map(n => (map[n] || [])[0]).join(','); return; }
    const cols = map[names[0]] || [];
    if (/^(category|value|time|log)$/.test(m.obj.type || '')) { if (cols[0] !== undefined) m.obj.col = cols[0]; return; }
    const k = count[names[0]] = (count[names[0]] || 0) + 1;
    if (cols[k - 1] !== undefined) { m.obj.col = cols[k - 1]; if (m.obj.type && m.obj.type !== 'value') m.obj.name = pretty(cols[k - 1]); }
  });
}
/* Axis names and titles hold the library sample's subject: scatter axes and category axes filled from a slot take their
   columns' names, the rest are marked to reword. */
function nameAxes(I, o, map) {
  const axes = k => [].concat(o[k] || []).filter(a => a && typeof a === 'object');
  const xy = ['xAxis', 'yAxis'].every(k => axes(k).length && axes(k).every(a => a.type === 'value'));   // a scatter of two measures: its axes take the columns' names
  const tuple = xy ? I.marks(o).map(m => I.slotNames(m.obj.slot)).find(n => n.length > 1) : null;
  ['xAxis', 'yAxis'].forEach((k, i) => axes(k).forEach(a => {
    if (typeof a.name !== 'string' || !a.name.trim() || a.show === false) return;
    const own = a.type === 'category' && typeof a.slot === 'string' && (map[I.slotNames(a.slot)[0]] || [])[0];   // the grouping's own column
    const col = own || (tuple && tuple[i] && (map[tuple[i]] || [])[0]);
    a.name = col && !/^MANUAL /.test(col) ? pretty(col) : `WORD: ${a.name}`;
  }));
  [].concat(o.title || []).forEach(t => { if (t && typeof t.text === 'string' && t.text.trim()) t.text = `WORD: ${t.text}`; });
}
/* Number formats on labels and value axes. pct: columns that are percents whatever the item's format (a worked-out share);
   an axis used only by those series reads in %. */
function formatChart(o, f, pct) {
  pct = pct || new Set();
  const series = [].concat(o.series || []);
  const fmtOf = s => FORMATS[typeof s.col === 'string' && pct.has(s.col) ? '%' : fmtBase(fmtFor(f, s.col))];
  series.forEach(s => {
    const F = fmtOf(s);
    if (!F || typeof s.col !== 'string' || s.col.includes(',')) return;
    if (s.label && s.label.show) s.label.formatter = F.c;
    if (s.endLabel && s.endLabel.show && typeof s.endLabel.formatter === 'string' && s.endLabel.formatter.includes('{c}')) s.endLabel.formatter = s.endLabel.formatter.replace(/\$?\{c\}%?/g, F.c);
  });
  ['xAxis', 'yAxis'].forEach(k => [].concat(o[k] || []).forEach((a, i) => {
    if (!a || a.type !== 'value' || a.show === false) return;
    const users = series.filter(s => (s[`${k}Index`] || 0) === i && typeof s.col === 'string');
    const F = users.length && users.every(s => pct.has(s.col)) ? FORMATS['%'] : FORMATS[fmtBase(fmtFor(f, users.length ? users[0].col : undefined))];
    if (F) a.axisLabel = Object.assign({}, a.axisLabel, { formatter: F.value });
  }));
}
function keepStyle(old, v) {
  if (!old || typeof old !== 'object' || Array.isArray(old) || !('value' in old)) return v;
  const o = JSON.parse(JSON.stringify(old)); o.value = v;
  if (o.label && typeof o.label.formatter === 'string' && !/\{/.test(o.label.formatter)) { delete o.label.formatter; if (!Object.keys(o.label).length) delete o.label; }
  return o;
}
/* Only the data of objects marked "col" changes: names, styles, axis ranges and formats stay as edited.
   An object with "col" and "figure" (first, sum, mean, max, min) takes that one number: a markLine entry's
   yAxis or xAxis, or the property named by "set". A series with "highlight" (a category name or a list)
   gets var(--blue) on those categories, whatever their position. */
const FIGURES = { first: v => v[0], sum: v => v.reduce((a, b) => a + b, 0), mean: v => v.reduce((a, b) => a + b, 0) / (v.length || 1), max: v => Math.max(...v), min: v => Math.min(...v) };
/* A category axis's labels as the data writes them: "codes" when the axis shows months in words (monthAxis), else its data. */
const catCodes = a => (Array.isArray(a.codes) && a.codes.length === a.data.length ? a.codes : a.data);
/* On add and refill: a category axis whose labels are all months (2024-10) shows them as "Oct 2024"; the codes stay in "codes", which
   placeholders, rows and highlights read. On the axis, "months": "long" shows "October 2024"; "months": false keeps the codes. A plain
   build never changes a stored slide. Data for the words is left as it is. */
function monthAxis(o) {
  const isCodes = arr => arr.length > 0 && arr.every(v => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v)));
  [].concat(o.xAxis || [], o.yAxis || []).forEach(a => {
    if (!a || typeof a !== 'object' || a.type !== 'category' || !Array.isArray(a.data)) return;
    const codes = isCodes(a.data) ? a.data.slice() : Array.isArray(a.codes) && a.codes.length === a.data.length ? a.codes.slice() : null;
    if (!codes) { delete a.codes; return; }
    if (a.months === false) { a.data = codes; delete a.codes; return; }
    a.codes = codes;
    a.data = codes.map(v => { const [y, m] = String(v).split('-'); return `${(a.months === 'long' ? MONTHS_LONG : MONTHS)[m - 1]} ${y}`; });
  });
}
function highlightSeries(o) {
  const cat = [].concat(o.xAxis || [], o.yAxis || []).find(a => a && a.type === 'category' && Array.isArray(a.data));
  if (!cat) return;
  [].concat(o.series || []).forEach(s => {
    if (!s || s.highlight === undefined || !Array.isArray(s.data)) return;
    const want = [].concat(s.highlight).map(String);
    s.data = s.data.map((d, k) => {
      const v = d && typeof d === 'object' && !Array.isArray(d) ? d.value : d;
      return want.includes(String(cat.data[k])) || want.includes(String(catCodes(cat)[k])) ? { value: v, itemStyle: { color: s.highlightColor || 'var(--blue)' } } : v;
    });
  });
}
function refillChart(o, rows, fmt) {
  const has = c => rows.length && c in rows[0];
  const col = c => { const v = rows.map(r => (r[c] === '' || r[c] === undefined ? null : r[c])); while (v.length && v[v.length - 1] === null) v.pop(); return v; };
  const missing = new Set();
  const go = x => {
    if (Array.isArray(x)) return x.forEach(go);
    if (!x || typeof x !== 'object') return;
    if (typeof x.col === 'string' && typeof x.figure === 'string') {
      if (!has(x.col)) missing.add(x.col);
      else {
        const vs = col(x.col).filter(v => typeof v === 'number'), f = FIGURES[x.figure] || FIGURES.first;
        const prop = x.set || ('yAxis' in x ? 'yAxis' : 'xAxis' in x ? 'xAxis' : 'value');
        const xf = fmtBase(fmtFor(fmt, x.col)), k = WHOLE(xf) || (/short/.test(xf) && vs.some(v => Math.abs(v) >= 100)) ? 1 : 100;   // rounded as the item's format reads
        if (vs.length) x[prop] = Math.round(f(vs) * k) / k;
      }
      return;
    }
    if (typeof x.col === 'string') {
      const cs = x.col.split(',').map(s => s.trim());
      cs.forEach(c => { if (!has(c)) missing.add(c); });
      if (cs.every(has)) {
        if (typeof x.slot === 'string' && x.slot.includes(':')) x[x.slot.split(':')[1]] = col(cs[0]).find(v => v !== null);
        else if (cs.length > 1) { const old = x.data || []; x.data = rows.map(r => cs.map(c => r[c])).filter(t => t.every(v => v !== '' && v !== undefined && v !== null)).map((t, i) => keepStyle(old[i], t)); }
        else if (x.type === 'category') x.data = [...new Set(col(cs[0]).filter(v => v !== null).map(String))];
        else if (/^(value|time|log)$/.test(x.type || '')) x.data = col(cs[0]);
        else { const old = x.data || []; x.data = col(cs[0]).map((v, k) => keepStyle(old[k], v)); }
      }
    }
    Object.keys(x).forEach(k => { if (k !== 'data' || x.type === undefined) go(x[k]); });   // a series' data is not walked; a markLine's is
  };
  go(o);
  highlightSeries(o);
  return [...missing];
}
/* One key per line, one series per line: short enough to read and edit. */
function prettyJson(o, ind) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return JSON.stringify(o);
  const lines = Object.keys(o).map(k => {
    const v = o[k];
    if (Array.isArray(v) && (v.length > 1 || (k === 'series' && v.length)) && v.every(x => x && typeof x === 'object' && !Array.isArray(x))) return `${ind}  "${k}": [\n${v.map(x => `${ind}    ${JSON.stringify(x)}`).join(',\n')}\n${ind}  ]`;
    return `${ind}  "${k}": ${JSON.stringify(v)}`;
  });
  return `{\n${lines.join(',\n')}\n${ind}}`;
}
function prettyScripts(text) {
  return text.replace(/^([ \t]*)(.*?)<script type="application\/json">([\s\S]*?)<\/script>/gm, (all, ind, before, json) => {
    let o; try { o = JSON.parse(json); } catch (e) { return all; }
    const base = ind + (before.trim() ? '  ' : '');
    return `${ind}${before}<script type="application/json">\n${base}${prettyJson(o, base)}\n${base}</script>`;
  });
}

/* --by on a slide already added: one series per group, copied from the chart's first value series. */
function splitSeries(o, parts, valueCol) {
  const list = [].concat(o.series || []);
  const isValue = s => s && typeof s.col === 'string' && !s.col.includes(',') && typeof s.figure !== 'string' && (s.col === valueCol || parts.includes(s.col));
  const tpl = list.find(isValue);
  if (!tpl) stop(`the chart has no series showing ${valueCol}; nothing to split`);
  const clean = s => { ['itemStyle', 'lineStyle', 'areaStyle', 'endLabel', 'label'].forEach(k => { if (s[k] && typeof s[k] === 'object') { delete s[k].color; delete s[k].borderColor; } }); return s; };
  const made = parts.map(p => { const s = clean(JSON.parse(JSON.stringify(tpl))); s.name = pretty(p); s.col = p; s.data = []; delete s.highlight; return s; });
  const at = list.indexOf(tpl);
  o.series = list.filter((s, i) => i < at && !isValue(s)).concat(made, list.filter((s, i) => i > at && !isValue(s)));
}

/* ---------------------------------------------------------------- figures typed in the words */
/* "$4.6M", "1,209", "38%": each with the range of values it can stand for. Bare small whole numbers and years are left out. */
function typedFigures(text) {
  const out = [];
  for (const m of text.matchAll(/(\$)?(-?\d[\d,]*(?:\.\d+)?)\s?(K|M|B|bn|k|m)?\b(%)?/g)) {
    const raw = m[2].replace(/,/g, ''), dec = (raw.split('.')[1] || '').length;
    const mult = { K: 1e3, k: 1e3, M: 1e6, m: 1e6, B: 1e9, bn: 1e9 }[m[3]] || 1;
    if (!m[1] && !m[3] && !m[4] && !dec && (Math.abs(Number(raw)) < 100 || /^(19|20)\d\d$/.test(raw))) continue;
    out.push({ text: m[0].trim(), v: Number(raw) * mult, tol: 0.5 * Math.pow(10, -dec) * mult + 1e-9 });
  }
  return out;
}
/* Every number the slide's charts and tables show, plus each series' total. */
function dataValues(text) {
  const vals = [];
  for (const m of text.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let o; try { o = JSON.parse(m[1]); } catch (e) { continue; }
    [].concat(o.series || []).forEach(s => {
      const nums = (s.data || []).map(d => (d && typeof d === 'object' && !Array.isArray(d) ? d.value : d)).flat().filter(v => typeof v === 'number');
      vals.push(...nums); if (nums.length > 1) vals.push(nums.reduce((a, b) => a + b, 0));
    });
  }
  for (const m of text.matchAll(/<t[dh]\b[^>]*data-slot="[^"]*"[^>]*>([^<]*)</g)) typedFigures(m[1]).forEach(f => vals.push(f.v));
  return vals;
}
/* Lines of a slide outside its copied items: the words. */
function wordLines(text) {
  const skip = [];
  for (const m of text.matchAll(/<div\b[^>]*\bdata-(?:item|echart|words)\b[^>]*>/g)) { const e = elementEnd(text, m.index); if (e !== -1) skip.push([m.index, e]); }   // data-words: the data kept for the words
  const out = []; let at = 0;
  text.split('\n').forEach((l, i) => { const s = at; at += l.length + 1; if (!skip.some(([a, b]) => s >= a && s < b) && !/<(style|script)/.test(l)) out.push({ n: i + 1, text: l.replace(/<[^>]+>/g, ' ').replace(new RegExp(PH_SRC, 'g'), ' ') }); });   // a placeholder is not a typed figure
  return out;
}

/* ---------------------------------------------------------------- figures that follow the data */
/* A placeholder in a slide's words: {metric}, {metric:format}, {column.metric} or {column.metric:format}. The metric is lower case
   (a letter, then letters, digits and underscores), the column is letters, digits and underscores, the format has no space and no
   brace. Any other braces ({ x }, {X}, {}, {1,2}) are plain text: never filled (the wording check still names {X} as unfilled). Only text spots (headline, title, text, bullets)
   and figure spots are filled. Row metrics name rows by their label in brackets: {row[West]}, {diff[West,East]}, {diff_pct["All members",East]}
   (a label holding a space, a comma or a bracket in double quotes; & < > as the slide file writes them, &amp; &lt; &gt;). */
const LABEL_SRC = '(?:"[^"{}\\n]*"|[^\\s\\[\\]{},"]+)';
const PH_SRC = `\\{(?:([A-Za-z_][A-Za-z0-9_]*)\\.)?([a-z][a-z0-9_]*)(?:\\[(${LABEL_SRC}(?:\\s*,\\s*${LABEL_SRC})?)\\])?(?::([^{}\\s]*))?\\}`;
const MARKUP = /(<!--[\s\S]*?(?:-->|$)|<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>|<(?:[^>"']|"[^"]*"|'[^']*')*>)/i;   // words are what lies between these
const FILL_SPOT = /^(headline|title|kicker|text(-\d+)?|bullets(-\d+)?|figure(-\d+)?|footnote)$/;   // the spots whose placeholders are filled
const FIG_FORMATS = ['$short', 'short', '$0', '0', '$,', ',', '%', 'none'];
const METRICS = ['largest', 'largest_label', 'smallest', 'smallest_label', 'latest', 'latest_label', 'first', 'first_label', 'total', 'average',
  'change', 'change_pct', 'change_last', 'change_last_pct', 'count', 'row', 'diff', 'diff_pct'];
const ROW_METRICS = { row: 1, diff: 2, diff_pct: 2 };   // metrics that name rows, and how many
/* a format: an optional sign part (+ shows the sign, abs drops it), an optional number format, an optional decimal count (.0 to .3) */
const FORMAT_RE = /^(\+|abs)?(\$short|short|\$0|0|\$,|,|%|none)?(?:\.([0-3]))?$/;
const FORMAT_HELP = 'one of $short short $0 0 $, "," % none, after + (shows the sign) or abs (drops it) if wanted, then .1 .2 or .3 for that many decimals if wanted';
/* a row label as a placeholder writes it: in double quotes when it holds a space, a comma, a bracket or a quote mark; null when it cannot be written */
const labelArg = l => { const t = esc(String(l)); if (!t || /["{}\n]/.test(t)) return null; return /[\s\[\],]/.test(t) ? `"${t}"` : t; };
const labelArgs = s => [...String(s).matchAll(new RegExp(LABEL_SRC, 'g'))].map(m => unesc(m[0].replace(/^"|"$/g, '')).trim());
/* a number as a slide shows it ($8.5M, 1,209, 12.3%, -$1.2K) back to a number; null when it is not one */
function parseShown(t) {
  const m = String(t).trim().match(/^([-+−])?\s*\$?\s*([-+−])?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(K|M|B|bn|k|m)?\s*%?$/);
  if (!m) return null;
  const v = Number(m[3].replace(/,/g, '')) * ({ K: 1e3, k: 1e3, M: 1e6, m: 1e6, B: 1e9, bn: 1e9 }[m[4]] || 1);
  return /[-−]/.test((m[1] || '') + (m[2] || '')) ? -v : v;
}
/* The slide's own data, in the order it sits in the file: one entry per chart series (JSON in the slide) and per number column of a
   table or tile row set (the text the slide shows, read back as numbers). key: how a placeholder names it. */
function slideSeries(section) {
  const out = [], later = [];
  const keyOf = raw => { let k = String(raw).trim(); if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) k = k.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); return k && /^\d/.test(k) ? '_' + k : k; };
  const add = (raw, display, kind, fmt, item, pairs, shown, words, hidden) => {
    let k = keyOf(raw); if (!k || !pairs.length) return;
    const base = k; let i = 2;
    if (words && out.some(x => x.key === k)) k = `${base}_words`;   // the words' own copy of a column a chart on the slide also shows
    while (out.some(x => x.key === k)) k = `${base}_${i++}`;
    const f = fmtFor(fmt, raw);
    out.push({ key: k, col: String(raw), display, kind, item, fmt: fmtValid(f) ? f : 'none', values: pairs.map(p => p[1]), labels: pairs.map(p => p[0]), shown, words: !!words, hidden: !!hidden });
  };
  const rowsOf = (n, fmt, colsText, item) => {
    const map = colsText ? parseCols(unesc(colsText)) : {}, typed = map.typed || new Set();
    const rows = elements(n).map(r => {
      const cells = [];
      walk(r, x => { const s = attr(x, 'data-slot'); if (s === null) return; const t = s.split(/\s+/).filter(z => z && !z.includes('@'))[0]; if (t) cells.push({ slot: t, text: normText(textOf(x)) }); });
      return cells;
    });
    const cols = new Map();
    rows.forEach((cells, ri) => { const seen = {}; cells.forEach(c => { const k = seen[c.slot] = seen[c.slot] === undefined ? 0 : seen[c.slot] + 1, id = `${c.slot}#${k}`; if (!cols.has(id)) cols.set(id, { slot: c.slot, k, texts: [] }); cols.get(id).texts[ri] = c.text; }); });
    const full = c => c.texts.length === rows.length && c.texts.every(t => t !== undefined);
    const nums = [...cols.values()].filter(c => full(c) && c.texts.every(t => parseShown(t) !== null));
    const lab = [...cols.values()].filter(c => full(c) && !nums.includes(c));
    const labelCol = lab.find(c => c.slot === 'label') || lab[0];
    nums.forEach(c => {
      const name = (map[c.slot] || [])[c.k] !== undefined ? map[c.slot][c.k] : c.k ? `${c.slot}_${c.k + 1}` : c.slot;
      if (typed.has(name)) return;
      add(name, pretty(name), 'table', fmt, item, c.texts.map((t, i) => [labelCol ? labelCol.texts[i] : null, parseShown(t)]), c.texts);
    });
  };
  const go = (n, fmt, colsText, item, words) => {
    if (typeof n !== 'object' || n.comment) return;
    if (n.tag === 'script') {
      if (!/application\/json/.test(attr(n, 'type') || '')) return;
      let o; try { o = JSON.parse(n.raw); } catch (e) { return; }
      const cat = [].concat(o.xAxis || [], o.yAxis || []).find(a => a && a.type === 'category' && Array.isArray(a.data));
      [].concat(o.series || []).forEach(s => {
        if (!s || !Array.isArray(s.data)) return;
        const hidden = !!(s.itemStyle && s.itemStyle.opacity === 0);   // a helper series (a waterfall's base): offered after the others
        const exact = Array.isArray(s.exact) && s.exact.length === s.data.length ? s.exact : null;   // the data's own values, where the chart's are rounded
        const text = s.data.length && s.data.every(d => typeof d === 'string' || d === null) && s.data.some(d => typeof d === 'string' && d !== '');   // a text column of the words' data
        const pairs = [];
        s.data.forEach((d, i) => {
          let v = d && typeof d === 'object' && !Array.isArray(d) ? d.value : d;
          if (exact && typeof exact[i] === 'number') v = exact[i];
          if (text ? typeof v !== 'string' || v === '' : typeof v !== 'number' || !isFinite(v)) return;
          const l = cat ? catCodes(cat)[i] : d && d.name !== undefined ? d.name : null;   // months shown in words keep their codes for the words
          pairs.push([l && typeof l === 'object' ? l.value : l, v]);
        });
        const col = typeof s.col === 'string' && !s.col.includes(',') ? s.col : s.name;
        if (!col) return;
        const run = () => add(col, s.name || col, text ? 'text' : 'chart', fmt, item, pairs, undefined, words, hidden);
        if (hidden) later.push(run); else run();
      });
      return;
    }
    if (attr(n, 'data-format') !== null) fmt = attr(n, 'data-format');
    if (attr(n, 'data-cols') !== null) colsText = attr(n, 'data-cols');
    if (attr(n, 'data-item') !== null) item = attr(n, 'data-item');
    if (attr(n, 'data-words') !== null) words = true;   // data kept for the words of a slide (deck.js data): read like a chart's
    if (attr(n, 'data-rows') !== null) { rowsOf(n, fmt, colsText, item); return; }
    (n.children || []).forEach(c => go(c, fmt, colsText, item, words));
  };
  go(parse(section), 'none', null, '');
  later.forEach(run => run());   // helper series last, so the first series stays the first one shown
  return out;
}
/* The metrics of one series, in the order of its data (first row to last): the ones that cannot be worked out are left out. */
function seriesMetrics(s) {
  const v = s.values, l = s.labels, n = v.length, out = [];
  if (!n) return out;
  const lab = i => (l && l[i] !== undefined && l[i] !== null && String(l[i]) !== '' ? String(l[i]) : null);
  let hi = 0, lo = 0; v.forEach((x, i) => { if (x > v[hi]) hi = i; if (x < v[lo]) lo = i; });
  const sum = v.reduce((a, b) => a + b, 0), pct = (a, b) => (b ? (a - b) / Math.abs(b) * 100 : null);
  const put = (name, value, kind, at) => { if (value !== null && value !== undefined) out.push({ name, value, kind, at }); };
  if (s.kind === 'text') { put('first', v[0], 'label', 0); put('latest', v[n - 1], 'label', n - 1); put('count', n, 'count'); return out; }   // a text column: its words, by place or by row
  put('largest', v[hi], 'value', hi); put('largest_label', lab(hi), 'label'); put('smallest', v[lo], 'value', lo); put('smallest_label', lab(lo), 'label');
  put('latest', v[n - 1], 'value', n - 1); put('latest_label', lab(n - 1), 'label'); put('first', v[0], 'value', 0); put('first_label', lab(0), 'label');
  if (s.kind === 'table') { put('count', n, 'count'); return out; }   // a table's or tiles' numbers are rounded as shown: a total, average or change worked out from them can be visibly wrong
  put('total', sum, 'value'); put('average', sum / n, 'value');
  if (n > 1) { put('change', v[n - 1] - v[0], 'value'); put('change_pct', pct(v[n - 1], v[0]), 'pct'); put('change_last', v[n - 1] - v[n - 2], 'value'); put('change_last_pct', pct(v[n - 1], v[n - 2]), 'pct'); }
  put('count', n, 'count');
  return out;
}
/* A placeholder's format as { sign, base, dec }; null when it is not one. No number format: dflt (the figure's own). A decimal count
   on a whole format ($0, 0) or none reads as $, or , with that many decimals. */
function parseFormat(spec, dflt) {
  const m = spec === '' ? null : String(spec).match(FORMAT_RE);
  if (!m) return null;
  const dec = m[3] === undefined ? undefined : Number(m[3]);
  let base = m[2] || (dec !== undefined ? fmtBase(dflt || 'none') : dflt) || 'none';
  if (dec !== undefined) base = { '$0': '$,', '0': ',', none: ',' }[base] || base;
  return { sign: m[1] || '', base, dec };
}
function fmtFixed(v, base, dec) {   // a number with exactly dec decimals
  const s = v < 0 ? '-' : '', a = Math.abs(v), fix = x => x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (/short/.test(base)) { const u = a >= 1e9 ? ['B', 1e9] : a >= 1e6 ? ['M', 1e6] : a >= 1e3 ? ['K', 1e3] : ['', 1]; return s + (base === '$short' ? '$' : '') + fix(a / u[1]) + u[0]; }
  return s + (base === '$,' ? '$' : '') + fix(a) + (base === '%' ? '%' : '');
}
const sayFigure = (v, spec, dflt) => {   // + shows the sign, abs drops it; a figure that rounds to zero has none
  const f = parseFormat(spec, dflt) || parseFormat(fmtBase(String(dflt || 'none'))) || { sign: '', base: 'none' };   // never a throw
  if (f.sign === 'abs') v = Math.abs(v);
  let s = f.dec === undefined ? fmtNum(v, f.base) : fmtFixed(v, f.base, f.dec); if (!/[1-9]/.test(s)) s = s.replace('-', '');
  return f.sign === '+' && v > 0 && /[1-9]/.test(s) ? '+' + s : s;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LABEL_FORMATS = 'month (2026-03 as Mar 2026), month_long (March 2026) or year (2026)';
/* A label or text figure: as the data writes it, or a month or year read from a date like 2026-03 or 2026-03-15. */
function sayLabel(metric, value, spec) {
  if (spec === undefined) return { text: value, fmt: '' };
  if (!/^(month|month_long|year)$/.test(spec)) return { why: `"${metric}" is text and takes no format but ${LABEL_FORMATS}` };
  const mo = String(value).trim().match(/^(\d{4})(?:-(0[1-9]|1[0-2])(?:-\d{2})?)?$/);
  if (!mo || (!mo[2] && spec !== 'year')) return { why: `"${metric}" is "${value}", not a ${spec === 'year' ? 'date' : 'month'} like 2026-05` };
  return { text: spec === 'year' ? mo[1] : `${(spec === 'month' ? MONTHS : MONTHS_LONG)[mo[2] - 1]} ${mo[1]}`, fmt: spec };
}
const TABLE_ONLY = 'a table or tiles hold figures rounded as shown, so a total, average or change worked out from them can be visibly wrong; use a chart\'s data, or type the figure';
const defaultFigureFormat = (m, s) => (m.kind === 'pct' ? '%' : m.kind === 'count' ? '0' : s.fmt);
/* The format show and add print for a figure: one that keeps the data's precision, so a pasted placeholder is right first time. The
   item's format, with as many decimals as the series' values carry (up to 3) where the format would drop them ($, , % 0 $0 none);
   changes in % with one decimal; a count whole; short formats and labels as they are; a table's figures as the cells show them. */
function listFormat(s, m) {
  if (m.kind === 'label' || s.kind === 'table' || s.kind === 'text') return undefined;
  if (m.kind === 'pct') return '%.1';
  if (m.kind === 'count') return '0';
  if (/\.\d$/.test(s.fmt) || /short/.test(s.fmt)) return s.fmt;
  const d = Math.min(3, Math.max(0, ...s.values.map(v => ((String(Math.round(v * 1e6) / 1e6).split('.')[1]) || '').length)));
  return d ? `${{ '$0': '$,', '0': ',', none: ',' }[s.fmt] || s.fmt}.${d}` : s.fmt;
}
/* row[A], diff[A,B] (A minus B) and diff_pct[A,B] (A against B, in %) of one series: a metric like seriesMetrics', or { why }. */
function rowMetric(s, metric, args) {
  const want = labelArgs(args || ''), need = ROW_METRICS[metric];
  const eg = metric === 'row' ? '{row[West]}' : `{${metric}[West,East]}`;
  if (want.length !== need) return { why: `"${metric}" takes ${need === 1 ? 'one row label' : 'two row labels'} in brackets: ${eg}; a label with a space in double quotes` };
  const labs = s.labels.map(l => (l === null || l === undefined ? null : String(l).trim()));
  if (!labs.some(l => l)) return { why: `${s.key} has no row labels, so a row cannot be named` };
  const at = want.map(w => labs.indexOf(w));
  const gone = want.filter((w, i) => at[i] === -1);
  if (gone.length) return { why: `no row ${gone.map(g => `"${g}"`).join(' or ')} in ${s.key} (its rows: ${labs.filter(Boolean).slice(0, 12).join(', ')}${labs.length > 12 ? ' ...' : ''})` };
  if (metric === 'row') return { name: metric, value: s.values[at[0]], kind: s.kind === 'text' ? 'label' : 'value', at: at[0] };
  if (s.kind === 'text') return { why: `"${metric}" needs numbers: ${s.key} is text` };
  if (s.kind === 'table') return { why: `"${metric}" is not offered for ${s.key}: ${TABLE_ONLY}` };
  const [x, y] = at.map(i => s.values[i]);
  if (metric === 'diff') return { name: metric, value: x - y, kind: 'value' };
  return y ? { name: metric, value: (x - y) / Math.abs(y) * 100, kind: 'pct' } : { why: `"diff_pct" of ${s.key} is against "${want[1]}", which is 0` };
}
/* One placeholder: { text, fmt } or { why }. fmt is the format used ('' for a label). args: the row labels of row and diff, as written. */
function resolveFigure(series, col, metric, spec, args) {
  if (!series.length) return { why: 'the slide has no data (a chart, table or tiles, or data for its words) to fill it from' };
  const s = col ? series.find(x => x.key === col) : series[0];
  if (!s) return { why: `no series "${col}" on this slide (its series: ${series.map(x => x.key).join(', ')})` };
  if (args !== undefined && !ROW_METRICS[metric]) return { why: `"${metric}" takes no row label in brackets (only row, diff and diff_pct do)` };
  let m;
  if (ROW_METRICS[metric]) { m = rowMetric(s, metric, args); if (m.why) return m; }
  else m = seriesMetrics(s).find(x => x.name === metric);
  if (!m && s.kind === 'table' && METRICS.includes(metric) && !/_label$/.test(metric) && metric !== 'count') return { why: `"${metric}" is not offered for ${s.key}: ${TABLE_ONLY}` };
  if (!m) return { why: METRICS.includes(metric) ? `"${metric}" cannot be worked out for ${s.key} (${s.values.length} point${s.values.length === 1 ? '' : 's'}${/_label$/.test(metric) ? ', or no labels' : ''})` : `no metric "${metric}" (metrics: ${METRICS.join(', ')})` };
  if (m.kind === 'label') return sayLabel(metric, m.value, spec);
  if (s.kind === 'table' && m.kind === 'value') {   // printed as the slide shows it; abs drops its sign
    if (spec === undefined || spec === s.fmt) return { text: s.shown[m.at], fmt: 'as shown' };
    if (spec === 'abs' || spec === 'abs' + s.fmt) return { text: String(s.shown[m.at]).replace(/^\s*[-+−]\s*/, ''), fmt: 'abs, as shown' };
    return { why: `"${metric}" of ${s.key} prints as the slide shows it ("${s.shown[m.at]}"): no format, or the slide's own (${s.fmt}), or abs to drop its sign` };
  }
  const dflt = defaultFigureFormat(m, s);
  if (spec !== undefined && !parseFormat(spec, dflt)) return { why: `format "${spec}" is not a format: ${FORMAT_HELP}` };
  const fmt = spec !== undefined ? spec : dflt;
  return { text: sayFigure(m.value, fmt, dflt), fmt };
}
/* A slide file with its placeholders filled (dev: each filled figure wrapped in a span that names the placeholder, for the dev page).
   figs: every filled placeholder; problems: every one left as written. A file with no placeholder in a text spot comes back unchanged. */
function fillText(text, opt) {
  const res = { text, figs: [], problems: [] };
  const spots = outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name) && /\{/.test(text.slice(s.innerStart, s.innerEnd))));
  if (!spots.length) return res;
  const a = text.indexOf('<section'), b = text.lastIndexOf('</section>');
  let series = null;
  const edits = [];
  spots.forEach(s => {
    const inner = text.slice(s.innerStart, s.innerEnd);
    let pos = 0, changed = false;
    const out = inner.split(MARKUP).map(part => {
      const at = pos; pos += part.length;
      if (part.startsWith('<')) return part;
      return part.replace(new RegExp(PH_SRC, 'g'), (all, col, metric, args, spec, off) => {
        series = series || slideSeries(text.slice(a, b + 10));
        const r = resolveFigure(series, col, metric, spec, args), line = lineAt(text, s.innerStart + at + off);
        if (r.why) { res.problems.push({ spot: s.name, ph: all, why: r.why, line }); return all; }
        changed = true;
        const body = all.slice(1, -1), name = `${col ? col + '.' : ''}${metric}${args !== undefined ? `[${args}]` : ''}`;
        res.figs.push({ spot: s.name, ph: all, metric: name, fmt: r.fmt, value: r.text, line });
        return opt && opt.dev ? `<span data-calc="${escA(body)}" data-calc-metric="${escA(name)}" data-calc-fmt="${escA(r.fmt)}">${esc(r.text)}</span>` : esc(r.text);
      });
    }).join('');
    if (changed) edits.push({ start: s.innerStart, end: s.innerEnd, text: out });
  });
  let t = text;
  edits.reverse().forEach(e => { t = t.slice(0, e.start) + e.text + t.slice(e.end); });
  res.text = t;
  return res;
}
/* spots not inside another of the list (a spot inside another is filled and checked with it) */
const outerSpots = list => list.filter(s => !list.some(o => o !== s && o.innerStart <= s.innerStart && s.innerEnd <= o.innerEnd && (o.innerStart < s.innerStart || o.innerEnd > s.innerEnd)));
const hasFigures = text => spotsOf(text).some(s => s.innerStart !== undefined && FILL_SPOT.test(s.name) && text.slice(s.innerStart, s.innerEnd).split(MARKUP).some(p => !p.startsWith('<') && new RegExp(PH_SRC).test(p)));
function staleFigures(before, after) {
  const oldV = dataValues(before), newV = dataValues(after), near = (f, vs) => vs.some(v => Math.abs(v - f.v) <= f.tol);
  const out = [];
  wordLines(after).forEach(l => typedFigures(l.text).forEach(f => { if (near(f, oldV) && !near(f, newV)) out.push(`line ${l.n}: "${f.text}" matched the old data and no longer does`); }));
  return out;
}

/* ---------------------------------------------------------------- typed figures the slide's data holds (a warning) */
/* Every figure a slide's data offers to its words, with the placeholder that writes it: the named metrics, each row by its label,
   then (a series of 8 rows or fewer) the differences between two rows. In the order a warning prefers them. */
function figureCandidates(series) {
  const tiers = [[], [], [], []];
  series.forEach((s, k) => {
    if (s.kind === 'text') return;
    const pre = k ? `${s.key}.` : '';
    const order = ['latest', 'first', 'largest', 'smallest'];   // position before size: a comparison's rows keep their place when the data moves
    seriesMetrics(s).filter(m => m.kind !== 'label' && m.kind !== 'count').sort((x, y) => (order.indexOf(x.name) + 1 || 9) - (order.indexOf(y.name) + 1 || 9))
      .forEach(m => tiers[order.includes(m.name) ? 0 : 2].push({ s, ph: pre + m.name, m }));
    const labs = s.labels.map(l => (l === null || l === undefined ? null : String(l).trim()));
    const named = labs.map((l, i) => (l && labs.indexOf(l) === i ? labelArg(l) : null));
    named.forEach((a, i) => { if (a) tiers[1].push({ s, ph: `${pre}row[${a}]`, m: { name: 'row', value: s.values[i], kind: 'value', at: i } }); });
    if (s.kind === 'table' || s.values.length > 8) return;
    named.forEach((a, i) => named.forEach((b, j) => {
      if (!a || !b || i === j) return;
      const x = s.values[i], y = s.values[j];
      tiers[3].push({ s, ph: `${pre}diff[${a},${b}]`, m: { name: 'diff', value: x - y, kind: 'value' } });
      if (y) tiers[3].push({ s, ph: `${pre}diff_pct[${a},${b}]`, m: { name: 'diff_pct', value: (x - y) / Math.abs(y) * 100, kind: 'pct' } });
    }));
  });
  return tiers.flat();
}
const TYPED_RE = /(?<![\w.$−-])([+\-−])?(\$)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(K|M|B|bn|k|m)\b)?(%)?/g;
const UNIT = { k: 'K', K: 'K', m: 'M', M: 'M', B: 'B', bn: 'B' };
const shownKey = t => String(t).replace(/\s+/g, '').replace(/−/g, '-');
/* The format that makes a candidate print exactly as typed (t: the typed text, with its sign); null when none does. */
function formatFor(c, t, sign) {
  if (c.s.kind === 'table' && c.m.kind === 'value') {   // printed as shown
    const shown = shownKey(c.s.shown[c.m.at]);
    return shown === t ? '' : !sign && shown.replace(/^[-+]/, '') === t && shown !== t ? 'abs' : null;
  }
  const dflt = defaultFigureFormat(c.m, c.s), pre = sign === '+' ? '+' : !sign && c.m.value < 0 ? 'abs' : '';
  for (const base of [...new Set([fmtBase(dflt), '$short', 'short', '$0', '0', '$,', ',', '%'])]) {   // the item's format without its decimal count: decimals are tried below
    for (const dec of [undefined, 1, 2, 0, 3]) {
      if (dec !== undefined && /^\$?0$|^none$/.test(base)) continue;
      const spec = pre + base + (dec === undefined ? '' : '.' + dec);
      if (!parseFormat(spec, dflt)) continue;
      if (shownKey(sayFigure(c.m.value, spec, dflt)) === t) return spec;
    }
  }
  return null;
}
/* For each slide: every number typed into its filled spots (headline, title, text, bullets, figure) that a placeholder would print
   exactly as typed, from that slide's own data. Left alone: years, whole numbers under 100 with no $, % or unit, a number joined to a
   word (12-month, 3rd), figures in a spot that holds a copied item, and any figure the slide's data does not hold. Never a problem. */
function typedFromData(dir, files) {
  const out = [];
  files.forEach(f => {
    const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8');
    const a = text.indexOf('<section'), b = text.lastIndexOf('</section>');
    if (a === -1 || b === -1) return;
    const series = slideSeries(text.slice(a, b + 10));
    if (!series.length) return;
    let cands = null;
    outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name))).forEach(s => {
      const inner = text.slice(s.innerStart, s.innerEnd);
      if (/\bdata-(item|slot|rows)\b/.test(inner)) return;   // a copied item's figures are filled from data already
      let pos = 0;
      inner.split(MARKUP).forEach(part => {
        const at = pos; pos += part.length;
        if (part.startsWith('<')) return;
        const words = part.replace(new RegExp(PH_SRC, 'g'), x => ' '.repeat(x.length));   // a placeholder is not typed
        for (const m of words.matchAll(TYPED_RE)) {
          const end = m.index + m[0].length, next = words.slice(end, end + 2);
          if (/^[A-Za-z]|^-[A-Za-z]/.test(next)) continue;   // 12-month, 3rd
          const whole = m[3].replace(/,/g, '');
          if (!m[2] && !m[4] && !m[5] && !m[6] && (Number(whole) < 100 || /^(19|20)\d\d$/.test(whole))) continue;   // years, small counts
          const sign = m[1] ? (m[1] === '+' ? '+' : '-') : '';
          const typed = shownKey(`${sign}${m[2] || ''}${m[3]}${m[4] || ''}${m[5] ? UNIT[m[5]] : ''}${m[6] || ''}`);
          cands = cands || figureCandidates(series);
          for (const c of cands) {
            const spec = formatFor(c, typed, sign);
            if (spec === null) continue;
            out.push(`slides/${f}:${lineAt(text, s.innerStart + at + m.index)} typed figure: ${s.name}: "${m[0].trim()}" is in the slide's data: write {${c.ph}${spec ? ':' + spec : ''}}`);
            break;
          }
        }
      });
    });
  });
  return out;
}
/* The numbers typed into a text (the same rules as the words: years, small bare counts and numbers joined to a word left alone), each
   with the value it stands for and how far off it may be and still read the same. */
function textNumbers(t) {
  const out = [];
  for (const m of String(t).matchAll(TYPED_RE)) {
    const end = m.index + m[0].length, next = t.slice(end, end + 2);
    if (/^[A-Za-z]|^-[A-Za-z]/.test(next)) continue;
    const whole = m[3].replace(/,/g, ''), dec = (m[4] || '').length ? m[4].length - 1 : 0;
    if (!m[2] && !m[4] && !m[5] && !m[6] && (Number(whole) < 100 || /^(19|20)\d\d$/.test(whole))) continue;
    const mult = { K: 1e3, M: 1e6, B: 1e9 }[m[5] ? UNIT[m[5]] : ''] || 1, sign = m[1] && m[1] !== '+' ? -1 : 1;
    out.push({ text: m[0].trim(), v: sign * Number(whole + (m[4] || '')) * mult, tol: 0.5 * Math.pow(10, -dec) * mult + 1e-9 });
  }
  return out;
}
/* Numbers in a chart's own text (axis names, titles, reference-line labels, notes) that are still the library sample's, or that no data
   on the slide holds: the chart's values and axis bounds, and every figure the slide's data offers. Real axis units (an axis that starts
   at 380, named so) are held. */
const SAMPLE_JSON = {};
function sampleChartStrings(libFolder, id) {
  if (SAMPLE_JSON[id]) return SAMPLE_JSON[id];
  const set = new Set();
  try {
    const I = require(inLib(libFolder, 'item.js'));
    for (const m of I.copyOf(I.get(id)).html.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) chartStrings(JSON.parse(m[1])).forEach(x => set.add(x.s.trim()));
  } catch (e) { /* not in this library */ }
  return (SAMPLE_JSON[id] = set);
}
function chartStrings(o) {   // [{ where, s }]: the chart's own wording, series names and category labels left out
  const out = [];
  const go = (x, where, isSeries) => {
    if (Array.isArray(x)) { x.forEach(y => go(y, where, false)); return; }
    if (!x || typeof x !== 'object') return;
    Object.keys(x).forEach(k => {
      const v = x[k];
      if (typeof v === 'string') { if (/^(name|text|subtext|formatter)$/.test(k) && !(isSeries && k === 'name')) out.push({ where: where ? `${where} ${k}` : k, s: k === 'formatter' ? v.replace(/\{[^{}]*\}/g, ' ') : v }); return; }
      if (k === 'data' && (isSeries || /Axis$/.test(where))) return;   // a series' values, an axis's categories
      if (k === 'series') { [].concat(v || []).forEach(s => go(s, 'series', true)); return; }
      go(v, /^(xAxis|yAxis|title|markLine|markPoint|markArea|graphic)$/.test(k) ? k : where, false);
    });
  };
  go(o, '', false);
  return out;
}
function chartTextWarnings(dir, files) {
  const out = [], libFolder = findLibrary(dir, null, true);
  files.forEach(f => {
    const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8');
    const a = text.indexOf('<section'), b = text.lastIndexOf('</section>');
    if (a === -1 || b === -1) return;
    let held = null;
    const words = [...text.matchAll(/<div\b[^>]*\bdata-words\b[^>]*>/g)].map(m => [m.index, elementEnd(text, m.index)]);
    for (const m of text.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
      if (words.some(([x, y]) => m.index > x && (y === -1 || m.index < y))) continue;
      let o; try { o = JSON.parse(m[1]); } catch (e) { continue; }
      const item = ([...text.slice(0, m.index).matchAll(/data-item="([A-Z]{2}-\d{2,})"/g)].pop() || [])[1];
      const samples = item && libFolder ? sampleChartStrings(libFolder, item) : new Set();
      chartStrings(o).forEach(({ where, s }) => {
        const nums = textNumbers(s);
        if (!nums.length) return;
        if (!held) {
          held = [];
          const walkNums = x => { if (typeof x === 'number') held.push(x); else if (Array.isArray(x)) x.forEach(walkNums); else if (x && typeof x === 'object') Object.keys(x).forEach(k => { if (!/^(name|text|formatter|col|slot|type)$/.test(k)) walkNums(x[k]); }); };
          for (const q of text.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) { try { walkNums(JSON.parse(q[1])); } catch (e) { /* reported elsewhere */ } }
          figureCandidates(slideSeries(text.slice(a, b + 10))).forEach(c => { if (typeof c.m.value === 'number') held.push(c.m.value); });
        }
        const sample = samples.has(s.trim().replace(/^WORD:\s*/, ''));
        nums.forEach(n => {
          const ok = held.some(v => Math.abs(v - n.v) <= n.tol || Math.abs(Math.abs(v) - Math.abs(n.v)) <= n.tol);
          if (!sample && ok) return;
          const i = text.indexOf(s.slice(0, 40), m.index), line = lineAt(text, i === -1 ? m.index : i);
          out.push(`slides/${f}:${line} chart text: ${where}: "${n.text}" in "${s.trim().slice(0, 60)}" ${sample ? 'is still the library sample\'s' : 'is not in the slide\'s data'}: reword it from the data, or delete it`);
        });
      });
    }
  });
  return out;
}
/* File names and paths in a slide's words: a slide names no files ("Comes from claims data, ..."). */
const FILE_RE = /(?:[\w.-]+[\\/])*[\w-]+\.(?:csv|xlsx|xls|parquet|json|py|sql|md|html?|txt|ipynb)\b/gi;
function fileNameWarnings(dir, files) {
  const out = [];
  files.forEach(f => {
    const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8');
    outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name))).forEach(s => {
      const inner = text.slice(s.innerStart, s.innerEnd);
      if (/\bdata-(item|slot|rows)\b/.test(inner)) return;
      let pos = 0;
      inner.split(MARKUP).forEach(part => {
        const at = pos; pos += part.length;
        if (part.startsWith('<')) return;
        for (const m of part.matchAll(FILE_RE)) out.push(`slides/${f}:${lineAt(text, s.innerStart + at + m.index)} file name: ${s.name}: "${m[0]}": a slide names no files; say what the data is in words`);
      });
    });
  });
  return out;
}
/* Headlines, bullets, labels under figures and notes (text spots) and footnotes that start with a lowercase letter. A text that starts
   with a placeholder, a digit or a sign is left alone; so are the kicker (the section name) and figure spots. */
function caseWarnings(dir, files) {
  const out = [];
  files.forEach(f => {
    const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8');
    outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && /^(headline|title|text(-\d+)?|bullets(-\d+)?|footnote)$/.test(s.name))).forEach(s => {
      const inner = text.slice(s.innerStart, s.innerEnd);
      if (/\bdata-(item|slot|rows)\b/.test(inner)) return;
      const parts = s.kind === 'list' && s.items ? s.items.map(i => [i.innerStart, text.slice(i.innerStart, i.innerEnd)]) : [[s.innerStart, inner]];
      parts.forEach(([at, t]) => {
        const words = unesc(t.split(MARKUP).filter(p => !p.startsWith('<')).join(' ').replace(/&nbsp;/g, ' ')).trim();
        if (!words || words.startsWith('{') || !/^[a-z]/.test(words)) return;   // a placeholder, a digit, a sign or a capital first
        out.push(`slides/${f}:${lineAt(text, at)} capital: ${s.name.replace(/-\d+$/, '')}: "${words.slice(0, 50)}${words.length > 50 ? '...' : ''}" starts with a lowercase letter: start it with a capital (sentence case)`);
      });
    });
  });
  return out;
}
/* The warning block build and check print: never counted as something to fix, never an exit code, never a stop. Each check runs one
   slide at a time; a failure inside it becomes one warning line naming that slide. */
function typedWarning(dir, files) {
  const run = (what, fn) => [].concat(...files.map(f => { try { return fn(dir, [f]); } catch (e) { return [`slides/${f} ${what}: the ${what} check could not read this slide (${String(e && e.message || e).slice(0, 120)}); the build went on`]; } }));
  const w = run('typed figure', typedFromData), c = run('chart text', chartTextWarnings), n = run('file name', fileNameWarnings), lc = run('capital', caseWarnings);
  let out = '';
  if (w.length) out += `\n${w.length} typed figure${w.length === 1 ? '' : 's'} the slide's own data can supply (a warning, not counted above: write the placeholder, or another one show lists that says what the sentence means, so the figure follows the data):\n${w.map(x => '  ' + x).join('\n')}`;
  if (c.length || n.length) out += `\n${c.length + n.length} more warning${c.length + n.length === 1 ? '' : 's'}, not counted above (numbers in a chart's own text the data does not hold; file names on a slide):\n${c.concat(n).map(x => '  ' + x).join('\n')}`;
  if (lc.length) out += `\n${lc.length} text${lc.length === 1 ? '' : 's'} starting with a lowercase letter (a warning, not counted above: every headline, bullet, label under a figure and note starts with a capital):\n${lc.map(x => '  ' + x).join('\n')}`;
  return out;
}

/* ---------------------------------------------------------------- tables and hero cards */
function htmlSlotsWithProp(html) { const s = new Set(); for (const m of html.matchAll(/data-slot="([^"]*)"/g)) m[1].split(/\s+/).forEach(t => { if (t.includes('@')) s.add(t.split('@')[0]); }); return s; }
function formattedRows(rows, map, html, fmt) {
  const raw = htmlSlotsWithProp(html), keep = new Set(Object.keys(map).filter(k => raw.has(k)).flatMap(k => map[k]));
  return rows.map(r => { const o = {}; Object.keys(r).forEach(k => { o[k] = keep.has(k) ? r[k] : fmtNum(r[k], fmtFor(fmt, k)); }); return o; });
}
function stripControls(html) { return html.replace(/\s*<button[^>]*\bdata-csv\b[^>]*>[\s\S]*?<\/button>/g, ''); }
const hasHtmlSlots = html => /data-(slot|rows)/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''));
/* Any copied block: chart options get the columns (marked "col", formats set), then HTML slots get formatted text. */
const DRAW_JSON = /(<script type="application\/draw\+json"[^>]*>)([\s\S]*?)(<\/script>)/g;
/* A freeform item's data: rows keyed by slot name (the library's fillDraw), each column named as a reader would. */
const fillDrawing = (I, html, rows, map) => html.replace(DRAW_JSON, (m, x, j, y) => x + JSON.stringify(I.fillDraw(JSON.parse(j), rows, map, pretty)).replace(/<\//g, '<\\/') + y);
function fillBlock(I, html, rows, map, fmt, pct) {
  if (I.fillDraw) html = fillDrawing(I, html, rows, map);
  let out = html.replace(/(<script type="application\/json"[^>]*>)([\s\S]*?)(<\/script>)/g, (m, x, j, y) => {
    const o = I.fillChart(JSON.parse(j), rows, map, [], pretty); annotate(I, o, map, rows); nameAxes(I, o, map); formatChart(o, fmt, pct); return x + JSON.stringify(o) + y;
  });
  if (hasHtmlSlots(out)) {
    out = I.fillHtml(out, formattedRows(rows, map, out, fmt), map, pretty);   // headings (thead, name@heading) in a reader's words
    Object.values(map).flat().forEach(c => { out = out.replace(new RegExp(`(<th\\b[^>]*data-slot="[^"]*"[^>]*>)${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(</th>)`, 'g'), `$1${esc(pretty(c))}$2`); });
  }
  return stripControls(out);
}
function refillHtmlItem(I, inner, rows, map, fmt) {
  const oldHead = (inner.match(/<thead>[\s\S]*?<\/thead>/) || [])[0];
  const leads = [...inner.matchAll(/<tr\b[^>]*class="[^"]*\bon\b[^"]*"[^>]*>\s*<t[dh]\b[^>]*>([^<]*)</g)].map(m => m[1].trim());
  let out = I.fillHtml(inner, formattedRows(rows, map, inner, fmt), map, pretty);   // HTML slots only: the chart options were refilled already, keeping edits
  const newHead = (out.match(/<thead>[\s\S]*?<\/thead>/) || [])[0];
  if (oldHead && newHead && (oldHead.match(/<th\b/g) || []).length === (newHead.match(/<th\b/g) || []).length) out = out.replace(newHead, () => oldHead);
  if (leads.length) out = out.replace(/<tr\b([^>]*)>(\s*<t[dh]\b[^>]*>)([^<]*)</g, (m, a, td, txt) => {
    if (!leads.includes(txt.trim())) return m;
    const withOn = /class="/.test(a) ? a.replace(/class="([^"]*)"/, (x, c) => `class="${c ? c + ' ' : ''}on"`) : `${a} class="on"`;
    return `<tr${withOn}>${td}${txt}<`;
  });
  return stripControls(out);
}

/* data-cols: "label=region; value=paid,allowed"; a comma or semicolon inside one value (a figure typed as is) is %2C / %3B */
/* A figure typed as is (not a column) is quoted: value="+7.0%". */
const colsText = (map, cols) => Object.entries(map).map(([k, v]) => `${k}=${v.map(x => { const t = String(x).replace(/%/g, '%25').replace(/,/g, '%2C').replace(/;/g, '%3B'); return cols && !cols.includes(x) && x !== 'count' ? `"${t}"` : t; }).join(',')}`).join('; ');
function parseCols(s) {
  const map = {}, typed = new Set();
  s.split(';').map(x => x.trim()).filter(Boolean).forEach(x => {
    const at = x.indexOf('=');
    map[x.slice(0, at).trim()] = x.slice(at + 1).split(',').map(v => { v = v.trim(); const q = /^".*"$/.test(v); v = decodeURIComponent(q ? v.slice(1, -1) : v); if (q) typed.add(v); return v; });
  });
  Object.defineProperty(map, 'typed', { value: typed, enumerable: false });
  return map;
}

/* ---------------------------------------------------------------- add */
/* Which columns fill which slot. Never stops: a slot the item does not have, a column the data lacks or extra columns
   become notes; a required slot left without a column is returned in `missing` (it goes on placeholder data). */
function slotMap(slots, note, rows, itemId, notes) {
  const map = {}, cols = Object.keys(rows[0] || {});
  const isText = c => rows.slice(0, 200).some(r => typeof r[c] === 'string' && r[c] !== '');
  const inputs = calcInputs(itemId).filter(n => !note.some(s => s.name === n)).map(n => ({ name: n, kind: 'number', count: 'optional' }));   // columns a worked-out slot is made from (high)
  slots.forEach(s => {
    const at = String(s).indexOf('='), k = String(s).slice(0, at).trim(), v = String(s).slice(at + 1);
    if (at < 1) { notes.push(`Ignored --slot ${s}: write it as --slot <name>=<column>.`); return; }
    const slot = note.find(x => x.name === k) || inputs.find(x => x.name === k);
    if (!slot) { notes.push(`Ignored --slot ${k}: ${itemId} has no slot "${k}" (its slots: ${note.map(x => x.name).join(', ') || 'none'}).`); return; }
    let cs = slot.kind === 'figure' ? [v.trim()] : v.split(',').map(x => x.trim()).filter(Boolean);   // a figure is one value, commas and all
    if (slot.kind !== 'figure') {
      const absent = cs.filter(c => !cols.includes(c) && c !== 'count');
      if (absent.length) { cs = cs.filter(c => !absent.includes(c)); notes.push(`--slot ${k}: the data has no column ${absent.join(', ')}${cs.length ? '' : /optional|any/.test(slot.count) ? ', so it is left out' : ''} (columns: ${cols.join(', ')}).`); }
    }
    if (/^(one|optional)$/.test(slot.count) && cs.length > 1) { notes.push(`${k} takes one column: used ${cs[0]}, ignored ${cs.slice(1).join(', ')}.`); cs = cs.slice(0, 1); }
    if (cs.length) map[k] = cs;
  });
  if (!slots.length && cols.length <= 4) {   // a small shaped table: text slots take text columns, number slots the numbers, in order
    const texts = cols.filter(isText), nums = cols.filter(c => !texts.includes(c));
    note.forEach(s => {
      const pool = s.kind === 'text' ? texts : nums;
      if (s.kind === 'figure' || !pool.length) return;
      if (s.count === 'one') map[s.name] = [pool.shift()];
      else if (s.count === 'one or more') map[s.name] = pool.splice(0);
    });
  }
  const missing = note.filter(s => /^(one|one or more)$/.test(s.count) && !(map[s.name] || []).length);
  return { map, missing, texts: cols.filter(isText), nums: cols.filter(c => !isText(c)) };
}
/* ---- slots worked out from others (an item's recipe line) ----
   A slot is derived when its recipe part is a calculation ("low: the smaller of start and end"). Where the calculation
   is mechanical from columns given, add works it out (COMPUTE) and refill repeats it (data-calc on the item). */
const CALC_WORDS = /\bfit\b|minus|difference|smaller|larger|sum\b|cumulative|running|share|as a %|% of|÷|×|=|scale|combined|change on|width|position|the same as/i;
function derivedSlots(item) {
  const out = {};
  String(item.recipe || '').split(';').forEach(part => {
    const m = part.match(/^\s*([a-z][a-z0-9-]*(?:\s*,\s*[a-z][a-z0-9-]*)*)\s*[:=]\s*(.+)$/);
    if (!m) return;
    const how = m[2].trim();
    m[1].split(',').map(x => x.trim()).forEach(n => { if ((item.data || []).some(s => s.name === n) && !/^empty/i.test(how) && CALC_WORDS.test(how)) out[n] = how; });
  });
  return out;
}
/* What add can work out itself: item -> slot -> [function, input slots]. Inputs that are not slots (high) are given with --slot too. */
const COMPUTE = {
  'CT-08': { low: ['min', 'start', 'end'], gap: ['absdiff', 'start', 'end'] },
  'CT-11': { range: ['minus', 'high', 'low'] },
  'CT-22': { running: ['cumsum', 'variance'] },
  'CT-24': { share: ['runshare', 'value'] },
  'CT-19': { part: ['rowpct', 'part'] },
  'TB-08': { incurred: ['plus', 'paid', 'ibnr'], pmpm: ['divide', 'incurred', 'members'] },
  'AN-01': { 'value-number': ['number', 'value'] },
  'AN-10': { 'value-number': ['number', 'value'] },
};
const SORT_FIRST = { 'CT-02': 'value', 'CT-24': 'value' };   // items whose rows go largest first
const calcInputs = id => [...new Set(Object.values(COMPUTE[id] || {}).flatMap(c => c.slice(1)))];
const toNumber = v => (typeof v === 'number' ? v : Number(String(v).replace(/[^0-9.\-]/g, '')));
/* Works out one derived column (or several, for rowpct) into rows; returns the new column names, or null when an input is missing. */
function computeSlot(rows, fn, inputs, slot) {
  if (inputs.some(c => !c || !c.length)) return null;
  const col = c => rows.map(r => toNumber(r[c]));
  const name = (s) => `${s} (worked out)`;
  if (fn === 'rowpct') {
    const cs = inputs[0], made = cs.map(c => name(c));
    rows.forEach(r => { const tot = cs.reduce((a, c) => a + (toNumber(r[c]) || 0), 0); cs.forEach((c, i) => { r[made[i]] = tot ? Math.round(toNumber(r[c]) / tot * 1000) / 10 : null; }); });
    return made;
  }
  const [a, b] = inputs.map(x => x[0]), out = name(slot);
  const A = col(a), B = b ? col(b) : null;
  let run = 0;
  const tot = A.reduce((s, v) => s + (v || 0), 0);
  rows.forEach((r, i) => {
    const x = A[i], y = B ? B[i] : null;
    r[out] = fn === 'min' ? Math.min(x, y) : fn === 'absdiff' ? Math.abs(y - x) : fn === 'minus' ? x - y : fn === 'plus' ? x + y
      : fn === 'divide' ? (y ? x / y : null) : fn === 'cumsum' ? (run += x || 0) : fn === 'runshare' ? Math.round((run += x || 0) / (tot || 1) * 1000) / 10 : fn === 'number' ? x : null;
  });
  return [out];
}
/* Fills what can be worked out; returns the data-calc text that lets refill repeat it. */
function applyCalc(itemId, rows, map, notes) {
  const plan = COMPUTE[itemId], done = [];
  if (!plan) return '';
  Object.entries(plan).forEach(([slot, [fn, ...ins]]) => {
    if (fn === 'number') {   // a figure typed as is (or a column's first value): its plain number for a count-up
      const v = (map[ins[0]] || [])[0];
      if (v === undefined || (map[slot] || []).length) return;
      const first = rows.length && v in rows[0] ? rows[0][v] : v;
      if (!isNaN(toNumber(first))) { map[slot] = [String(toNumber(first))]; notes.push(`Worked out ${slot}: ${toNumber(first)}, the plain number in ${ins[0]}.`); }
      return;
    }
    const inputs = ins.map(s => (s === slot ? map[s] : map[s] || []));
    if (fn !== 'rowpct' && (map[slot] || []).length && !/ \(worked out\)$/.test(map[slot][0])) notes.push(`${slot} is worked out from ${ins.join(' and ')}, so the column you gave it (${map[slot].join(', ')}) was not used.`);
    const made = computeSlot(rows, fn, fn === 'rowpct' ? [map[slot] || []] : inputs, slot);
    if (!made) return;
    map[slot] = made;
    done.push(`${slot}=${fn}(${(fn === 'rowpct' ? map[slot].map(c => c.replace(/ \(worked out\)$/, '')) : ins.map(s => (map[s] || [])[0])).join(',')})`);
    const cols = ins.map(s => (map[s] || [])[0]);
    const words = { min: `the smaller of ${cols.join(' and ')}`, absdiff: `the difference between ${cols.join(' and ')}`, minus: `${cols[0]} minus ${cols[1]}`, plus: `${cols[0]} plus ${cols[1]}`,
      divide: `${cols[0]} divided by ${cols[1]}`, cumsum: `the running total of ${cols[0]}`, runshare: `the running total of ${cols[0]} as a % of its total`, rowpct: 'each column as a % of the row total' }[fn];
    notes.push(`Worked out ${slot}: ${words}.`);
  });
  return done.join('; ');
}
/* refill: repeat the calculations recorded in data-calc ("low=min(start,end); share=runshare(value)"). */
function reapplyCalc(rows, calc) {
  String(calc || '').split(';').map(s => s.trim()).filter(Boolean).forEach(s => {
    const m = s.match(/^([a-z0-9-]+)=(\w+)\(([^)]*)\)$/);
    if (!m) return;
    const cols = m[3].split(',').map(x => x.trim());
    computeSlot(rows, m[2], m[2] === 'rowpct' ? [cols] : cols.map(c => [c]), m[1]);
  });
  return rows;
}

/* Required slots with no column: a clearly marked placeholder column ("MANUAL <slot>") in the rows. */
function placeholders(rows, missing, map) {
  /* placeholder numbers sit on the scale of a number column already filled, so the chart stays readable */
  const real = Object.values(map).flat().find(c => !/^MANUAL /.test(c) && rows.some(r => typeof r[c] === 'number'));
  const top = real ? Math.max(...rows.map(r => Math.abs(toNumber(r[real]) || 0))) : 50;
  missing.forEach(s => {
    const c = `MANUAL ${s.name}`;
    rows.forEach((r, i) => { r[c] = s.kind === 'number' ? Math.round(top * (0.5 + 0.1 * (i % 5)) * 100) / 100 : s.kind === 'text' ? `MANUAL ${i + 1}` : 'MANUAL'; });
    map[s.name] = [c];
  });
}
/* A MANUAL line with both routes and the exact commands ({file}, {refill} and {build} are filled in once the slide exists). */
const manualLine = (s, cols, how) => `MANUAL: ${s.name} is not filled - it shows placeholder data, marked "MANUAL ${s.name}", in {file}.
  Either name a column: in that file change "MANUAL ${s.name}" to one of your ${s.kind === 'number' ? 'number ' : s.kind === 'text' ? 'text ' : ''}columns (${cols.join(', ') || 'none fits yet'})${how ? `; ${s.name} must be worked out first (${how}): add that column to your data` : ''}, then run
    {refill}
  Or type the figures by hand: replace the placeholder figures with yours, delete "MANUAL ${s.name}" from that item (the "col" in a chart, the data-cols entry in a table), and change data-manual="${s.name}" to data-typed="${s.name}" on it; then run
    {build}
  build and check list this slot until one of the two is done.`;
const fillTokens = (s, dir, file, id) => s.split('{file}').join(`slides/${file}`).split('{id}').join(id).split('{refill}').join(`${ME} refill "${dir}" ${id}`).split('{build}').join(`${ME} build "${dir}"`);
function getItem(I, id) { try { return I.get(id); } catch (e) { stop(`no library item ${id}. The library's index pages list the ids (support/index/slides.md, charts.md, tables.md, hero-cards.md, animations.md).`); } }
function facts(rows, label, value, fmt) {
  if (!label || !value || !rows.length || !rows.every(r => typeof r[value] === 'number')) return '';
  const order = rows.map((r, i) => i).sort((a, b) => rows[b][value] - rows[a][value]);
  fmt = fmtFor(fmt, value);
  const at = i => `${fmtNum(rows[i][value], fmt)} (${rows[i][label]})`;
  return `Facts for the words (${pretty(value)}): largest ${at(order[0])}` + (order.length > 1 ? `; second ${at(order[1])}; smallest ${at(order[order.length - 1])}` : '') +
    `; latest ${at(rows.length - 1)}; total ${fmtNum(rows.reduce((a, r) => a + r[value], 0), fmt)}; ${rows.length} rows.`;
}
/* Facts for every number column shown (a series, a table column), at most 8. */
function factsAll(rows, label, cols, fmt) {
  const out = [...new Set(cols)].slice(0, 8).map(c => facts(rows, label, c, fmt)).filter(Boolean);
  if (cols.length > 8) out.push(`(${cols.length - 8} more columns not listed)`);
  return out;
}
function plainSlide({ id, section, headline, spot, from, footnote }) {
  return `<section id="${id}"${section ? ` data-section="${escA(section)}"` : ''}${from ? ` data-from="${from}"` : ''}>
  <p class="kicker" data-spot="kicker">${section ? esc(section) : 'WORD: section name'}</p>
  <h2 data-spot="headline">${headline ? esc(headline) : 'WORD: the point as a sentence; any figure as a placeholder'}</h2>
  <div class="content">
    <div data-place="left" style="flex: 1; display: grid; grid-template-columns: 3fr 2fr; gap: var(--split-gap); min-height: 0; min-width: 0;">
${spot}
      <div class="commentary">
        <h3 data-spot="text">WORD: what is measured, the period</h3>
        <ul data-spot="bullets">
          <li>WORD: what to look at, its figure as a placeholder</li>
          <li>WORD: what it means for this audience</li>
        </ul>
      </div>
    </div>
  </div>
  <div class="footnote" data-spot="footnote">${footnote}</div>
</section>
`;
}
const BLANK_CHART = `      <div class="chart" data-echart data-spot="chart">
        <script type="application/json">{"xAxis": {"type": "category", "data": []}, "yAxis": {"type": "value"}, "series": []}</script>
      </div>`;

function place(dir, files, after, id, text, at, explicit) {
  const ids = files.map(f => readSlide(dir, f).id);
  let base = id, n = 2;
  const taken = x => ids.includes(x) || files.some(f => f.replace(/^\d+[a-z]?-/, '') === `${x}.html`);
  if (taken(id) && explicit) stop(`slide id "${id}" is already used by slides/${files.find(f => readSlide(dir, f).id === id || f.replace(/^\d+[a-z]?-/, '') === `${id}.html`)}. Nothing was written: give another --id, or delete that slide first`);
  while (taken(id)) id = `${base}-${n++}`;
  if (id !== base) console.log(`Note: the slide id "${base}" is already used, so this slide is "${id}". Give --id <name> to choose one.`);
  const name = `00-${id}.html`;
  const finalText = text.replace(/<section id="[^"]*"/, `<section id="${id}"`);
  if (at !== undefined) {   // a fixed number: this slide's file only; no other file is renamed and the deck is not rebuilt
    const num = Number(at);
    if (!Number.isInteger(num) || num < 1) stop(`--at takes a slide number (1, 2, ...), not "${at}"`);
    const taken = fs.readdirSync(path.join(dir, 'slides')).find(f => new RegExp(`^0*${num}[a-z]?-`).test(f));
    if (taken) stop(`slide number ${num} is taken by slides/${taken}. Nothing was written`);
    const fixed = `${String(num).padStart(2, '0')}-${id}.html`;
    try { fs.writeFileSync(path.join(dir, 'slides', fixed), prettyScripts(finalText), { flag: 'wx' }); }
    catch (e) { stop(`slides/${fixed} already exists. Nothing was written`); }
    return { file: fixed, id, fixed: num };
  }
  fs.writeFileSync(path.join(dir, 'slides', name), prettyScripts(finalText));
  const order = files.slice(); order.splice(after + 1, 0, name);
  const done = renumber(dir, order);
  return { file: done[after + 1], id };
}
function sectionNear(dir, files, after, given) {
  if (given !== undefined) return given;
  for (let i = after; i >= 0; i--) { const s = (readSlide(dir, files[i]).attrs.match(/data-section="([^"]*)"/) || [])[1]; if (s) return unesc(s); }
  return 'Results';
}
function reportLines(dir, file) {
  const lines = fs.readFileSync(path.join(dir, 'slides', file), 'utf8').split('\n');
  const hits = [];
  lines.forEach((l, i) => { if (/WORD|data-sample|Sample values|Heading: what|Caption: the/.test(l)) hits.push(`  ${i + 1}: ${l.trim()}`); });
  return { count: hits.length, hits };
}

/* ---------------------------------------------------------------- data for a slide's words */
/* Any slide (a text, statement or figure slide above all, which has no chart, table or tiles) can keep data for its words: rows from a
   data file or report table, kept in the slide file like a chart's, in a hidden <div data-words> that names its data-source (and
   data-shape, data-format), the rows as chart JSON (xAxis: the labels; one series per number column). refill refreshes it, show lists
   its figures, and placeholders in the slide's words follow it. Text columns besides the label (a period, a name) are kept too, as text.
   shown: the columns a chart on the slide holds already (left out unless --slot value names them). Returns { html, said, src } (html null
   when the data has nothing to keep). */
function wordsBlock(a, dir, shown) {
  const said = [];
  let rows, record, label;
  if (a.opt.from) {
    const [typed, an, tb] = a.opt.from.split('::').map(s => s.trim());
    if (!an) stop('--from "<report folder>::<section>[::<table>]" (the folder alone lists its sections and tables: add <deck> CT-34 --from "<folder>")');
    const folder = reportFolder(typed, dir);
    rows = runReport(folder, an, tb); record = `${rel(dir, folder)}::${an}${tb ? '::' + tb : ''}`; label = `${path.basename(folder)} report, ${an.replace(/^s\d+_/, '')}${tb ? ' ' + tb : ''}`;
  } else {
    const f = path.resolve(a.opt.data);
    if (!fs.existsSync(f)) stop(`data file ${f} not found`);
    rows = readTable(f); record = rel(dir, f); label = path.basename(f);
  }
  const cols = Object.keys(rows[0] || {}), isText = c => rows.slice(0, 200).some(r => typeof r[c] === 'string' && r[c] !== '');
  let lab, vals;
  a.slots.forEach(s => {
    const at = String(s).indexOf('='), k = String(s).slice(0, at).trim();
    if (at < 1 || !/^(label|value)$/.test(k)) { said.push(`Ignored --slot ${s}: data for the words takes --slot label=<text column> and --slot value=<number column>[,<number column> ...].`); return; }
    const cs = String(s).slice(at + 1).split(',').map(x => x.trim()).filter(Boolean), absent = cs.filter(c => !cols.includes(c)), ok = cs.filter(c => cols.includes(c));
    if (absent.length) said.push(`--slot ${k}: the data has no column ${absent.join(', ')} (columns: ${cols.join(', ')}).`);
    if (k === 'label') { lab = ok[0] || null; if (ok.length > 1) said.push(`label takes one column: used ${ok[0]}.`); } else vals = ok;
  });
  if (lab === undefined) lab = cols.find(isText) || null;   // no label given: the first text column
  const held = vals ? [] : (shown || []).filter(c => cols.includes(c) && c !== lab);   // columns a chart on the slide already holds: read from the chart
  vals = (vals || cols.filter(c => !held.includes(c))).filter(c => c !== lab);   // number columns, and text columns (periods, names) too
  if (held.length) said.push(`Left out ${held.join(', ')}: the slide's chart already holds ${held.length > 1 ? 'them' : 'it'}, and its placeholders read the chart (--slot value= to keep ${held.length > 1 ? 'them' : 'it'} anyway).`);
  if (!rows.length || !vals.length) { said.push(`MANUAL: ${record} has no ${rows.length ? 'number column' : 'rows'} to keep for the words of {file} (columns: ${cols.join(', ') || 'none'}). Give data that has them: ${ME} data "${dir}" {id} --data <file> --slot label=<text column> --slot value=<number column>`); return { html: null, said }; }
  let shape = null;
  if (lab && new Set(rows.map(r => r[lab])).size < rows.length) {   // raw rows: summed (or averaged) by the label, days as months when there are many
    const days = rows.every(r => typeof r[lab] === 'string' && ISO_DAY.test(r[lab])), month = days && new Set(rows.map(r => r[lab])).size > 24;
    const periods = month || rows.slice(0, 50).every(r => PERIOD.test(String(r[lab])) || ISO_DAY.test(String(r[lab])));
    shape = { agg: a.opt.agg === 'mean' ? 'mean' : 'sum', by: lab, month, order: periods ? 'label' : vals[0] };
    rows = applyShape(rows, shape);
    said.push(`Grouped: ${shape.agg} by ${lab}${month ? ' month' : ''}, ${rows.length} rows, ${periods ? 'in order' : `largest ${vals[0]} first`}.`);
  }
  const top = a.opt.top !== undefined ? Number(a.opt.top) : 0;
  if (top > 0 && rows.length > top) { const all = rows.length; rows = rows.slice(0, top); shape = Object.assign(shape || {}, { top }); said.push(`Kept the first ${top} of ${all} rows.`); }
  const nums = vals.filter(c => !isText(c)), first = nums[0] || vals[0];
  vals = nums.concat(vals.filter(c => !nums.includes(c)));   // number columns first: the first series is a number one
  const guess = () => { const g = guessFormat(first, rows); return WHOLE(g) && rows.some(r => typeof r[first] === 'number' && !Number.isInteger(r[first])) ? (g === '$0' ? '$,' : ',') : g; };   // decimals kept in view
  let fmt = a.opt.format || guess();
  if (!fmtAllValid(fmt)) { said.push(`Ignored --format ${fmt}: it is one of ${FORMAT_NAMES}.`); fmt = guess(); }
  rows = wordsTidy(rows, nums, fmt);
  const o = Object.assign(lab ? { xAxis: { type: 'category', data: [], col: lab } } : {}, { series: vals.map(c => ({ name: pretty(c), data: [], col: c })) });
  refillChart(o, rows, fmt);   // filled as refill fills it
  said.push(`Data for the words: ${lab ? `label=${lab}; ` : 'no label column (rows cannot be named); '}value=${vals.join(',')} from ${record}, ${rows.length} rows.`, formatLine(fmt, !a.opt.format, first));
  const html = `<div data-words data-source="${escA(record)}"${shape ? ` data-shape="${escA(shapeText(shape))}"` : ''} data-format="${fmt}" hidden>\n  <script type="application/json">${JSON.stringify(o).replace(/<\//g, '<\\/')}</script>\n</div>`;
  return { html, said, src: { record, label } };
}
/* The words' numbers are kept as the data has them (a placeholder's format rounds them), but fractions read as percents with %, as on a chart. */
function wordsTidy(rows, cols, fmt) {
  cols.forEach(c => {
    const vs = rows.map(r => r[c]).filter(v => typeof v === 'number'), pct = fmtBase(fmtFor(fmt, c)) === '%' && vs.length && vs.every(v => Math.abs(v) <= 1.5);
    rows.forEach(r => { if (typeof r[c] === 'number') r[c] = pct ? Math.round(r[c] * 1e8) / 1e6 : Math.round(r[c] * 1e6) / 1e6; });
  });
  return rows;
}
/* A chart keeps its data rounded as its format shows it; a series whose figures were rounded also keeps the data's own values in
   "exact", which the words read (placeholders, show, the typed-figure warning). No rounding: no "exact". */
function addExact(o, rows) {
  const col = c => { const v = rows.map(r => (r[c] === '' || r[c] === undefined ? null : r[c])); while (v.length && v[v.length - 1] === null) v.pop(); return v; };
  [].concat(o.series || []).forEach(s => {
    if (!s || typeof s !== 'object') return;
    delete s.exact;
    if (typeof s.col !== 'string' || s.col.includes(',') || typeof s.figure === 'string' || !Array.isArray(s.data) || !rows.length || !(s.col in rows[0])) return;
    const ex = col(s.col), shown = s.data.map(d => (d && typeof d === 'object' && !Array.isArray(d) ? d.value : d));
    if (ex.length === shown.length && ex.some((v, i) => typeof v === 'number' && typeof shown[i] === 'number' && Math.abs(v - shown[i]) > 1e-9)) s.exact = ex;
  });
}
/* The line add prints about the number format: what it is, what follows it, how to change it. */
const formatLine = (fmt, guessed, col) => `Number format: ${fmt}${guessed ? ` (guessed from ${col || 'the data'})` : ''}. Chart labels and axes, table cells, and every placeholder written without a format follow it. To change it: --format <format> on add (${FORMAT_NAMES}), or edit data-format on the item and refill.`;
/* A slide file with its data for the words put in: in place of the one it holds, else just before </section>, indented as the
   slide's other parts and with the file's own line endings. Nothing else in the file changes. */
function putWords(text, html) {
  const crlf = /\r\n/.test(text), lf = text.replace(/\r\n/g, '\n');
  const had = lf.match(/[ \t]*<div\b[^>]*\bdata-words\b[^>]*>/);
  const block = ind => prettyScripts(html.split('\n').map(l => ind + l).join('\n'));
  let out;
  if (had) {
    const ind = had[0].match(/^[ \t]*/)[0], start = had.index + ind.length, end = elementEnd(lf, start);
    if (end === -1) stop('the slide\'s <div data-words> has no closing </div>: fix it by hand, then run this again');
    out = lf.slice(0, start) + block(ind).slice(ind.length) + lf.slice(end);
  } else {
    const b = lf.lastIndexOf('</section>'), a = lf.indexOf('<section');
    if (a === -1 || b === -1) stop('the slide file has no <section> ... </section>');
    const ind = ((lf.slice(a).split('\n')[1] || '').match(/^[ \t]*/) || [''])[0] || '  ';
    const lineStart = lf.lastIndexOf('\n', b - 1) + 1, alone = !lf.slice(lineStart, b).trim();   // </section> on a line of its own
    out = alone ? lf.slice(0, lineStart) + block(ind) + '\n' + lf.slice(lineStart) : lf.slice(0, b) + '\n' + block(ind) + '\n' + lf.slice(b);
  }
  return crlf ? out.replace(/\n/g, '\r\n') : out;
}
/* deck.js data <deck> <slide> --data <file> | --from "...": give a slide that is already in the deck data for its words. */
function cmdData(a) {
  const dir = deckOf(a.pos[0]), files = slideFiles(dir);
  if (a.pos[1] === undefined) stop(`say which slide: ${ME} data <deck> <slide> --data <file> [--slot label=<text column>] [--slot value=<number column>[,<number column> ...]]`);
  if (!a.opt.data && !a.opt.from) stop('give the data: --data <file.csv|.json> or --from "<report folder>::<section>[::<table>]"');
  if (a.opt.data && a.opt.from) stop('give --data or --from, not both');
  const f = files[findSlide(dir, files, a.pos[1])], p = path.join(dir, 'slides', f), id = readSlide(dir, f).id || f;
  const before = fs.readFileSync(p, 'utf8').replace(/<div\b[^>]*\bdata-words\b[\s\S]*?<\/script>/g, '');   // the chart's columns (not the words' own)
  const w = wordsBlock(a, dir, [...before.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(m => { try { return colsOfChart(JSON.parse(m[1])); } catch (e) { return []; } }));
  const say = s => s.split('{file}').join(`slides/${f}`).split('{id}').join(id);
  if (!w.html) stop(say(w.said.filter(s => /^MANUAL:/.test(s)).join(' ').replace(/^MANUAL: /, '')));
  const text = fs.readFileSync(p, 'utf8'), had = /<div\b[^>]*\bdata-words\b/.test(text);
  fs.writeFileSync(p, putWords(text, w.html));
  const built = rebuild(a, dir);
  console.log(`slides/${f}: ${had ? 'its data for the words now comes' : 'its words now have data'} from ${w.src.record}. ${built}`);
  w.said.forEach(s => console.log(say(s)));
  printFigures(dir, f, id);
  console.log(`\nThen: write those placeholders in place of typed figures in slides/${f}, and ${ME} build "${dir}"`);
}

function cmdAdd(a) {
  if (a.opt.from && !a.opt.from.includes('::')) {   // a report folder alone: say what it offers
    const folder = reportFolder(a.opt.from, path.resolve(a.pos[0] && fs.existsSync(a.pos[0]) ? a.pos[0] : '.'));
    console.log(`What ${folder} offers (use as --from "${a.opt.from.replace(/[\\/]+$/, '')}::<section>::<table>"):\n${catalog(folder)}`);
    return;
  }
  const dir = deckOf(a.pos[0]);
  let files = slideFiles(dir);
  const ids = a.pos.slice(1);
  if (ids.some(x => /^AN-\d/.test(x))) return cmdAnimate(a);   // an animation id: the animate command does it
  if (a.opt.data && !fs.existsSync(path.resolve(a.opt.data))) stop(`data file ${path.resolve(a.opt.data)} not found`);
  const I = lib(dir, a.opt.library);
  const notes = [];
  ids.forEach(x => { if (!/^[A-Z]{2}-\d{2,}$/.test(x)) stop(`"${x}" is not a library id (two capitals, a hyphen, two digits, such as LV-05 or CT-34)`); getItem(I, x); });
  const slideId = ids.find(x => SLIDE_ID.test(x)), itemId = ids.find(x => ITEM_ID.test(x));
  ids.filter(x => x !== slideId && x !== itemId).forEach(x => notes.push(`Ignored ${x}: add takes one slide id and one chart, table or hero card id (${getItem(I, x).h.type}s: ${/^TH-/.test(x) ? 'deck.js theme' : 'not added to slides'}).`));
  if (!slideId && !itemId) stop('give a slide id (FR EX LV CH CP BD UN DE BK), a chart, table or hero card id (CT TB HC), or both');
  const after = a.opt.after === undefined ? files.length - 1 : String(a.opt.after) === '0' ? -1 : findSlide(dir, files, a.opt.after);
  const isFrame = slideId && /^FR-/.test(slideId);
  const section = isFrame && a.opt.section === undefined ? undefined : sectionNear(dir, files, after, a.opt.section);
  if (slideId && !itemId && (a.opt.data || a.opt.from) && !(I.copyOf(getItem(I, slideId)).spots || []).some(s => /^(chart|table)/.test(s))) {   // no chart or table spot: the data is kept for its words
    const w = wordsBlock(a, dir);
    if (a.opt.by) w.said.push(`Ignored --by ${a.opt.by}: data for the words takes no --by.`);
    finishAdd(I, a, dir, files, after, section, slideId, null, null, w.html ? w.src : null, notes.concat(w.said), w.html);
    return;
  }
  if (slideId && !itemId && (a.opt.data || a.opt.from || a.slots.length || a.opt.by))
    notes.push(`MANUAL: ${slideId}'s own chart holds sample values and takes no data, so the slide went in without your data (as {file}). To show the data, run
    ${ME} add "${dir}" ${slideId} CT-34 ${a.opt.data ? `--data "${a.opt.data}"` : a.opt.from ? `--from "${a.opt.from}"` : '--data <file>'} ${a.slots.map(s => `--slot "${s}"`).join(' ') || '--slot label=<text column> --slot value=<number column>'}${a.opt.by ? ` --by ${a.opt.by}` : ''}
  (CT-34 is plain bars; CT-35 line, CT-36 stacked bars, TB-09 table and HC-15 cards also take data; deck.js show <id> lists their slots), then delete {file}.`);
  if (slideId && itemId) {   // a slide with no spot for the item: both go in, the item on a plain chart slide right after
    const spots = I.copyOf(getItem(I, slideId)).spots || [];
    if (!(a.opt.spot ? spots.includes(a.opt.spot) : spotFor(itemId, spots))) {
      const first = finishAdd(I, a, dir, files, after, section, slideId, null, null, null,
        notes.concat([`MANUAL: ${slideId} has no ${a.opt.spot ? `spot "${a.opt.spot}"` : 'chart spot'} (its spots: ${spots.join(', ')}), so ${itemId} went on a plain chart slide right after it. Keep both, or move the item by hand.`]));
      files = slideFiles(dir);
      const b = Object.assign({}, a, { opt: Object.assign({}, a.opt, { headline: undefined, id: undefined }) });
      const p = prepareItem(I, b, dir, itemId, /^(chart|table|hero card)$/, 'a chart, table or hero card');
      finishAdd(I, b, dir, files, files.indexOf(first), sectionNear(dir, files, files.indexOf(first), a.opt.section), null, itemId, p.item, p.src, p.said);
      return;
    }
  }
  const { item, src, said } = itemId ? prepareItem(I, a, dir, itemId, /^(chart|table|hero card)$/, 'a chart, table or hero card') : { item: null, src: null, said: [] };
  finishAdd(I, a, dir, files, after, section, slideId, itemId, item, src, notes.concat(said));
}

/* A library item copied and, with --data or --from, filled: its html carries the data record on its wrapper. */
function prepareItem(I, a, dir, itemId, types, what) {
  let item = null, src = null;
  const said = [];
  {
    const it = getItem(I, itemId);
    if (!types.test(it.h.type)) stop(`${itemId} is a ${it.h.type}, not ${what}`);
    item = I.copyOf(it);
    if (a.opt.data || a.opt.from) {
      let rows, record, label;
      if (a.opt.from) {
        const [typed, an, tb] = a.opt.from.split('::').map(s => s.trim());
        if (!an) stop('--from "<report folder>::<section>[::<table>]" (the folder alone lists its sections and tables)');
        const folder = reportFolder(typed, dir);
        rows = runReport(folder, an, tb);
        record = `${rel(dir, folder)}::${an}${tb ? '::' + tb : ''}`;
        label = `${path.basename(folder)} report, ${an.replace(/^s\d+_/, '')}${tb ? ' ' + tb : ''}`;
      } else {
        const f = path.resolve(a.opt.data);
        if (!fs.existsSync(f)) stop(`data file ${f} not found`);
        rows = readTable(f); record = rel(dir, f); label = path.basename(f);
      }
      if (!rows.length) said.push(`MANUAL: the data has no rows, so ${itemId} went in on placeholder data in {file}. Point it at data that has rows:
    {refill} --data <file>`);
      const sm = slotMap(a.slots, item.data, rows, itemId, said);
      const map = sm.map;
      /* raw rows (a label repeats, or --by): sum the numbers by it, days become months when there are many;
         --by makes one column per group; tables keep their first rows (--top) */
      const textSlot = item.data.find(s => s.kind === 'text' && (map[s.name] || []).length);
      const by = textSlot ? map[textSlot.name][0] : null;
      let shape = null;
      let split = a.opt.by;
      if (split && !by) { said.push(`Ignored --by ${split}: the label slot has no column.`); split = null; }
      if (split && rows.length && !(split in rows[0])) { said.push(`Ignored --by ${split}: the data has no column "${split}" (columns: ${Object.keys(rows[0]).join(', ')}).`); split = null; }
      const splitSlot = split && item.data.find(s => s.kind === 'number' && /one or more|any/.test(s.count) && (map[s.name] || []).length);
      if (split && !splitSlot) { said.push(`Ignored --by ${split}: ${itemId} takes one value column, so it cannot show one line or bar per group (CT-34 bars, CT-35 lines and CT-36 stacked bars can).`); split = null; }
      if (split && map[splitSlot.name].length !== 1) { said.push(`--by splits one column: used ${map[splitSlot.name][0]}.`); map[splitSlot.name] = map[splitSlot.name].slice(0, 1); }
      if (!by && sm.missing.some(s => s.kind === 'text') && rows.length > 5) { rows = rows.slice(0, 5); said.push('The label slot has no column: placeholder labels on the first 5 rows.'); }
      if (by && (split || new Set(rows.map(r => r[by])).size < rows.length)) {
        const days = rows.every(r => typeof r[by] === 'string' && ISO_DAY.test(r[by]));
        const month = days && new Set(rows.map(r => r[by])).size > 24;
        const firstNum = item.data.filter(s => s.kind === 'number').flatMap(s => map[s.name] || [])[0];
        const periods = month || rows.slice(0, 50).every(r => PERIOD.test(String(r[by])) || ISO_DAY.test(String(r[by])));
        shape = { agg: a.opt.agg === 'mean' ? 'mean' : 'sum', by, month, order: periods ? 'label' : firstNum };
        if (split) {
          const slot = splitSlot;
          Object.assign(shape, { split, value: map[slot.name][0], order: periods ? 'label' : undefined });
          rows = applyShape(rows, shape);
          if (rows.parts.length > 6) said.push(`${split} has ${rows.parts.length} groups: a slide reads 4 at most.`);
          map[slot.name] = rows.parts;
        } else rows = applyShape(rows, shape);
        said.push(`Grouped: ${shape.agg} by ${by}${month ? ' month' : ''}${split ? `, one ${item.type === 'chart' ? 'series' : 'column'} per ${split} (${map[splitSlot.name].join(', ')})` : ''}, ${rows.length} rows, ${periods ? 'in order' : shape.order ? `largest ${shape.order} first` : 'in source order'}.`);
      }
      if (SORT_FIRST[itemId] && (map[SORT_FIRST[itemId]] || []).length && !(shape && shape.by)) {   // largest first, as the item's recipe says
        const c = map[SORT_FIRST[itemId]][0];
        rows = rows.slice().sort((x, y) => (toNumber(y[c]) || 0) - (toNumber(x[c]) || 0));
        shape = Object.assign(shape || {}, { order: c });
        said.push(`Sorted largest ${c} first (the item's recipe).`);
      }
      let top = a.opt.top !== undefined ? Number(a.opt.top) : item.type === 'table' ? 8 : 0;
      if (a.opt.top !== undefined && !(top > 0)) { said.push(`Ignored --top ${a.opt.top}: give a number of rows, such as --top 8.`); top = item.type === 'table' ? 8 : 0; }
      if (top && rows.length > top) {
        const all = rows.length, parts = rows.parts;
        rows = rows.slice(0, top); rows.parts = parts;
        shape = Object.assign(shape || {}, { top });
        said.push(`Kept the first ${top} of ${all} rows${a.opt.top === undefined ? ' (a slide reads about 8; --top N to change)' : ''}.`);
      }
      if (!rows.length) rows = [{}, {}, {}, {}, {}];
      /* slots worked out from others: largest first where the item wants it, then the calculations add can do */
      const derived = derivedSlots(item);
      const calc = applyCalc(itemId, rows, map, said);
      Object.entries(derived).forEach(([n, how]) => {
        if ((map[n] || []).length && !(COMPUTE[itemId] || {})[n]) said.push(`${n} must be worked out first (${how}); check that ${map[n].join(', ')} already holds that.`);
      });
      const missing = item.data.filter(s => /^(one|one or more)$/.test(s.count) && !(map[s.name] || []).length);
      placeholders(rows, missing, map);   // required slots with no column: marked placeholder data
      missing.forEach(s => said.push(manualLine(s, s.kind === 'text' ? sm.texts : s.kind === 'number' ? sm.nums : sm.texts.concat(sm.nums), derived[s.name])));
      const numCols = item.data.filter(s => s.kind !== 'text').flatMap(s => map[s.name] || []).filter(c => rows.length && c in rows[0]);
      let fmt = a.opt.format || (shape && shape.split ? guessFormat(shape.value, rows.map(r => ({ [shape.value]: r[numCols[0]] }))) : numCols[0] && !/^MANUAL /.test(numCols[0]) ? guessFormat(numCols[0], rows) : 'none');
      if (!fmtAllValid(fmt)) { said.push(`Ignored --format ${fmt}: it is one of ${FORMAT_NAMES}.`); fmt = numCols[0] ? guessFormat(numCols[0], rows) : 'none'; }
      const pct = new Set(Object.entries(COMPUTE[itemId] || {}).filter(([, v]) => /^(runshare|rowpct)$/.test(v[0])).flatMap(([k]) => map[k] || []));   // worked-out shares read in %
      const exact = wordsTidy(rows.map(r => Object.assign({}, r)), numCols.filter(c => !pct.has(c)), fmt);   // the data's own values, for the words
      rows = tidy(rows, numCols.filter(c => !pct.has(c)), fmt);
      let html = fillBlock(I, item.html, rows, map, fmt, pct);
      html = html.replace(/(<script type="application\/json"[^>]*>)([\s\S]*?)(<\/script>)/g, (m, x, j, y) => { const o = JSON.parse(j); addExact(o, exact); monthAxis(o); return x + JSON.stringify(o) + y; });
      html = html.replace(/\s*<p class="lib-source"[^>]*>Sample values[^<]*<\/p>/, '');
      const attrs = ` data-source="${escA(record)}"${shape ? ` data-shape="${escA(shapeText(shape))}"` : ''} data-format="${fmt}"` +
        (calc ? ` data-calc="${escA(calc)}"` : '') + (missing.length ? ` data-manual="${missing.map(s => s.name).join(' ')}"` : '') +
        (item.type === 'chart' && !item.draw ? '' : ` data-cols="${escA(colsText(map, Object.keys(rows[0] || {})))}"`);
      html = html.replace(/^<div data-item="([^"]+)"/, `<div data-item="$1"${attrs}`);
      item.html = html;
      src = { label, record };
      const labelCol = textSlot ? map[textSlot.name][0] : null;
      said.push(`Data: ${Object.entries(map).map(([k, v]) => `${k}=${v.join(',')}`).join('; ')} from ${record}.`, formatLine(fmt, !a.opt.format, numCols[0]));
      said.push(...factsAll(rows, labelCol, numCols.filter(c => !/^MANUAL /.test(c) && !pct.has(c)), fmt), ...factsAll(rows, labelCol, [...pct], '%'));
    } else {
      item.html = stripControls(item.html).replace(/^<div data-item="([^"]+)"/, '<div data-item="$1" data-sample');
      said.push(`${itemId} holds library sample values: give --data or --from with --slot to fill it (${item.dataLine}).`);
    }
    if (item.js && /data-csv/.test(item.js)) item.js = '';
    if (item.type !== 'chart') {   // the item's own wording (heading, caption, notes): every text not filled from data
      const tree = parse(item.html);
      prefixAll(tree, 'WORD: ', x => attr(x, 'data-slot') !== null || attr(x, 'data-rows') !== null || /^(button|script|style)$/.test(x.tag) || /\blib-source\b/.test(attr(x, 'class') || ''));
      item.html = serialize(tree);
    }
  }
  return { item, src, said };
}

function finishAdd(I, a, dir, files, after, section, slideId, itemId, item, src, said, wordsHtml) {
  /* the slide */
  const basis = item ? ((item.html.match(/<p class="basis">([\s\S]*?)<\/p>/) || [])[1] || '') : '';
  const foot = `WORD: ${basis && !/^What is measured/.test(basis) ? basis.replace(/\.?\s*Sample values\.?/, '') : 'what data, the period, what was left out'}.`.replace(/\.\./g, '.');   // no file name: a slide names none
  let text, from = [slideId, itemId].filter(Boolean).join(' ');
  if (!slideId) {
    const wrap = item.html.replace(/<p class="basis">[\s\S]*?<\/p>\s*/, '').replace(/^<div data-item="([^"]+)"/, '<div data-item="$1" data-spot="chart"');
    text = plainSlide({ id: 'x', section, headline: a.opt.headline, from, footnote: foot, spot: wrap.split('\n').map(l => '      ' + l).join('\n') });
  } else {
    const sl = I.copyOf(getItem(I, slideId));
    let block = sl.html;
    const spots = sl.spots || [];
    if (item) {
      const spot = a.opt.spot || spotFor(itemId, spots);
      if (!spot) stop(`${slideId} has no spot that can take ${itemId} (its spots: ${spots.join(' ')}). Add ${itemId} alone for a plain chart slide.`);
      if (!spots.includes(spot)) stop(`${slideId} has no spot "${spot}"; its spots: ${spots.join(' ')}`);
      const ind = ((block.split('\n').find(l => l.includes(`data-spot="${spot}"`)) || '').match(/^\s*/) || [''])[0];
      block = I.swap(block, Object.assign({}, item, { html: item.html.split('\n').map((l, i) => (i ? ind + '  ' : '') + l).join('\n').replace(/\n\s*<\/div>$/, `\n${ind}</div>`) }), spot).html;
    }
    const tree = parse(block);
    walk(tree, (n, parent) => {
      if (n.tag === 'section') {
        setAttr(n, 'data-component', null); setAttr(n, 'id', 'x');
        if (section !== undefined) setAttr(n, 'data-section', escA(section));
        setAttr(n, 'data-from', from);
        return;
      }
      const s = attr(n, 'data-spot');
      if (!s) return;
      if (n.tag === 'div' && attr(n, 'data-item') !== null) {   // the swapped item: its spot's grid uses the deck's gap
        if (parent && /grid/.test(attr(parent, 'style') || '')) setAttr(parent, 'style', attr(parent, 'style').replace(/gap:\s*\d+px/, 'gap: var(--split-gap)'));
        return false;
      }
      if (/^(chart|table)/.test(s)) { setAttr(n, 'data-sample', null); n.attrs.push(['data-sample', null]); if (parent && /grid/.test(attr(parent, 'style') || '')) setAttr(parent, 'style', attr(parent, 'style').replace(/gap:\s*\d+px/, 'gap: var(--split-gap)')); return false; }
      if (s === 'kicker' && section) { n.children = [esc(section)]; return false; }
      if (s === 'headline' && a.opt.headline) {   // the headline's own text; anything nested (a quote's cite) stays to word
        const i = n.children.findIndex(c => typeof c === 'string' && c.trim());
        if (i === -1) n.children = [esc(a.opt.headline)];
        else { n.children[i] = n.children[i].replace(/\S[\s\S]*\S|\S/, () => esc(a.opt.headline)); n.children.filter(c => typeof c === 'object').forEach(c => prefixAll(c, 'WORD: ')); }
        return false;
      }
      if (s === 'footnote' && item) { n.children = [foot]; return false; }
      prefixAll(n, 'WORD: ');   // every piece of text in the spot: a bullet each, a quote and its cite
      return false;
    });
    text = serialize(tree).replace(/^\s+/, '').replace(/\n[ \t]*(?=\n)/g, '').replace(/\n {6}<\/section>\s*$/, '\n</section>') + '\n';
    if (slideId && !item && /data-sample/.test(text)) said.push(`${slideId} keeps its library sample chart or table (marked data-sample). To fill it, add ${slideId} with a chart id and --data, or edit it by hand.`);
  }
  if (wordsHtml) text = putWords(text, wordsHtml);   // data for the words of a slide with no chart or table spot
  if (item && item.css) text += `<style>\n${item.css}\n</style>\n`;
  (item && item.scripts || []).forEach(u => { text += `<script src="${u}"></script>\n`; });   // a freeform item's drawing library (the deck loads it once)
  (item && item.maps || []).forEach(n => {   // a map it draws (support/maps/<name>.js): copied once into maps/; build puts it in the deck before host-runtime.js
    const from = inLib(I.folder, path.join('maps', n + '.js')), to = path.join(dir, 'maps', n + '.js');
    if (!fs.existsSync(from) || fs.existsSync(to)) return;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    const lic = from.replace(/\.js$/, '-LICENSE.txt');
    if (fs.existsSync(lic)) fs.copyFileSync(lic, to.replace(/\.js$/, '-LICENSE.txt'));
  });
  if (item && item.js) text += `<script>\n${item.js}\n</script>\n`;
  const tidyId = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'slide';
  let want = a.opt.id ? tidyId(a.opt.id) : slug(a.opt.headline || (src && item ? `${item.name} ${src.label.replace(/\.\w+$/, '')}` : (slideId ? getItem(I, slideId).h.name : item.name)));
  if (a.opt.id && want !== a.opt.id) said.unshift(`--id ${a.opt.id} became ${want} (lowercase letters, digits and hyphens).`);
  const done = place(dir, files, after, want, text, a.opt.at, !!a.opt.id);
  if (!done.fixed) build(dir, true);
  const r = reportLines(dir, done.file);
  console.log(done.fixed
    ? `Added slides/${done.file} (${from}${src ? `, data from ${src.record}` : ''}) as slide ${done.fixed}. No other slide was renumbered and the deck was not rebuilt: run build when every slide is in.`
    : `Added slides/${done.file} (${from}${src ? `, data from ${src.record}` : ''}), slide ${after + 2} of ${files.length + 1}.`);
  const manual = said.filter(s => /^MANUAL:/.test(s)).map(s => fillTokens(s, dir, done.file, done.id));
  said.filter(s => !/^MANUAL:/.test(s) && !/^Facts for the words/.test(s)).forEach(s => console.log(fillTokens(s, dir, done.file, done.id)));   // the facts: printed as placeholders below
  if (manual.length) console.log(`\n${manual.join('\n')}`);
  printFigures(dir, done.file, done.id);
  console.log(`\nWords to write: edit only these ${r.count} line${r.count === 1 ? '' : 's'} of slides/${done.file}:\n${r.hits.join('\n') || '  (none)'}`);
  console.log(`\nThen: ${ME} build "${dir}"`);
  return done.file;
}

function cmdOwn(a) {
  const dir = deckOf(a.pos[0]);
  const files = slideFiles(dir);
  const after = a.opt.after === undefined ? files.length - 1 : String(a.opt.after) === '0' ? -1 : findSlide(dir, files, a.opt.after);
  const section = sectionNear(dir, files, after, a.opt.section);
  const text = plainSlide({ id: 'x', section, headline: a.opt.headline, spot: BLANK_CHART, footnote: 'WORD: what data, the period, what was left out.' });
  const done = place(dir, files, after, a.opt.id || slug(a.opt.headline || 'own-chart'), text, a.opt.at, !!a.opt.id);
  if (!done.fixed) build(dir, true);
  const r = reportLines(dir, done.file);
  console.log(done.fixed
    ? `Added slides/${done.file}: a blank slide, as slide ${done.fixed}. No other slide was renumbered and the deck was not rebuilt: run build when every slide is in.`
    : `Added slides/${done.file}: a blank slide (headline, chart spot with empty options, commentary), slide ${after + 2} of ${files.length + 1}.`);
  console.log('Write the chart options in its <script type="application/json"> (references/make-your-own-slide.md); or put a table, cards or text in the chart spot instead.');
  console.log(`\nWords to write: edit only these ${r.count} lines of slides/${done.file}:\n${r.hits.join('\n')}`);
  console.log(`\nThen: ${ME} build "${dir}"`);
}

/* The figures a slide's data offers, one line each: its name, its value now, the placeholder that writes it (and, for a negative figure,
   the one that drops the sign). Then each row by its label, then the differences between two rows: always for 5 rows or fewer, for any
   number with diffs. rowsMax: rows listed before "... and N more". */
function figureLines(series, opt) {
  opt = opt || {};
  const out = [];
  const fig = (k, name, metric, args) => {   // [name, value, placeholder, no-sign or month placeholder]
    const s = series[k], pre = k ? `${s.key}.` : '', at = k ? s.key : undefined;
    const m0 = ROW_METRICS[metric] ? rowMetric(s, metric, args) : seriesMetrics(s).find(x => x.name === metric);
    const r = resolveFigure(series, at, metric, m0 && !m0.why ? listFormat(s, m0) : undefined, args);
    if (r.why) return null;
    const body = `${pre}${metric}${args !== undefined ? `[${args}]` : ''}`, label = r.fmt === '';
    const ph = `{${body}${label || r.fmt === 'as shown' ? '' : ':' + r.fmt}}`;
    if (label) { const mo = sayLabel(metric, r.text, 'month_long'); return [name, String(r.text), ph, mo.why ? '' : `as a month: ${mo.text}  {${body}:month_long}  (or :month, :year)`]; }
    const neg = /^\s*[-−]/.test(String(r.text)) ? resolveFigure(series, at, metric, r.fmt === 'as shown' ? 'abs' : 'abs' + r.fmt, args) : null;
    return [name, String(r.text), ph, neg && !neg.why ? `no sign: ${neg.text}  {${body}:${r.fmt === 'as shown' ? 'abs' : 'abs' + r.fmt}}` : ''];
  };
  const table = rows => { const w = Math.max(...rows.map(r => r[0].length)), w2 = Math.max(...rows.map(r => r[1].length)), w3 = Math.max(...rows.map(r => r[2].length)); rows.forEach(r => out.push(`  ${r[0].padEnd(w)}  ${r[1].padEnd(w2)}  ${r[3] ? r[2].padEnd(w3) + '   ' + r[3] : r[2]}`)); };
  series.forEach((s, k) => {
    const what = [s.words ? 'data for the words' : s.kind === 'table' ? 'table or tiles' : 'chart', s.kind === 'text' ? 'text' : '', s.hidden ? 'a hidden helper series (a waterfall\'s base: the running total under each step)' : ''].filter(Boolean).join(', ');
    const naming = s.key !== s.col ? `; the column "${s.col}" is named ${s.key}${/_words$/.test(s.key) && s.words ? ', as the chart shows ' + s.key.replace(/_words$/, '') : ''}` : '';
    out.push('', `Series ${k + 1}: ${s.key}  (${what}, ${s.values.length} point${s.values.length === 1 ? '' : 's'}, data format ${s.fmt}${naming}${k ? `; write it as {${s.key}.metric}` : '; the first series needs no prefix'})`);
    table(seriesMetrics(s).map(m => fig(k, m.name, m.name)).filter(Boolean));
    if (s.kind === 'table') out.push(`  Figures print as the cell shows them, unit and all ($8.2M, 13.0%): write {${k ? s.key + '.' : ''}row[...]} with no $ or % around it. A column's own unit or decimals: give it its own format on add (--format "$short; ${s.col}=%.1"; data-format on the item, then refill). total, average, the changes and the differences are not offered: ${TABLE_ONLY}.`);
    const labs = s.labels.map(l => (l === null || l === undefined ? null : String(l).trim()));
    const named = labs.map((l, i) => (l && labs.indexOf(l) === i ? labelArg(l) : null)).filter(Boolean);
    if (!named.length) { out.push('  No row labels: row, diff and diff_pct are not offered.'); return; }
    const max = opt.rowsMax || 40;
    out.push('  Rows, by label:');
    table(named.slice(0, max).map(l => fig(k, `row[${l}]`, 'row', l)).filter(Boolean));
    if (named.length > max) out.push(`  ... and ${named.length - max} more rows (${opt.show || `${ME} show <deck> <slide>`} lists them all).`);
    if (s.kind === 'table' || s.kind === 'text' || named.length < 2) return;
    if (named.length > 5 && !opt.diffs) { out.push(`  Differences between two rows: {${k ? s.key + '.' : ''}diff[A,B]} (A minus B) and {${k ? s.key + '.' : ''}diff_pct[A,B]} (A against B, in %), with two labels above; ${opt.show || `${ME} show <deck> <slide>`} --diffs lists them all.`); return; }
    out.push('  Differences (the first row minus the second; swap the labels for the other way round), then the same in %:');
    const pairs = [];
    named.forEach((x, i) => named.forEach((y, j) => { if (i < j) pairs.push([x, y]); }));
    const rows = [];
    pairs.slice(0, 300).forEach(([x, y]) => { const d = fig(k, `diff[${x},${y}]`, 'diff', `${x},${y}`), p = fig(k, `diff_pct[${x},${y}]`, 'diff_pct', `${x},${y}`); if (d) rows.push([d[0], d[1], d[2], [p ? `${p[1]}  ${p[2]}` : '', d[3]].filter(Boolean).join('   ')]); });
    table(rows);
    if (pairs.length > 300) out.push(`  ... and ${pairs.length - 300} more pairs.`);
  });
  return out;
}
const FIGURE_HELP = [
  'Write a placeholder in a headline, bullet, text, figure spot or footnote: {metric}, {metric:format} or {series.metric:format}. `build` fills it; the slide file keeps it. Paste them as listed below: their formats keep the data\'s precision.',
  'A series is named by its column: lower case, _ for spaces and signs ("Without high-cost members" is without_high_cost_members); the first needs no name.',
  'A row by its label: {row[West]}; the difference between two rows: {diff[West,East]} (West minus East), {diff_pct[West,East]} (West against East, in %). A label holding a space, comma or bracket goes in double quotes: {row["All members"]}.',
  '"first" and "latest" follow the order of the data as it sits in the slide (first row or point to last), not a sort by date.',
  'Formats, after a colon: $short $7.5M, short 7.5M, $0 $1,209, 0 1,209, $, $1,209.46, "," 1,209.46, % 12.3%, none. Before it: + shows the sign (+$short), abs drops it (abs% prints -1.0 as 1%; for "down 1%"). After it: .1 .2 or .3 decimals, always shown (%.1 prints 1.0%). No format: the item\'s data format (shown below), changes in % in %, count as a whole number. The chart\'s own labels and axes follow its data-format, not a placeholder.',
  `A label or text figure (a month, a period) takes ${LABEL_FORMATS}: "{first_label:month_long} to {latest_label:month_long}" prints "October 2024 to September 2026"; {count} is how many rows (months) there are.`,
];
/* deck.js show <deck> <slide>: every metric the slide's data offers, with its value now and the placeholder that writes it. */
function showFigures(a) {
  const dir = deckOf(a.pos[0]), files = slideFiles(dir), i = findSlide(dir, files, a.pos[1]), f = files[i];
  const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8'), sec = splitSlide(text, f).section, series = slideSeries(sec);
  const out = [`${slideLabel(i, readSlide(dir, f).id, f)} (slides/${f}): figures its words can follow`];
  if (!series.length) out.push(`No data in this slide (no chart series, table, tiles or data for its words): a placeholder in its words is left as written. To give its words data: ${ME} data "${dir}" ${readSlide(dir, f).id || f} --data <file> (change-a-slide.md, worked edit e).`);
  else out.push(...FIGURE_HELP, ...figureLines(series, { diffs: !!a.opt.diffs, show: `${ME} show "${a.pos[0]}" ${a.pos[1]}` }));
  console.log(out.join('\n'));
}
/* After add or data: the placeholders the new slide's words can use, in place of the facts to type. */
function printFigures(dir, file, id) {
  const text = fs.readFileSync(path.join(dir, 'slides', file), 'utf8'), series = slideSeries(splitSlide(text, file).section);
  if (!series.length) return;
  console.log(`\nFigures for the words: paste these placeholders where a figure, month or period goes, footnote included; do not type it (build fills them, and they follow the data). Every metric and format: ${ME} show "${dir}" ${id}`);
  console.log(figureLines(series, { rowsMax: 12, show: `${ME} show "${dir}" ${id}` }).join('\n'));
}

/* ---------------------------------------------------------------- show */
/* One library item's parts, never its code: what it is, its spots or data slots, and with data the columns that fit
   each slot and a ready add command. */
function cmdShow(a) {
  const id = a.pos.find(x => /^[A-Z]{2}-\d{2,}$/.test(x));
  if (!id && a.pos.length === 2) return showFigures(a);   // a slide of a deck: the figures its words can use
  if (!id) stop('give a library id: deck.js show LV-05 [<deck>] [--data <file> | --from "<report>::<section>::<table>"]   or a slide of a deck: deck.js show <deck> <slide>');
  const deckArg = a.pos.find(x => x !== id);
  const base = deckArg ? (resolveDeck(deckArg) || process.cwd()) : process.cwd();
  const I = lib(base, a.opt.library);
  const c = I.copyOf(getItem(I, id));
  const out = [], deck = deckArg ? `"${deckArg}"` : '<deck>';
  const purpose = String(c.purpose || '').replace(/\s+/g, ' ');
  out.push(`${id}  ${c.name}  (${c.type})`, purpose.length > 160 ? purpose.slice(0, purpose.lastIndexOf(' ', 157)) + ' ...' : purpose);
  if (c.type === 'slide') {
    const counts = {};
    (c.spots || []).forEach(s => { const k = s.replace(/-\d+$/, ''); counts[k] = (counts[k] || 0) + 1; });
    out.push(`Spots (the parts you word or fill): ${Object.entries(counts).map(([k, n]) => (n > 1 ? `${k} x${n}` : k)).join(', ')}`);
    const sp = c.spots || [], holder = sp.find(s => /^chart/.test(s)) || sp.find(s => /^table/.test(s)) || sp.find(s => /^figure/.test(s));   // a chart spot first, wherever it sits
    if (/^chart/.test(holder || '')) out.push(`Its own chart shows sample values and takes no data. To show your data, add a chart, table or hero card id after this slide's id; it goes into the ${holder} spot.`);
    else if (/^table/.test(holder || '')) out.push(`Its own table shows sample values and takes no data. A table or hero card id given with it goes into the ${holder} spot; a chart id goes on a plain chart slide after it.`);
    else if (holder) out.push(`No chart spot. A hero card id given with it goes into its ${holder} spot; a chart or table id goes on a plain chart slide after it. --data or --from with no item id keeps the data for its words: placeholders in its text and ${holder} spots follow it.`);
    else out.push('No chart spot: a chart id given with it goes on a plain chart slide after it. --data or --from with no item id keeps the data for its words: placeholders in its text spots follow it.');
  } else if (c.type === 'theme') out.push(`A theme: deck.js theme ${deck} ${id}`);
  else {
    if (c.type === 'animation') out.push(`Moves: ${c.attaches || '-'}.  Fits: ${c.fits || '-'}.`);
    if (!c.data.length) out.push(c.type === 'animation' ? 'No data slots: its data is in its own script, edited by hand.' : 'No data slots.');
    else {
      out.push('Data slots (fill each with --slot <name>=<column>):');
      const w = Math.max(...c.data.map(s => s.name.length));
      const kind = s => (s.kind === 'figure' ? 'one value (a column\'s first value, or typed as is)' : `${s.kind} column${/one or more|any/.test(s.count) ? 's' : ''}`);
      const need = s => ({ one: 'required, one', 'one or more': 'required, one or more', optional: 'optional, one', any: 'optional, any number' }[s.count]);
      const der = derivedSlots(c), comp = COMPUTE[id] || {};
      c.data.forEach(s => {
        out.push(`  ${s.name.padEnd(w)}  ${kind(s)}, ${need(s)}`);
        if (der[s.name] || comp[s.name]) out.push(`  ${''.padEnd(w)}  worked out first: ${der[s.name] || 'from ' + comp[s.name].slice(1).join(' and ')}${comp[s.name] ? ` - add does this from ${comp[s.name][0] === 'rowpct' ? 'the columns you give it' : comp[s.name].slice(1).join(' and ')}` : ' - add cannot: make it a column in your data first, or type it in by hand after adding'}`);
      });
      calcInputs(id).filter(n => !c.data.some(s => s.name === n)).forEach(n => out.push(`  ${n.padEnd(w)}  number column, needed so add can work out ${Object.entries(comp).filter(([, v]) => v.includes(n)).map(([k]) => k).join(', ')}`));
    }
  }
  if (c.recipe) out.push(`Recipe (shape the data first): ${c.recipe}`);
  if ((a.opt.data || a.opt.from) && c.type !== 'theme') {
    let rows, flag;
    if (a.opt.from) { const [t, an, tb] = a.opt.from.split('::').map(s => s.trim()); if (!an) stop('--from "<report folder>::<section>[::<table>]"'); const folder = reportFolder(t, base); rows = runReport(folder, an, tb); flag = `--from "${a.opt.from}"`; }
    else { const f = path.resolve(a.opt.data); if (!fs.existsSync(f)) stop(`data file ${f} not found`); rows = readTable(f); flag = `--data "${a.opt.data}"`; }
    const cols = Object.keys(rows[0] || {}), isText = col => rows.slice(0, 200).some(r => typeof r[col] === 'string' && r[col] !== '');
    const texts = cols.filter(isText), nums = cols.filter(x => !isText(x));
    const slots = c.type === 'slide' ? null : c.data;
    out.push(`Your data: ${rows.length} rows; text columns: ${texts.join(', ') || 'none'}; number columns: ${nums.join(', ') || 'none'}.`);
    const chartId = c.type === 'slide' ? ((c.spots || []).some(s => /^chart/.test(s)) ? 'CT-34' : (c.spots || []).some(s => /^table/.test(s)) ? 'TB-09' : null) : null;   // no chart or table spot: the data is kept for its words
    /* the ready command never maps a raw column onto a slot that is worked out first; it gives the inputs add needs */
    const useId = slots ? id : chartId, useItem = useId ? I.copyOf(getItem(I, useId)) : null;
    const der = useItem ? derivedSlots(useItem) : {}, comp = COMPUTE[useId] || {};
    const use = (useItem ? useItem.data : []).filter(s => !der[s.name] && !(comp[s.name] && comp[s.name][0] !== 'rowpct'))
      .concat(calcInputs(useId).filter(n => !(useItem ? useItem.data : []).some(s => s.name === n)).map(n => ({ name: n, kind: 'number', count: 'one' })));
    const distinct = col => new Set(rows.map(r => r[col])).size;
    const tp = texts.filter(x => distinct(x) > 1).sort((x, y) => distinct(x) - distinct(y)), np = nums.slice(), pick = {};   // labels: the column with fewest groups first
    use.forEach(s => {
      const fit = s.kind === 'text' ? texts : s.kind === 'number' ? nums : cols;
      if (slots) out.push(`  ${s.name}: ${fit.join(', ') || 'no column fits'}`);
      if (/^one/.test(s.count)) { const pool = s.kind === 'text' ? tp : np; const v = pool.find(x => fit.includes(x)); if (v) { pick[s.name] = v; pool.splice(pool.indexOf(v), 1); } }
    });
    const slotArgs = Object.entries(pick).map(([k, v]) => `--slot ${k}=${v}`).join(' ');
    const cmd = c.type === 'animation' ? `animate ${deck} ${id}` : c.type === 'slide' ? (chartId ? `add ${deck} ${id} ${chartId}` : `add ${deck} ${id}`) : `add ${deck} ${id}`;
    if (c.type === 'slide' && !chartId) out.push('Ready to copy (no chart: the data is kept for its words; label: the column that names each row; every other column is kept, text ones too, unless --slot value=<columns> names them):', `  ${ME} ${cmd} ${flag}${tp[0] || texts[0] ? ` --slot label=${tp[0] || texts[0]}` : ''}`);
    else out.push(`Ready to copy${chartId ? ` (with ${chartId === 'CT-34' ? 'CT-34 plain bars in its chart spot; any chart id works' : 'TB-09 table in its table spot; any table or hero card id works'})` : ''}:`, `  ${ME} ${cmd} ${flag} ${slotArgs}`.replace(/\s+$/, ''));
    const lab = Object.entries(pick).find(([k]) => (use.find(s => s.name === k) || {}).kind === 'text');
    if (lab && distinct(lab[1]) < rows.length) out.push(`Raw rows: ${lab[1]} repeats, so the numbers are summed by it (dates by month when there are many).`);
  } else if (c.type !== 'slide' && c.type !== 'theme' && c.data.length) out.push(`With --data <file> or --from "<report>::<section>::<table>", show lists the columns that fit each slot and a ready add command.`);
  console.log(out.join('\n'));
}

/* ---------------------------------------------------------------- animate */
/* An animation (AN id) as a slide of its own, or into a spot of an existing slide (a figure, a chart, a table),
   chosen by what it moves (its attaches line). It plays each time its slide shows. */
function cmdAnimate(a) {
  const dir = deckOf(a.pos[0]);
  const files = slideFiles(dir);
  const rest = a.pos.slice(1), anId = rest.find(x => /^AN-\d{2,}$/.test(x)), key = rest.find(x => x !== anId);
  if (!anId) return cmdAdd(a);   // no animation id: an ordinary add
  if (a.opt.data && !fs.existsSync(path.resolve(a.opt.data))) stop(`data file ${path.resolve(a.opt.data)} not found`);
  const I = lib(dir, a.opt.library);
  const it = getItem(I, anId);
  const fits = it.h.fits || '';
  if (!/\bdeck\b/.test(fits) || /^none/.test(fits)) stop(`${anId} does not fit a deck (${fits}).`);
  const { item, src, said } = prepareItem(I, a, dir, anId, /^animation$/, 'an animation');
  item.html = item.html.replace(/^<div data-item="([^"]+)"/, '<div data-item="$1" data-trigger="manual"');
  said.push(`${anId} moves: ${item.attaches || '-'}. It plays each time its slide shows, has a Replay button, and shows its end state in screenshots, print and PDF.`);
  const own = (after, extra) => finishAdd(I, a, dir, files, after, sectionNear(dir, files, after, a.opt.section), null, anId, item, src, said.concat(extra || []));
  if (key === undefined) return own(a.opt.after === undefined ? files.length - 1 : String(a.opt.after) === '0' ? -1 : findSlide(dir, files, a.opt.after));
  /* into an existing slide: the spot that holds what it moves */
  const at = findSlide(dir, files, key), f = files[at], p = path.join(dir, 'slides', f);
  const tree = parse(fs.readFileSync(p, 'utf8'));
  const spots = [];
  walk(tree, (n, parent) => { const s = attr(n, 'data-spot'); if (s) { spots.push({ s, n, parent }); return false; } });
  const holds = (x, kind) => kind === 'figure' ? /^figure/.test(x.s) || /^HC-/.test(attr(x.n, 'data-item') || '') : kind === 'table' ? /^table/.test(x.s) || /^TB-/.test(attr(x.n, 'data-item') || '') : /^chart/.test(x.s);
  const kinds = (item.attaches || '').split(/,\s*/).map(k => (k === 'blocks' || k === 'steps' ? 'chart' : k)).concat(['chart', 'table', 'figure']);
  let hit = a.opt.spot ? spots.find(x => x.s === a.opt.spot) : null;
  for (const k of kinds) { if (hit) break; hit = spots.find(x => holds(x, k)); }
  if (!hit) {   // nowhere to put it: a slide of its own right after, and say so
    return own(at, [`MANUAL: slides/${f} has no ${a.opt.spot ? `spot "${a.opt.spot}"` : 'chart, table or figure spot'} for ${anId} (its spots: ${spots.map(x => x.s).join(', ')}), so it went on a slide of its own right after it. Keep both, or move it by hand.`]);
  }
  const ind = '      ';
  const wrap = elements(parse(item.html.replace(/<p class="basis">[\s\S]*?<\/p>\s*/, '').split('\n').map((l, i) => (i ? ind + '  ' : '') + l).join('\n')))[0];
  setAttr(wrap, 'data-spot', hit.s);
  hit.parent.children[hit.parent.children.indexOf(hit.n)] = wrap;
  let text = serialize(tree).replace(/\n*$/, '\n');
  if (item.css && !text.includes(item.css)) text += `<style>\n${item.css}\n</style>\n`;
  if (item.js && !text.includes(item.js)) text += `<script>\n${item.js}\n</script>\n`;
  fs.writeFileSync(p, prettyScripts(text));
  const built = rebuild(a, dir);
  const r = reportLines(dir, f);
  console.log(`slides/${f}: ${anId} is in its ${hit.s} spot (it replaced ${attr(hit.n, 'data-item') || hit.n.tag}). ${built}`);
  const sid = readSlide(dir, f).id;
  said.filter(s => !/^MANUAL:/.test(s)).forEach(s => console.log(fillTokens(s, dir, f, sid)));
  const manual = said.filter(s => /^MANUAL:/.test(s));
  if (manual.length) console.log(`\n${manual.map(s => fillTokens(s, dir, f, sid)).join('\n')}`);
  console.log(`\nWords to write: edit only these ${r.count} line${r.count === 1 ? '' : 's'} of slides/${f}:\n${r.hits.join('\n') || '  (none)'}`);
  console.log(`\nThen: ${ME} build "${dir}"`);
}

/* ---------------------------------------------------------------- refill */
function elementEnd(text, start) {   // the index after the </div> closing the <div> that opens at start
  const re = /<(\/?)div\b[^>]*>/g; re.lastIndex = start; let depth = 0, m;
  while ((m = re.exec(text))) { depth += m[1] ? -1 : 1; if (!depth) return re.lastIndex; }
  return -1;
}
function cmdRefill(a) {
  const dir = deckOf(a.pos[0]);
  const files = slideFiles(dir);
  const one = a.pos[1] !== undefined;
  if (a.opt.by && !one) stop('--by changes one slide: refill <deck> <slide> --by <column>');
  if (a.opt.data && a.opt.from) stop('give --data or --from, not both');
  /* a new source: --data replaces every file source (a report source with --from), or every source of the one slide named */
  let newSrc = null;
  if (a.opt.data) { const f = path.resolve(a.opt.data); if (!fs.existsSync(f)) stop(`${f} not found`); newSrc = { report: false, record: rel(dir, f) }; }
  if (a.opt.from) {
    const [typed, an, tb] = a.opt.from.split('::').map(s => s.trim());
    if (!an) stop('--from "<report folder>::<section>[::<table>]"');
    newSrc = { report: true, record: `${rel(dir, reportFolder(typed, dir))}::${an}${tb ? '::' + tb : ''}` };
  }
  const which = one ? [files[findSlide(dir, files, a.pos[1])]] : files;
  const cache = {}, stale = [], moved = [];
  let n = 0, filled = 0;
  which.forEach(f => {
    const p = path.join(dir, 'slides', f);
    let text = fs.readFileSync(p, 'utf8');
    const before = text;
    const re = /<div\b[^>]*\bdata-source="([^"]+)"[^>]*>/g;
    let m, changed = false;
    const edits = [];
    while ((m = re.exec(text))) {
      let open = m[0];
      const start = m.index, end = elementEnd(text, start);
      if (end === -1) { console.log(`slides/${f}: the element with data-source has no closing </div>; skipped`); continue; }
      let srcText = unesc(m[1]);
      if (newSrc && (one || newSrc.report === srcText.includes('::'))) srcText = newSrc.record;
      const src = cache[srcText] || (cache[srcText] = loadSource(srcText, dir));
      let sh = parseShape(unesc((open.match(/data-shape="([^"]*)"/) || [])[1] || ''));
      const fmt = unesc((open.match(/data-format="([^"]*)"/) || [])[1] || 'none');
      const itemId = (open.match(/data-item="([^"]*)"/) || [])[1] || (/\bdata-words\b/.test(open) ? 'data for the words' : 'chart');
      let inner = text.slice(start + open.length, end - 6);
      if (a.opt.by) {   // re-point: one series per group of a column of the raw rows
        const j = inner.match(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/);
        if (!j) stop(`--by works on charts; slides/${f} holds ${itemId}`);
        const o = JSON.parse(j[1]);
        const cat = [].concat(o.xAxis || [], o.yAxis || []).find(x => x && x.type === 'category' && typeof x.col === 'string');
        const val = (sh && sh.value) || ([].concat(o.series || []).find(s => s && typeof s.col === 'string' && !s.col.includes(',') && typeof s.figure !== 'string') || {}).col;
        if (!cat || !val) stop(`slides/${f}: the chart has no category axis and value series marked "col" to split`);
        const raw = src.rows;
        if (raw.length && !(a.opt.by in raw[0])) stop(`${srcText} has no column "${a.opt.by}" (columns: ${Object.keys(raw[0]).join(', ')}). --by needs the raw rows: add --data <raw file>`);
        if (raw.length && !(val in raw[0])) stop(`${srcText} has no column "${val}" to sum; columns: ${Object.keys(raw[0]).join(', ')}`);
        const days = raw.every(r => typeof r[cat.col] === 'string' && ISO_DAY.test(r[cat.col]));
        const periods = days || raw.slice(0, 50).every(r => PERIOD.test(String(r[cat.col])));
        sh = { agg: (sh && sh.agg) || 'sum', by: cat.col, month: (sh && sh.month) || (days && new Set(raw.map(r => r[cat.col])).size > 24), split: a.opt.by, value: val, order: periods ? 'label' : undefined, top: sh && sh.top };
        const parts = applyShape(raw.map(r => Object.assign({}, r)), sh).parts;
        splitSeries(o, parts, val);
        inner = inner.replace(j[0], () => j[0].replace(j[1], JSON.stringify(o)));
      }
      let rows = applyShape(src.rows.map(r => Object.assign({}, r)), sh);
      reapplyCalc(rows, unesc((open.match(/data-calc="([^"]*)"/) || [])[1] || ''));   // slots worked out from others
      const still = [...new Set([...(open + inner).matchAll(/MANUAL ([a-z][a-z0-9-]*)/g)].map(m => m[1]))];
      if (still.length) placeholders(rows, still.map(n => ({ name: n, kind: rows.some(r => typeof r[n] === 'string') ? 'text' : 'number' })), {});   // slots not yet given a column keep their placeholder
      const colsAttr = (open.match(/data-cols="([^"]*)"/) || [])[1];
      const map = colsAttr ? parseCols(unesc(colsAttr)) : {};
      const typed = map.typed || new Set();
      const numCols = colsAttr ? [...new Set(Object.values(map).flat())].filter(c => rows.length && rows.some(r => typeof r[c] === 'number')) : [];
      let missing = [];
      const jsonCols = [];
      inner = inner.replace(/(<script type="application\/json"[^>]*>)([\s\S]*?)(<\/script>)/g, (all, x, j, y) => {
        let o; try { o = JSON.parse(j); } catch (e) { stop(`slides/${f}: chart JSON is not valid (${e.message}); fix it, then refill`); }
        const cs = colsOfChart(o); if (!cs.length) return all;
        jsonCols.push(...cs);
        const numsHere = [...new Set(cs)].filter(c => rows.some(r => typeof r[c] === 'number'));
        const exact = wordsTidy(rows.map(r => Object.assign({}, r)), numsHere, fmt);   // the data's own values, for the words
        rows = (/\bdata-words\b/.test(open) ? wordsTidy : tidy)(rows, numsHere, fmt);   // the words' data keeps its decimals
        missing.push(...refillChart(o, rows, fmt));
        addExact(o, exact);
        if (!/\bdata-words\b/.test(open)) monthAxis(o);   // months on a chart's axis in words; the words' own data keeps its codes
        return x + JSON.stringify(o) + y;
      });
      if (colsAttr && /application\/draw\+json/.test(inner)) {   // a freeform item: its data, keyed by slot name
        const I = lib(dir, a.opt.library);
        const cols = Object.keys(rows[0] || {});
        Object.values(map).flat().forEach(c => { if (!cols.includes(c) && !typed.has(c) && c !== 'count') missing.push(c); });
        if (!missing.length && I.fillDraw) inner = fillDrawing(I, inner, tidy(rows, numCols, fmt), map);
      }
      if (colsAttr && /data-rows|data-slot/.test(inner)) {
        const I = lib(dir, a.opt.library);
        const cols = Object.keys(rows[0] || {});
        Object.values(map).flat().forEach(c => { if (!cols.includes(c) && !typed.has(c) && c !== 'count') missing.push(c); });
        if (!missing.length) inner = refillHtmlItem(I, inner, tidy(rows, numCols, fmt), map, fmt);
      }
      if (missing.length) { console.log(`slides/${f}: ${itemId} not refilled: ${srcText} has no column ${[...new Set(missing)].join(', ')} (columns: ${Object.keys(rows[0] || {}).join(', ')})`); continue; }
      if (rows.parts) { const shown = new Set(jsonCols); const extra = rows.parts.filter(p => !shown.has(p)); if (extra.length) console.log(`slides/${f}: new groups not on the chart: ${extra.join(', ')} (copy a series line, set its "name" and "col", refill again)`); }
      open = open.replace(/data-source="[^"]*"/, `data-source="${escA(srcText)}"`);
      const manualNow = ((open.match(/data-manual="([^"]*)"/) || [])[1] || '').split(/\s+/).filter(Boolean);
      if (manualNow.length) {   // a slot counts as filled once its placeholder is gone and this refill filled it from the data
        const left = manualNow.filter(s => (open + inner).includes(`MANUAL ${s}`));
        manualNow.filter(s => !left.includes(s)).forEach(s => console.log(`slides/${f}: ${s} is now filled from ${srcText}.`));
        open = left.length ? open.replace(/data-manual="[^"]*"/, `data-manual="${left.join(' ')}"`) : open.replace(/\s*data-manual="[^"]*"/, '');
      }
      if (sh) open = /data-shape="/.test(open) ? open.replace(/data-shape="[^"]*"/, `data-shape="${escA(shapeText(sh))}"`) : open.replace(/>$/, ` data-shape="${escA(shapeText(sh))}">`);
      edits.push({ start, end: end - 6, inner: open + inner });
      const allCols = [...new Set([...jsonCols, ...Object.values(map).flat()])].filter(c => !typed.has(c));
      const label = allCols.find(c => rows.some(r => typeof r[c] === 'string'));
      const values = allCols.filter(c => rows.length && rows.every(r => typeof r[c] === 'number'));
      console.log(`slides/${f}: ${itemId} refilled from ${srcText} (${rows.length} rows).`);
      factsAll(rows, label, values, fmt).forEach(x => console.log(`  ${x}`));
      changed = true; n++;
    }
    if (changed) {
      edits.reverse().forEach(e => { text = text.slice(0, e.start) + e.inner + text.slice(e.end); });
      text = prettyScripts(text);
      fs.writeFileSync(p, text);
      staleFigures(before, text).forEach(s => stale.push(`slides/${f} ${s}`));
    }
    const was = fillText(before).figs, now = fillText(text).figs;   // the figures the placeholders fill, before and after
    filled += now.length;
    now.forEach((g, i) => { const o = was[i]; if (o && o.ph === g.ph && o.value !== g.value) moved.push(`slides/${f}:${g.line} ${g.spot} ${g.ph}: ${o.value} -> ${g.value}`); });
  });
  if (!n) { console.log('Nothing to refill: no item with data-source in ' + (one ? 'that slide' : 'the deck') + '.'); return; }
  const built = rebuild(a, dir);
  console.log(`\nCharts and tables hold the new figures; names, styles and axis settings are as you left them. ${built}`);
  if (stale.length) { console.log(`\nFigures in the words that matched the old data and no longer do (reword them from the facts above):\n${stale.map(s => '  ' + s).join('\n')}`); process.exitCode = 1; }
  else console.log('No typed figure that matched the old data is out of date; figures worked out by hand (ratios, differences) are not checked.');
  if (moved.length) console.log(`\nFigures filled from the data that changed (they follow the data; the sentences around them may need a look):\n${moved.map(s => '  ' + s).join('\n')}`);
  else if (filled) console.log(`\nFigures filled from the data: ${filled}, none changed.`);
}

/* ---------------------------------------------------------------- dev mode */
/* A slide's label: its place in the deck and its id ("S3 · paid-by-month"). The number moves with the slide; the name does not. */
const slideLabel = (i, id, file) => `S${i + 1} \u00b7 ${id || file.replace(/^\d+[a-z]?-/, '').replace(/\.html$/, '')}`;
const TEXT_SPOT = /^(headline|title|kicker|text(-\d+)?|bullets(-\d+)?)$/;
const READONLY = 'contains markup the editor cannot keep: ask for the change by label';
/* every data-spot element of a slide file, in order, with where its inner text starts and ends (scripts skipped) */
function closeOf(text, tag, from) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi'); re.lastIndex = from;
  let depth = 1, m;
  while ((m = re.exec(text))) { if (m[1]) { if (!--depth) return { end: m.index, after: re.lastIndex }; } else if (!/\/\s*>$/.test(m[0])) depth++; }
  return null;
}
function listItems(text, a, b) {   // the <li>s inside text[a,b]; null when anything but whitespace sits between them
  const out = []; let pos = a;
  const re = /<li\b[^>]*>/gi;
  for (;;) {
    re.lastIndex = pos; const m = re.exec(text);
    if (!m || m.index >= b) break;
    if (text.slice(pos, m.index).trim()) return null;
    const c = closeOf(text, 'li', re.lastIndex);
    if (!c || c.after > b) return null;
    out.push({ start: m.index, innerStart: re.lastIndex, innerEnd: c.end, end: c.after, open: m[0] });
    pos = c.after;
  }
  return text.slice(pos, b).trim() || !out.length ? null : out;
}
const keepable = inner => !/[<]/.test(inner.replace(/<\/?strong>/g, '')) && (inner.match(/<strong>/g) || []).length === (inner.match(/<\/strong>/g) || []).length;
function spotsOf(text) {
  // skipped as the page never shows them: scripts, comments, anything outside the <section> (the build keeps only that)
  const skip = [...text.matchAll(/<script\b[\s\S]*?<\/script>|<!--[\s\S]*?(-->|$)/gi)].map(m => [m.index, m.index + m[0].length]);
  const a = text.indexOf('<section'), b = text.lastIndexOf('</section>');
  const section = (text.match(/data-section="([^"]*)"/) || [])[1];
  const seen = {}, out = [];
  for (const m of text.matchAll(/<([a-zA-Z][\w-]*)\b[^>]*?\bdata-spot="([^"]+)"[^>]*>/g)) {
    if (m.index < a || m.index > b || skip.some(([x, y]) => m.index >= x && m.index < y)) continue;
    const name = m[2], tag = m[1].toLowerCase(), nth = seen[name] = (seen[name] === undefined ? 0 : seen[name] + 1);
    const s = { name, nth, tag, kind: 'other', editable: false, reason: '' };
    const c = /^(br|img|input|hr)$/.test(tag) ? null : closeOf(text, tag, m.index + m[0].length);
    if (c) {
      s.innerStart = m.index + m[0].length; s.innerEnd = c.end;
      const inner = text.slice(s.innerStart, s.innerEnd);
      if (TEXT_SPOT.test(name) && !(name === 'kicker' && section !== undefined && inner.trim() === section)) {
        if (/^(ul|ol)$/.test(tag)) {
          s.kind = 'list'; s.items = listItems(text, s.innerStart, s.innerEnd);
          s.editable = !!s.items && s.items.every(i => keepable(text.slice(i.innerStart, i.innerEnd)));
        } else { s.kind = 'text'; s.editable = keepable(inner); }
        if (!s.editable) s.reason = READONLY;
      } else if (name === 'kicker') s.reason = 'the section name: it comes from data-section; ask for the change by label';
    }
    out.push(s);
  }
  return out;
}
const okInner = h => typeof h === 'string' && h.length < 5000 && !/[\r\n]/.test(h) && !/[<>]/.test(h.replace(/<\/?strong>/g, '')) && !/&(?!(amp|lt|gt);)/.test(h.replace(/<\/?strong>/g, ''))
  && (() => { let d = 0; for (const m of h.matchAll(/<(\/?)strong>/g)) { d += m[1] ? -1 : 1; if (d < 0 || d > 1) return false; } return d === 0; })();
/* Put new text into one spot; every other byte of the file is kept. Returns the new file text, or { error }. */
/* A save may hold only the placeholders the spot held (a chip deleted, or moved inside the same text): never a new one. */
function figuresHeld(orig, saved) {
  const have = {};
  (orig.match(new RegExp(PH_SRC, 'g')) || []).forEach(t => { have[t] = (have[t] || 0) + 1; });
  return (saved.match(new RegExp(PH_SRC, 'g')) || []).every(t => have[t]-- > 0);
}
function applyEdit(text, body) {
  const spot = spotsOf(text).find(s => s.name === body.name && s.nth === body.nth);
  if (!spot || !spot.editable) return { error: spot && spot.reason ? `${body.name} ${spot.reason}` : 'that spot cannot be edited' };
  const held = text.slice(spot.innerStart, spot.innerEnd), said = spot.kind === 'text' ? String(body.html) : (Array.isArray(body.items) ? body.items.map(x => String(x && x.html)).join(' ') : '');
  if (!figuresHeld(held, said)) return { error: 'a figure in the text is not one the text held: only the figures already there can stay, move or go; type the placeholder into the slide file, or ask for it by label' };
  const wrap = (orig, h) => `${(orig.match(/^\s*/) || [''])[0]}${h}${orig.trim() ? (orig.match(/\s*$/) || [''])[0] : ''}`;
  if (spot.kind === 'text') {
    if (!okInner(body.html)) return { error: 'the text holds something the editor cannot keep' };
    return { text: text.slice(0, spot.innerStart) + wrap(text.slice(spot.innerStart, spot.innerEnd), body.html) + text.slice(spot.innerEnd) };
  }
  const items = body.items, lis = spot.items;
  if (!Array.isArray(items) || !items.length || items.length > 50) return { error: 'a bullet list needs at least one bullet' };
  if (!items.every(x => okInner(x.html) && x.html.trim() && (x.i === null || (Number.isInteger(x.i) && x.i >= 0 && x.i < lis.length)))) return { error: 'a bullet holds something the editor cannot keep' };
  if (new Set(items.filter(x => x.i !== null).map(x => x.i)).size !== items.filter(x => x.i !== null).length) return { error: 'bullets repeat' };
  const inPlace = items.length === lis.length && items.every((x, k) => x.i === k);
  const li = (l, h) => `${l.open}${wrap(text.slice(l.innerStart, l.innerEnd), h)}</li>`;
  if (inPlace) {
    let out = text;
    for (let k = lis.length - 1; k >= 0; k--) if (items[k].changed) out = out.slice(0, lis[k].start) + li(lis[k], items[k].html) + out.slice(lis[k].end);
    return { text: out };
  }
  const first = lis[0], pre = text.slice(spot.innerStart, first.start), post = text.slice(lis[lis.length - 1].end, spot.innerEnd);
  const sep = lis.length > 1 ? text.slice(first.end, lis[1].start) : pre;
  const pieces = items.map(x => (x.i === null ? `<li>${x.html}</li>` : x.changed ? li(lis[x.i], x.html) : text.slice(lis[x.i].start, lis[x.i].end)));
  return { text: text.slice(0, spot.innerStart) + pre + pieces.join(sep) + post + text.slice(spot.innerEnd) };
}
/* The project's results log rows tied to a slide: the row's Source cell names the slide's data-source file (or the report and
   section it was filled from). Read at dev-build time; nothing else is matched (never wording). */
function resultsRows(dir) {
  let proj = null;
  for (let d = path.resolve(dir), i = 0; i < 10; i++, d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'CLAUDE.md'))) { proj = d; break; } if (d === path.dirname(d)) break; }
  if (!proj) return { proj, rows: [], period: '' };
  const vdir = path.join(proj, 'versions');
  const latest = fs.existsSync(vdir) ? fs.readdirSync(vdir).filter(x => fs.existsSync(path.join(vdir, x, 'results.md'))).sort().pop() : null;
  const file = latest ? path.join(vdir, latest, 'results.md') : path.join(proj, 'results.md');
  if (!fs.existsSync(file)) return { proj, rows: [], period: '' };
  const cells = l => l.replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));   // "\|" is a pipe inside a cell
  const rows = fs.readFileSync(file, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l.startsWith('|')).map(cells)
    .filter(c => /^\d+$/.test(c[0]) && c.length >= 4).map(c => ({ n: c[0], finding: c[1], source: c[3] }));
  return { proj, rows, period: latest || '' };   // period: the versions/<period> folder name, '' for a log beside the plan
}
const hasWord = (cell, w) => new RegExp(`(^|[^\\w/.-])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(cell);
const sourcesOf = text => [...new Set([...text.matchAll(/data-source="([^"]+)"/g)].map(m => unesc(m[1])))];
/* The results rows tied to each slide, and each slide's findings stamp. A row is tied to a slide when its Source cell names the
   slide's data-source file (or the report and section it was filled from), or names the deck's folder (decks/<name>) and the slide's
   id. A row naming the deck's folder and no slide id is the whole deck's. A row whose Finding begins "Checks finding N" is also tied
   to everything row N is. The stamp: a short hash over the log's period and, in row order, the number and Finding words of each row
   tied to the slide (a slide with no data-source also takes the whole deck's rows); '' when no row is. Never matched on wording. */
function slideTies(dir, proj, rows, period, files) {
  const deck = path.relative(proj || dir, dir).split(path.sep).join('/'), rel2 = p => path.relative(proj || dir, p).split(path.sep).join('/');
  const info = files.map(f => ({ f, id: readSlide(dir, f).id, srcs: sourcesOf(fs.readFileSync(path.join(dir, 'slides', f), 'utf8')) }));
  const named = r => !!deck && hasWord(r.source, deck);
  const hits = (r, s) => s.srcs.some(src => { const parts = src.split('::'), file = rel2(path.resolve(dir, parts[0])); return parts.length > 1 ? hasWord(r.source, file.replace(/\/$/, '')) && parts.slice(1).some(x => x && hasWord(r.source, x)) : hasWord(r.source, file) || hasWord(r.source, path.basename(file)); })
    || (named(r) && !!s.id && hasWord(r.source, s.id));
  const tie = {};
  rows.forEach(r => {
    const t = { files: new Set(info.filter(s => hits(r, s)).map(s => s.f)), wide: named(r) && !info.some(s => s.id && hasWord(r.source, s.id)) };
    const m = r.finding.match(/^\W*Checks finding (\d+)\b/i), of = m && tie[m[1]];
    if (of) { of.files.forEach(f => t.files.add(f)); if (of.wide) t.wide = true; }
    tie[r.n] = t;
  });
  const out = {};
  info.forEach(s => {
    const mine = rows.filter(r => tie[r.n].files.has(s.f) || (tie[r.n].wide && !s.srcs.length));
    out[s.f] = { tied: rows.filter(r => tie[r.n].files.has(s.f)), wide: rows.filter(r => tie[r.n].wide && !tie[r.n].files.has(s.f)),
      stamp: mine.length ? require('crypto').createHash('sha1').update([period, ...mine.map(r => `${r.n}\t${r.finding}`)].join('\n')).digest('hex').slice(0, 12) : '' };
  });
  return out;
}
/* A date and time in this machine's local time: YYYY-MM-DD HH:MM. */
const localStamp = d => { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
/* The source card: the hover lines (Data, Findings) and the Details a pinned card opens to. */
function slideCard(dir, proj, f, text, built, tie) {
  const details = [];
  details.push(['File', `slides/${f}`]);
  const from = (text.match(/data-from="([^"]*)"/) || [])[1];
  if (from) details.push(['Library item', from]);
  const srcs = sourcesOf(text);
  const data = !srcs.length ? 'no data' : srcs.map(s => {   // a file: its name and local last-changed date; a report section: the report, section and table (no date: the tool has no real one for it)
    const parts = s.split('::').map(x => x.trim()), p = path.resolve(dir, parts[0]), name = path.basename(parts[0].replace(/[\\/]+$/, ''));
    if (parts.length > 1) return `report ${name}${parts[1] ? `, section ${parts[1].replace(/^s\d+_/, '')}` : ''}${parts[2] ? `, table ${parts[2]}` : ''}${fs.existsSync(p) ? '' : ' (not found)'}`;
    return `${name} (${fs.existsSync(p) ? localStamp(fs.statSync(p).mtime).slice(0, 10) : 'not found'})`;
  }).join('; ');
  const filled = /\{/.test(text) ? fillText(text).text : text;   // a footnote's placeholders as the slide shows them
  const fs1 = spotsOf(filled).find(s => s.name === 'footnote' && s.innerStart !== undefined), foot = fs1 && filled.slice(fs1.innerStart, fs1.innerEnd);
  if (foot && foot.replace(/<[^>]+>/g, '').trim()) details.push(['Source line', normText(foot.replace(/<[^>]+>/g, ' '))]);
  const figs = fillText(text).figs;   // calculated figures in the words, and the hero numbers the tool filled from data
  const hero = slideSeries(splitSlide(text, f).section).filter(x => /^HC-/.test(x.item) && x.shown);
  const shown = [...figs.map(g => `${g.spot} ${g.ph}: metric ${g.metric}, format ${g.fmt || 'none (text)'}, now ${g.value}`), ...hero.map(x => `hero ${x.key}: format ${x.fmt}, now ${x.shown.join(', ')}`)];
  if (shown.length) details.push(['Figures', shown.join('; ')]);
  details.push(['Built', built]);
  const findings = [...(tie ? tie.tied : []).map(r => ({ n: r.n, text: r.finding, wide: false })), ...(tie ? tie.wide : []).map(r => ({ n: r.n, text: r.finding, wide: true }))];
  return { data, findings, details };
}
const DEV_CLIENT = path.join(__dirname, 'dev-client.js');
/* dev-checked.json in the deck folder: per slide file, {"checked": [fingerprints of the sentences marked as checked], "findings": the
   slide's findings stamp when they were checked}. The earlier shape, a bare list, is read as "stamp unknown". Only dev mode reads
   and writes it; build never does. */
const CHECKED_FILE = dir => path.join(dir, 'dev-checked.json');
const FP_RE = /^[0-9a-f]{16}$/, STAMP_RE = /^([0-9a-f]{12})?$/;
function checkedEntry(v) {   // one slide's entry as { checked, findings } (findings null: the earlier shape); null when it is neither shape
  const fps = a => [...new Set(a.filter(x => typeof x === 'string' && FP_RE.test(x)))];
  if (Array.isArray(v)) return { checked: fps(v), findings: null };
  if (v && typeof v === 'object' && Array.isArray(v.checked)) return { checked: fps(v.checked), findings: typeof v.findings === 'string' && STAMP_RE.test(v.findings) ? v.findings : null };
  return null;
}
function readChecked(dir) {
  try {
    const j = JSON.parse(fs.readFileSync(CHECKED_FILE(dir), 'utf8')), out = {};
    if (!j || typeof j !== 'object' || Array.isArray(j)) return {};
    for (const f of Object.keys(j)) { const e = checkedEntry(j[f]); if (e) out[f] = e; }
    return out;
  } catch (e) { return {}; }
}
/* What shows as checked: a slide's checks hold while its stored stamp is unknown or equals the current one; otherwise none do. */
function shownChecked(entries, ties) {
  const out = {};
  Object.keys(entries).forEach(f => { const e = entries[f], cur = ties[f] ? ties[f].stamp : ''; if (e.findings === null || e.findings === cur) out[f] = e.checked; });
  return out;
}
const fileVersion = text => require('crypto').createHash('sha1').update(text).digest('hex').slice(0, 12);   // a save is refused when the file changed since the page loaded
/* The deck's page with dev labels, marks and click-to-edit added; held in memory or the temporary folder, never in the deck folder. */
function devPage(dir, opt) {
  opt = opt || {};
  refreshHost(dir);
  const { html, parts, files } = render(dir, { dev: true });
  const problems = checkStatic(dir, parts);
  const { proj, rows, period } = resultsRows(dir), built = localStamp(new Date());
  const ties = slideTies(dir, proj, rows, period, files);
  const slides = files.map((f, i) => {
    const text = fs.readFileSync(path.join(dir, 'slides', f), 'utf8'), id = readSlide(dir, f).id;
    return { id, file: f, version: fileVersion(text), label: slideLabel(i, id, f), deck: path.basename(dir), path: path.relative(proj || path.dirname(dir), path.join(dir, 'slides', f)).split(path.sep).join('/'), card: slideCard(dir, proj, f, text, built, ties[f]),
      spots: spotsOf(text).map(s => ({ name: s.name, nth: s.nth, kind: s.kind, editable: s.editable, reason: s.reason })),
      warnings: problems.filter(p => p.startsWith(`slides/${f}`)) };
  });
  const meta = JSON.stringify({ slides, server: !!opt.server, checked: shownChecked(readChecked(dir), ties) }).replace(/</g, '\\u003c');
  // each slide says which file it came from (ids can be missing or repeated)
  return html.replace(/<!-- slides\/(\S+?) -->\n<section\b/g, (m, f) => `${m} data-dev-file="${escA(f)}"`).replace('</body>', () => `  <script id="dev-meta" type="application/json">${meta}</script>\n  <script id="dev-script">\n${fs.readFileSync(DEV_CLIENT, 'utf8')}\n  </script>\n</body>`);
}
const MIME = { '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain' };
function cmdDev(a) {
  const dir = deckOf(a.pos[0]);
  slideFiles(dir);
  build(dir, true);   // the normal page stays current
  let port = 0;
  const send = (res, code, body, type) => { res.writeHead(code, { 'Content-Type': type || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(body); };
  const server = http.createServer((req, res) => {
    try {
      const host = req.headers.host;
      if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return send(res, 403, 'forbidden');
      const url = new URL(req.url, `http://127.0.0.1:${port}`);
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) return send(res, 200, devPage(dir, { server: true }), 'text/html; charset=utf-8');
      if (req.method === 'POST' && url.pathname === '/checked') {   // the checked marks: same protections as a save; writes only dev-checked.json
        if (req.headers['x-dev-mode'] !== '1' || (req.headers.origin && req.headers.origin !== `http://${host}`)) return send(res, 403, 'forbidden');
        let raw = '';
        req.on('data', c => { raw += c; if (raw.length > 200000) req.destroy(); });
        req.on('end', () => {
          try {
            // one tick: { file, version, fp, on, live }; after a save, { file, version, live, prune: true } only cuts that slide's
            // marks to its words. Merged into the file as it is now, so marks made in another tab are kept; the slide's marks are cut
            // to the words now on it only when the page shows the slide file as it is (version), so retyped old words stay unchecked.
            const body = JSON.parse(raw), files = slideFiles(dir), prune = !!(body && body.prune === true);
            if (!body || !files.includes(body.file) || (!prune && (typeof body.fp !== 'string' || !FP_RE.test(body.fp)))) return send(res, 400, JSON.stringify({ error: 'no such slide or mark' }), 'application/json');
            let have = {};
            if (fs.existsSync(CHECKED_FILE(dir))) {
              try { have = JSON.parse(fs.readFileSync(CHECKED_FILE(dir), 'utf8')); } catch (e) { have = null; }
              if (!have || typeof have !== 'object' || Array.isArray(have)) return send(res, 409, JSON.stringify({ error: 'dev-checked.json in the deck folder is not valid: fix it or delete it, then reload' }), 'application/json');
            }
            const { proj, rows, period } = resultsRows(dir), ties = slideTies(dir, proj, rows, period, files);   // the stamps as the results log is now
            const out = {}, entries = {};
            for (const f of files) {   // a slide that no longer exists is dropped
              const e = checkedEntry(have[f]);
              let u = new Set(e ? e.checked : []), stamp = e ? e.findings : null;
              if (f === body.file) {
                const cur = ties[f].stamp;
                if (!prune) {   // a tick: stale checks (stored stamp not the current one) go; the current stamp is stored with the new one
                  if (stamp !== null && stamp !== cur) u = new Set();
                  if (body.on) u.add(body.fp); else u.delete(body.fp);
                  stamp = cur;
                }
                if (body.version === fileVersion(fs.readFileSync(path.join(dir, 'slides', f), 'utf8')) && Array.isArray(body.live)) { const live = new Set(body.live); u = new Set([...u].filter(x => live.has(x))); }
              }
              if (!u.size) continue;
              const list = [...u].slice(0, 2000).sort();
              out[f] = stamp === null ? list : { checked: list, findings: stamp };   // an earlier-shape entry keeps its shape until its slide is ticked
              entries[f] = { checked: list, findings: stamp };
            }
            writeText(CHECKED_FILE(dir), JSON.stringify(out, null, 2) + '\n');
            send(res, 200, JSON.stringify({ ok: true, checked: shownChecked(entries, ties) }), 'application/json');
          } catch (e) { send(res, 400, JSON.stringify({ error: String(e.message || e) }), 'application/json'); }
        });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/save') {
        if (req.headers['x-dev-mode'] !== '1' || (req.headers.origin && req.headers.origin !== `http://${host}`)) return send(res, 403, 'forbidden');
        let raw = '';
        req.on('data', c => { raw += c; if (raw.length > 200000) req.destroy(); });
        req.on('end', () => {
          try {
            const body = JSON.parse(raw), f = slideFiles(dir).find(x => x === body.file);
            if (!f) return send(res, 400, JSON.stringify({ error: 'no such slide' }), 'application/json');
            const file = path.join(dir, 'slides', f), text = fs.readFileSync(file, 'utf8');
            if (body.version !== fileVersion(text)) return send(res, 409, JSON.stringify({ error: `slides/${f} changed since this page loaded: reload the page and make the change again` }), 'application/json');
            const r = applyEdit(text, body);
            if (r.error) return send(res, 400, JSON.stringify({ error: r.error }), 'application/json');
            fs.writeFileSync(file, r.text);
            const problems = build(dir, true);
            send(res, 200, JSON.stringify({ ok: true, warnings: problems.filter(p => p.startsWith(`slides/${f}`)) }), 'application/json');
          } catch (e) { send(res, 400, JSON.stringify({ error: String(e.message || e) }), 'application/json'); }
        });
        return;
      }
      if (req.method === 'GET') {   // the deck's own files (styles, fonts, maps): only inside the deck folder
        const p = path.resolve(dir, '.' + decodeURIComponent(url.pathname));
        if ((p === dir || p.startsWith(dir + path.sep)) && !/(^|[\\/])\./.test(path.relative(dir, p)) && fs.existsSync(p) && fs.statSync(p).isFile()) return send(res, 200, fs.readFileSync(p), MIME[path.extname(p).toLowerCase()] || 'application/octet-stream');
      }
      send(res, 404, 'not found');
    } catch (e) { send(res, 500, String(e.message || e)); }
  });
  server.on('error', e => stop(e.code === 'EADDRINUSE' ? `port ${a.opt.port} is in use: give another with --port, or leave it out for a free one` : String(e.message || e)));
  server.listen(Number(a.opt.port) || 0, '127.0.0.1', () => {
    port = server.address().port;
    const done = () => { if (server.closeAllConnections) server.closeAllConnections(); server.close(() => { console.log('dev mode stopped'); process.exit(0); }); setTimeout(() => { console.log('dev mode stopped'); process.exit(0); }, 1500).unref(); };
    process.once('SIGINT', done); process.once('SIGTERM', done);
    console.log(`Dev mode for ${titleOf(dir)}: http://127.0.0.1:${port}/  (Ctrl+C stops it; presentation.html stays the normal build)`);
    console.log('Edits save into slides/ only, checked marks into dev-checked.json; the page is rebuilt on every load.');
  });
}

/* ---------------------------------------------------------------- list, theme, place */
/* Where a slide's chart (or table) sits: left, right, full, above or below its text; '' when it has none. */
function chartPlace(text) {
  let spot = null, grid = null;
  walk(parse(text), (n, parent) => { if (spot) return false; const s = attr(n, 'data-spot'); if (s && /^(chart|table)/.test(s)) { spot = n; grid = parent; return false; } });
  if (!spot) return '';
  const st = styleMap(grid && attr(grid, 'style')), kids = grid ? elements(grid) : [];
  if (!grid || !/grid/.test(st.get('display') || '') || kids.length < 2) return 'full';
  const cols = (st.get('grid-template-columns') || '').split(/\s+/).filter(Boolean);
  const first = kids.indexOf(spot) === 0;
  if (cols.length >= 2) return first ? 'left' : 'right';
  return attr(grid, 'data-place') === 'full' ? 'full' : first ? 'above the text' : 'below the text';
}
function cmdList(a) {
  const dir = deckOf(a.pos[0]);
  const files = slideFiles(dir);
  console.log(`${titleOf(dir)}: ${files.length} slides in ${path.join(dir, 'slides')}`);
  files.forEach((f, i) => {
    const t = fs.readFileSync(path.join(dir, 'slides', f), 'utf8');
    const h = (t.match(/data-spot="headline"[^>]*>([\s\S]*?)<\/(h[12]|blockquote|p)>/) || t.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/) || [])[1] || '(no headline)';
    const from = (t.match(/data-from="([^"]*)"/) || [])[1];
    const where = chartPlace(t);
    const flags = [/WORD/.test(t) ? 'to word' : '', /data-sample/.test(t) ? 'sample values' : '', /data-source=/.test(t) ? 'has data' : '', /data-manual=/.test(t) ? 'MANUAL slot' : '', hasFigures(t) ? 'figures from data' : '', where ? `chart ${where}` : ''].filter(Boolean);
    console.log(`${String(i + 1).padStart(2)}  slides/${f}  ${slideLabel(i, readSlide(dir, f).id, f)}${from ? `  [${from}]` : ''}${flags.length ? `  (${flags.join(', ')})` : ''}\n    ${h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)}`);
  });
}
function cmdTheme(a) {
  const dir = deckOf(a.pos[0]);
  const id = a.pos[1];
  const I = lib(dir, a.opt.library);
  const t = applyTheme(dir, I.folder, id);
  console.log(`Theme ${t.id} (${t.name}) is in ${path.join(dir, 'styles.css')}.${t.licence ? ` Its embedded font's licence is beside it (${path.basename(t.licence)}); send it with the deck.` : ''}${t.removed ? ` Removed ${t.removed.join(', ')} (the previous theme's font licence).` : ''} Open presentation.html again; no build needed.`);
}
function styleMap(s) { const m = new Map(); (s || '').split(';').map(x => x.trim()).filter(Boolean).forEach(x => { const i = x.indexOf(':'); m.set(x.slice(0, i).trim(), x.slice(i + 1).trim()); }); return m; }
const styleText = m => [...m].map(([k, v]) => `${k}: ${v};`).join(' ');
function cmdPlace(a) {
  const dir = deckOf(a.pos[0]);
  const files = slideFiles(dir);
  const f = files[findSlide(dir, files, a.pos[1])];
  const where = a.pos[2];
  if (!/^(left|right|full)$/.test(where || '')) stop('where the chart sits: left, right or full');
  const p = path.join(dir, 'slides', f);
  const tree = parse(fs.readFileSync(p, 'utf8'));
  let spot = null, grid = null;
  walk(tree, (n, parent) => {
    if (spot) return false;
    const s = attr(n, 'data-spot');
    if (s && (a.opt.spot ? s === a.opt.spot : /^(chart|table)/.test(s))) { spot = n; grid = parent; return false; }
  });
  if (!spot) stop(`slides/${f} has no chart or table spot`);
  const kids = grid ? elements(grid) : [];
  const st = styleMap(grid && attr(grid, 'style'));
  if (!grid || !/grid/.test(st.get('display') || '') || kids.length !== 2) stop(`in slides/${f} the chart is not one of two blocks side by side in a grid; move it by hand (its grid line: grid-template-columns)`);
  const other = kids.find(k => k !== spot);
  const cols = (st.get('grid-template-columns') || '').split(/\s+/).filter(Boolean);
  let chartW, otherW;
  const saved = (attr(grid, 'data-widths') || '').split(/\s+/).filter(Boolean);
  if (cols.length === 2) { const ci = kids.indexOf(spot); chartW = cols[ci]; otherW = cols[1 - ci]; }
  else if (saved.length === 2) [chartW, otherW] = saved;
  else [chartW, otherW] = ['3fr', '2fr'];
  const between = grid.children.filter(c => typeof c === 'string');
  const ws = between[1] !== undefined ? between[1] : '\n';
  if (where === 'full') {
    st.set('grid-template-columns', '1fr'); st.set('grid-template-rows', '1fr auto');
    setAttr(grid, 'data-widths', `${chartW} ${otherW}`);
    grid.children = [between[0] || '\n', spot, ws, other, between[2] || '\n'];
  } else {
    st.delete('grid-template-rows');
    st.set('grid-template-columns', where === 'left' ? `${chartW} ${otherW}` : `${otherW} ${chartW}`);
    setAttr(grid, 'data-widths', null);
    grid.children = [between[0] || '\n', where === 'left' ? spot : other, ws, where === 'left' ? other : spot, between[2] || '\n'];
  }
  setAttr(grid, 'style', styleText(st)); setAttr(grid, 'data-place', where);
  fs.writeFileSync(p, serialize(tree));
  const built = rebuild(a, dir);
  console.log(`slides/${f}: chart ${where === 'full' ? 'full width, commentary under it' : `on the ${where}`}. ${built}`);
}

/* ---------------------------------------------------------------- new */
function cmdNew(a) {
  if (!a.pos[0]) stop(`${ME} new <name or folder> --title "Short deck title" [--theme TH-02]`);
  const home = decksHome(process.cwd());
  const dir = plainName(a.pos[0]) ? path.join(home.folder, a.pos[0]) : path.resolve(a.pos[0]);
  if (fs.existsSync(path.join(dir, 'presentation.html')) || fs.existsSync(path.join(dir, 'slides'))) stop(`${dir} already holds a deck`);
  if (!a.opt.title) a.opt.title = pretty(path.basename(dir).replace(/^\d{4}-\d{2}-/, '').replace(/-/g, ' '));
  const I = lib(dir, a.opt.library);
  let tid = a.opt.theme || 'TH-01';
  if (!/^TH-\d{2,}$/.test(tid)) { console.log(`Ignored --theme ${tid}: a theme is an id such as TH-02; using TH-01.`); tid = 'TH-01'; }
  const theme = themeFrom(I.folder, tid);
  fs.mkdirSync(path.join(dir, 'slides'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'styles.css'), stylesCss(theme, fs.readFileSync(inLib(I.folder, 'host.css'), 'utf8')));
  fs.copyFileSync(inLib(I.folder, 'host-runtime.js'), path.join(dir, 'host-runtime.js'));
  if (theme.licence && fs.existsSync(path.join(I.folder, theme.licence))) fs.copyFileSync(path.join(I.folder, theme.licence), path.join(dir, path.basename(theme.licence)));
  fs.writeFileSync(path.join(dir, 'presentation.html'), `<title>${esc(a.opt.title)}</title>`);
  build(dir, true);
  console.log(`Made ${dir}: presentation.html (built), styles.css (look and spacing, theme ${theme.id} ${theme.name}), slides/ (empty). Title: "${a.opt.title}".`);
  if (plainName(a.pos[0])) console.log(`Folder: ${home.why}.`);
  console.log(`Library: ${I.folder}\nNext: ${ME} add "${dir}" FR-01 --headline "The answer as a sentence"`);
}

/* ---------------------------------------------------------------- check in a browser */
const CHECKER = `<script id="deck-check-run">
(function () {
  var out = [];
  function nm(el) { var s = el.closest('[data-spot]'); var t = (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 50); return (s ? s.getAttribute('data-spot') : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '')) + (t ? ' "' + t + '"' : ''); }
  function measure(s) {
    var R = s.getBoundingClientRect(), k = R.width / 1280 || 1, seen = {};
    function rel(el) { var r = el.getBoundingClientRect(); return { l: (r.left - R.left) / k, t: (r.top - R.top) / k, r: (r.right - R.left) / k, b: (r.bottom - R.top) / k, w: r.width / k, h: r.height / k }; }
    function say(m) { if (!seen[m]) { seen[m] = 1; out.push({ slide: s.id, msg: m }); } }
    var foot = s.querySelector(':scope > .footnote'), limit = foot ? rel(foot).t - 2 : 650;
    if (foot && rel(foot).b > 690) say('footnote runs into the section bar (shorten it)');
    var content = s.querySelector(':scope > .content');
    if (content) {   /* any box, borders included, past the footnote's top or the right edge; the outermost one is named */
      var over = [];
      Array.prototype.forEach.call(content.querySelectorAll('*'), function (el) {
        if (el.closest('.chart') || el.closest('svg')) return;
        var r = rel(el); if (!r.w || !r.h) return;
        if (r.b > limit + 1 || r.r > 1280 - 20) over.push(el);
      });
      over.filter(function (el) { return over.indexOf(el.parentElement) === -1; }).slice(0, 3).forEach(function (el) {
        var r = rel(el); say((r.b > limit + 1 ? 'runs into the footnote or off the slide by ' + Math.round(r.b - limit) + 'px: ' : 'runs off the right edge: ') + nm(el));
      });
    }
    Array.prototype.forEach.call(s.querySelectorAll('[data-spot]'), function (el) {
      if (el.querySelector('.chart')) return;
      var cs = getComputedStyle(el);
      if ((el.scrollHeight > el.clientHeight + 3 && cs.overflowY !== 'visible') || el.scrollWidth > el.clientWidth + 3) say('text cut off: ' + nm(el));
    });
    var h = s.querySelector('[data-spot="headline"]');
    if (h) {
      var rg = document.createRange(); rg.selectNodeContents(h);
      var tops = Array.prototype.filter.call(rg.getClientRects(), function (r) { return r.width > 1; }).map(function (r) { return r.top / k; }).sort(function (a, b) { return a - b; });
      var lines = tops.length ? 1 : 0; for (var q = 1; q < tops.length; q++) if (tops[q] - tops[q - 1] > 12) lines++;
      if (lines > 2) say('headline over two lines');
    }
    Array.prototype.forEach.call(s.querySelectorAll('.chart[data-echart]'), function (box) {
      var b = rel(box), svg = box.querySelector('svg'), id = box.closest('[data-item]') ? box.closest('[data-item]').getAttribute('data-item') : 'chart';
      if (!svg && box.querySelector('canvas')) return;   /* drawn on a canvas (an old deck shown live): nothing to measure */
      if (!svg || svg.querySelectorAll('path,rect,text').length < 4) { say(id + ': chart not drawn' + (svg ? '' : ' (no drawing in its box: check its JSON and that its slide shows)')); return; }
      if (b.h < 150) say(id + ': chart squeezed to ' + Math.round(b.h) + 'px high');
      var texts = Array.prototype.filter.call(svg.querySelectorAll('text'), function (t) { return t.textContent.trim() && getComputedStyle(t).opacity !== '0'; }).map(function (t) { return { t: t.textContent.trim(), r: rel(t) }; });
      var cut = 0, over = 0;
      texts.forEach(function (x, i) {
        if (cut < 3 && (x.r.l < b.l - 3 || x.r.r > b.r + 3 || x.r.t < b.t - 3 || x.r.b > b.b + 3)) { cut++; say(id + ': chart text cut off at the edge: "' + x.t.slice(0, 40) + '"'); }
        if (/^-?\\d{5,}(\\.\\d+)?$/.test(x.t) || /\\d\\.\\d{3,}$/.test(x.t)) say(id + ': unformatted number on the chart: ' + x.t + ' (give a formatter)');
        for (var j = i + 1; j < texts.length && over < 3; j++) {
          var y = texts[j], w = Math.min(x.r.r, y.r.r) - Math.max(x.r.l, y.r.l), hh = Math.min(x.r.b, y.r.b) - Math.max(x.r.t, y.r.t);
          if (w > 2 && hh > 2 && w * hh > 0.3 * Math.min(x.r.w * x.r.h, y.r.w * y.r.h)) { over++; say(id + ': labels overlap: "' + x.t.slice(0, 30) + '" and "' + y.t.slice(0, 30) + '"'); }
        }
      });
    });
    try { space(s, rel, k, R); } catch (e) { /* the white space measure never stops the check */ }
  }
  /* White space: how much of the content area (the slide below its kicker and headline, above its footnote) its drawn boxes fill
     (text lines as drawn, charts, tables, pictures, boxes with a background or border), on a 10px grid; and how much of each card,
     each column of the main grid and the lower half. Title and section-divider slides are left out. Sent back as numbers. */
  function space(s, rel, k, R) {
    var from = ' ' + (s.getAttribute('data-from') || '') + ' ';
    if (from.indexOf(' FR-01 ') !== -1 || from.indexOf(' FR-02 ') !== -1 || s.classList.contains('section-divider')) return;
    var content = s.querySelector(':scope > .content'), foot = s.querySelector(':scope > .footnote'), cr = content ? rel(content) : null;
    var top = 0;
    ['kicker', 'headline'].forEach(function (n) { var e = s.querySelector('[data-spot="' + n + '"]'); if (e && !(content && content.contains(e))) { var r = rel(e); if (r.h) top = Math.max(top, r.b); } });
    if (!top) top = cr ? cr.t : 40;
    var area = { l: cr ? cr.l : 64, r: cr ? cr.r : 1216, t: top, b: foot ? rel(foot).t : 650 };
    if (area.r - area.l < 100 || area.b - area.t < 60) return;
    function relQ(q) { return { l: (q.left - R.left) / k, t: (q.top - R.top) / k, r: (q.right - R.left) / k, b: (q.bottom - R.top) / k }; }
    var marks = [], boxes = [];
    var tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT, null), node;
    while ((node = tw.nextNode())) {
      if (!node.nodeValue.trim()) continue;
      var p = node.parentElement;
      if (!p || p.closest('.chart, svg, script, style, .footnote, .dev-pill, [data-spot="kicker"]') || (p.closest('[data-spot="headline"]') && !(content && content.contains(p)))) continue;
      var rg = document.createRange(); rg.selectNodeContents(node);
      Array.prototype.forEach.call(rg.getClientRects(), function (q) { if (q.width > 1 && q.height > 1) marks.push(relQ(q)); });
    }
    Array.prototype.forEach.call(s.querySelectorAll('.chart, table, img, canvas, svg'), function (e) { if (!e.closest('.footnote')) { var r = rel(e); if (r.w > 1 && r.h > 1) marks.push(r); } });
    Array.prototype.forEach.call((content || s).querySelectorAll('*'), function (e) {   // drawn boxes: a background or a border of their own
      if (e.closest('.chart, svg, table')) return;
      var c = getComputedStyle(e), r = rel(e);
      if (r.w < 40 || r.h < 30) return;
      var bg = c.backgroundColor && c.backgroundColor !== 'transparent' && !/rgba\\([^)]*,\\s*0\\)$/.test(c.backgroundColor);
      var bd = ['Top', 'Right', 'Bottom', 'Left'].filter(function (x) { return parseFloat(c['border' + x + 'Width']) > 0 && c['border' + x + 'Style'] !== 'none'; }).length;
      if (bg || bd >= 3) boxes.push({ el: e, r: r });
    });
    var G = 10;
    function cover(list, box) {   // the share of box's cells (default: the whole area) whose centre a rect in list covers
      var b = box || area, n = 0, hit = 0;
      for (var y = area.t + G / 2; y < area.b; y += G) for (var x = area.l + G / 2; x < area.r; x += G) {
        if (x < b.l || x > b.r || y < b.t || y > b.b) continue; n++;
        for (var i = 0; i < list.length; i++) { var q = list[i]; if (x >= q.l && x <= q.r && y >= q.t && y <= q.b) { hit++; break; } }
      }
      return n ? hit / n : 1;
    }
    var all = marks.concat(boxes.map(function (x) { return x.r; }));
    var mid = (area.t + area.b) / 2;
    var where = function (r) { var cx = (r.l + r.r) / 2, w = area.r - area.l, h = cx < area.l + w / 3 ? 'left' : cx > area.r - w / 3 ? 'right' : 'middle'; return h; };
    var cards = boxes.filter(function (x) { return x.r.w >= 150 && x.r.h >= 80 && !boxes.some(function (o) { return o !== x && o.el.contains(x.el) && o.r.w >= 150 && o.r.h >= 80; }); })
      .map(function (x) { var inner = all.filter(function (q) { return q !== x.r && q.l >= x.r.l - 1 && q.r <= x.r.r + 1 && q.t >= x.r.t - 1 && q.b <= x.r.b + 1; }); return { pos: where(x.r), fill: Math.round(cover(inner, x.r) * 100), w: Math.round(x.r.w), h: Math.round(x.r.h) }; });
    /* the main grid: the first one with blocks side by side that is at least 60% as tall as the content area; each block a column */
    var sideKids = function (e) { var kids = Array.prototype.filter.call(e.children, function (c) { var r = rel(c); return r.w > 120 && r.h > 60; }); return kids.length >= 2 && kids.every(function (c, i) { return !i || rel(c).l >= rel(kids[i - 1]).r - 4; }) ? kids : null; };
    var grid = content ? Array.prototype.filter.call(content.querySelectorAll('*'), function (e) { return /grid|flex/.test(getComputedStyle(e).display) && rel(e).h >= 0.6 * (area.b - area.t) && sideKids(e); })[0] : null;
    var columns = [];
    if (grid) {
      var g = rel(grid);
      sideKids(grid).forEach(function (c) { var r = rel(c), inner = all.filter(function (q) { return q !== r && q.l >= r.l - 1 && q.r <= r.r + 1 && q.t >= g.t - 1 && q.b <= g.b + 1; }); columns.push({ pos: where(r), w: Math.round(r.w), fill: Math.round(cover(inner, { l: r.l, r: r.r, t: g.t, b: g.b }) * 100) }); });
    }
    out.push({ slide: s.id, space: { aw: Math.round(area.r - area.l), fill: Math.round(cover(all) * 100), upper: Math.round(cover(all, { l: area.l, r: area.r, t: area.t, b: mid }) * 100), lower: Math.round(cover(all, { l: area.l, r: area.r, t: mid, b: area.b }) * 100), cards: cards, columns: columns } });
  }
  function run() {
    var slides = Reveal.getSlides(), i = 0;
    try { if (slides.length > 1) Reveal.slide(slides.length - 1); } catch (e) { /* see below */ }
    (function step() {
      if (i >= slides.length) { var pre = document.createElement('pre'); pre.id = 'deck-check'; pre.textContent = JSON.stringify(out); document.body.appendChild(pre); return; }
      var s = slides[i++];
      try { Reveal.slide(i - 1); } catch (e) { /* moving only matters for decks that draw a chart when its slide shows */ }
      setTimeout(function () { try { measure(s); } catch (e) { out.push({ slide: s.id, msg: 'check failed: ' + e.message }); } step(); }, 350);
    })();
  }
  var t0 = Date.now(), wait = setInterval(function () {   /* decks from the old scripts draw a chart only when its slide shows */
    var drawn = document.querySelectorAll('.chart[data-echart] svg').length >= document.querySelectorAll('.chart[data-echart]').length;
    if (window.Reveal && Reveal.isReady && Reveal.isReady() && (drawn || Date.now() - t0 > 3000)) {
      clearInterval(wait);
      try { Reveal.configure({ hash: false, history: false }); } catch (e) { /* older reveal */ }
      setTimeout(run, 300);
    }
  }, 200);
})();
</script>`;
/* White space, from the numbers the checker measured: one line per slide that needs a look, naming the measure and the cure. Tuned
   on two test decks (a filled chart slide measures 58% to 83%; a one-sentence statement 11%; agenda rows 21% to 28%).
   fill: the least share of the content area its drawn boxes should fill. card: a card at least 150px tall filled below this is mostly
   empty. column: a column of the main grid (as wide as a quarter of the area or more) filled below this is mostly empty (commentary beside
   a chart measures 20% to 42%). lower: the lower half filled below this while the upper half holds more than upper is mostly empty. */
const SPACE = { fill: 40, card: 30, column: 15, lower: 12, upper: 30 };
const SPACE_CURE = 'pick a layout made for less content (fewer cards or columns, a smaller grid, a statement or figure slide), or give the slide more of what it shows (a chart, a table, another figure); never words added to fill';
function spaceWarnings(measured, fileOf) {
  const out = [];
  measured.forEach(x => {
    const s = x.space, said = [];
    if (s.fill < SPACE.fill) said.push(`content fills ${s.fill}% of the slide`);
    (s.cards || []).filter(c => c.h >= 150 && c.fill < SPACE.card).forEach(c => said.push(`the ${c.pos} card is mostly empty (${c.fill}% filled)`));
    (s.columns || []).filter(c => (!s.aw || c.w >= s.aw / 4) && c.fill < SPACE.column).forEach(c => said.push(`the ${c.pos} column is mostly empty (${c.fill}% filled)`));
    if (s.fill >= SPACE.fill && s.lower < SPACE.lower && s.upper > SPACE.upper) said.push(`the lower half is mostly empty (${s.lower}% filled)`);
    if (said.length) out.push(`${fileOf(x.slide)}: ${[...new Set(said)].join('; ')}: ${SPACE_CURE}`);
  });
  return out;
}
function findBrowser(given) {
  const b = [given, ...BROWSERS].filter(Boolean).find(p => fs.existsSync(p));
  if (!b) stop('no Edge or Chrome found. Add --browser <path to the browser>.');
  return b;
}
function cmdCheck(a) {
  const dir = deckOf(a.pos[0]);
  const deck = path.join(dir, 'presentation.html');
  let staticCount = 0;
  if (fs.existsSync(path.join(dir, 'slides'))) {
    const probs = build(dir, true).concat(commentaryProblems(dir, slideFiles(dir), findLibrary(dir, null, true)));
    staticCount = probs.length;
    if (probs.length) console.log(`Static checks (deck.js build): ${probs.length} to fix:\n${probs.map(p => '  ' + p).join('\n')}\n`);
    const typed = typedWarning(dir, slideFiles(dir));   // a warning: never counted, never an exit code
    if (typed) console.log(`${typed.replace(/^\n/, '')}\n`);
  } else if (!fs.existsSync(deck)) stop(`no presentation.html in ${dir}`);
  else {   // a deck from the old scripts: the same static checks, on the slides part of presentation.html
    const full = fs.readFileSync(deck, 'utf8'), end = full.indexOf('<!-- SLIDES:END -->'), probs = [];
    full.slice(0, end === -1 ? full.length : end).split('\n').forEach((l, i) => { if (/WORD/.test(l) && !/<!--/.test(l)) probs.push(`presentation.html:${i + 1} to reword: ${l.trim().slice(0, 100)}`); });
    for (const m of full.slice(0, end).matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
      try { checkChart(JSON.parse(m[1])).forEach(w => probs.push(`presentation.html:${lineAt(full, m.index)} ${w}`)); } catch (e) { probs.push(`presentation.html:${lineAt(full, m.index)} chart JSON is not valid: ${e.message}`); }
    }
    staticCount = probs.length;
    if (probs.length) console.log(`Static checks: ${probs.length} to fix:\n${probs.map(p => '  ' + p).join('\n')}\n`);
  }
  const html = fs.readFileSync(deck, 'utf8');
  if (!/<section\b/.test(html)) { console.log('No slides yet: add one, then check.'); return; }
  const base = pathToFileURL(dir + path.sep).href;
  const page = html.replace(/<head>/i, `<head>\n<base href="${base}">`).replace(/<\/body>/i, `${CHECKER}\n</body>`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-check-'));
  const file = path.join(tmp, 'check.html');
  fs.writeFileSync(file, page);
  const n = (html.match(/<section\b/g) || []).length;
  const r = spawnSync(findBrowser(a.opt.browser), [...SANDBOX, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${path.join(tmp, 'p')}`,
    '--window-size=1280,720', `--virtual-time-budget=${4000 + n * 600}`, '--dump-dom', pathToFileURL(file).href + '?export'], { encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* the profile may still be locked */ }
  const m = (r.stdout || '').match(/<pre id="deck-check">([\s\S]*?)<\/pre>/);
  if (!m) stop('the browser check did not finish (no network for reveal.js and ECharts, or the deck has a script error). Open presentation.html to see.');
  const all = JSON.parse(unesc(m[1])), found = all.filter(x => !x.space), measured = all.filter(x => x.space);
  const files = fs.existsSync(path.join(dir, 'slides')) ? slideFiles(dir) : [];
  const fileOf = id => { const f = files.find(x => readSlide(dir, x).id === id); return f ? `slides/${f}` : `slide ${id}`; };
  if (!found.length) console.log(`Drawn and measured ${n} slides: nothing overflows, every chart drew, no chart text cut off or overlapping.`);
  else console.log(`Drawn and measured ${n} slides; ${found.length} to fix:\n${found.map(x => `  ${fileOf(x.slide)}: ${x.msg}`).join('\n')}`);
  try {   // white space: a warning in its own list, never counted, never an exit code
    const ws = spaceWarnings(measured, fileOf);
    console.log(ws.length ? `\nWhite space (a warning, not counted above): ${ws.length} slide${ws.length === 1 ? '' : 's'} of ${measured.length} measured:\n${ws.map(x => '  ' + x).join('\n')}` : `\nWhite space: all ${measured.length} measured slides are filled (title and section-divider slides are not measured).`);
  } catch (e) { console.log(`\nWhite space: not measured (${e.message}).`); }
  console.log(`\nLook at it: node "${path.join(__dirname, 'screenshot.js')}" "${dir}"`);
  if (found.length || staticCount) process.exitCode = 1;   // findings: not a clean pass
}

/* ---------------------------------------------------------------- main */
function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const a = parseArgs(rest);
  const run = { new: cmdNew, show: cmdShow, add: cmdAdd, data: cmdData, animate: cmdAnimate, own: cmdOwn, list: cmdList, dev: cmdDev, refill: cmdRefill, theme: cmdTheme, place: cmdPlace, check: cmdCheck, build: x => {
    const d = deckOf(x.pos[0]), p = path.join(d, 'presentation.html');
    if (x.opt.title && fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(x.opt.title)}</title>`));   // a new title for the bottom bar
    build(d);
  } }[cmd];
  if (!run) { console.log(fs.readFileSync(__filename, 'utf8').match(/\/\*\*([\s\S]*?)\*\//)[1].replace(/^ \* ?/gm, '').trim()); process.exit(cmd ? 1 : 0); }
  run(a);
}
module.exports = { resolveDeck, devPage, writeText, CHECKER, spaceWarnings, SPACE };
if (require.main === module) main();
