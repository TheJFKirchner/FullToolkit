#!/usr/bin/env node
/**
 * deck.js: builds, checks and lists a slide deck made of design-library pieces, one file per slide. No dependencies.
 *
 *   node deck.js build <deck>               runs each visual script on its data; new data: rerun the data script, build
 *   node deck.js check <deck> [--browser <path>]
 *   node deck.js list <deck>
 *   node deck.js show <deck> <slide> [--diffs]
 *       the figures a slide's words can follow ({largest:$short}, {row[West]}, {diff[West,East]} ...): each with its value now
 *   node deck.js dev <deck> [--port N]      the deck in dev mode on 127.0.0.1: labels, marks, click a text to reword it
 *   node deck.js convert <deck>             an earlier deck to the current one: files loose at its root moved into slides/ and support/; an old-form
 *       deck (no page-map.json, data copied into slides, static charts, typed tables) to the page map and visual scripts. A second run changes nothing
 *   node screenshot.js <deck>               pictures of the slides (beside this file)
 *
 * Everything else is by hand (references/add-a-slide.md, change-a-slide.md, look-and-motion.md): copy the skill's starter-deck/ folder
 * whole to decks/<name>/, write "title" in its slides/page-map.json, then copy library files in (a visual to slides/<slide>.visual.js, a
 * library slide's slide.html and slide.css to slides/<slide>.html and .css, a plain slide from scripts/plain-slide.html, look files and
 * motions to support/) and edit them; build and check name every step left undone. page-map.json "purpose": { slide: sentence }.
 * <deck> is the deck folder (or its presentation.html). It holds presentation.html, slides/ and support/ (LAYOUT in this file).
 * slides/page-map.json holds the deck's title, its theme file (support/theme.css) and its slides in order. Each slide is slides/<name>.html;
 * its visuals are slides/<name>.visual.js (a second one .visual-2.js). support/ holds the look files, motions and the shared drawing code
 * (support/engine/). Slide effects, from page-map.json: "transition" (none, fade, slide, or support/motion/<name>.css), "transitions"
 * { slide: effect }, "builds" { slide: [spot, ...] } (parts appear one click each; support/motion/fade-in.css). presentation.html is built
 * from those files. Visual scripts: the design library's support/chart-scripts.md. Engine adapted from github.com/ryanbbrown/revealjs-skill (MIT).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const http = require('http');
const { pathToFileURL } = require('url');

const SKILL = path.join(__dirname, '..');
/* An empty deck to copy whole to decks/<name>/ with an ordinary folder copy: its map (a title still to write), theme, fonts and
   styles. It holds no shared drawing files: the copy's first build brings the library's current ones in (refreshHost), so it never
   goes stale against them. Its title starts STARTER_TITLE until written (checkStatic counts it). Never built in place. */
const STARTER = path.join(SKILL, 'starter-deck');
const STARTER_TITLE = /^\s*WORD:/;
/* What an id is comes from the library, never from its letters: a slide, a text box, a chart, table or hero card, an animation. */
const typeOfId = id => { let L = ITEM || LOCAL; if (!L && DECK) { try { L = tools(DECK); } catch (e) { L = null; } } if (!L || !/^[A-Z]{2}-\d{2,}$/.test(id || '')) return null; const pc = L.pieceOf(id); if (pc) return pc.kind === 'text' ? 'text box' : pc.h.type; try { return L.get(id).h.type; } catch (e) { return null; } };
const VISUAL_KINDS = ['chart', 'table', 'hero card'];
const isSlideId = id => typeOfId(id) === 'slide';
const PERIOD = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(\s*'?\d{2,4})?$|^\d{4}[-/]\d{1,2}(-\d{1,2})?$|^q[1-4]\s*'?\d{2,4}$|^\d{4}\s*q[1-4]$|^\d{4}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;
const SAMPLE = /Sample values|Heading: what|Caption: the|What is measured, the period and the basis|"(Group|Measure|Part|Item) [A-Z]"/;
const VALUE_FLAGS = new Set(['title', 'library', 'browser', 'port']);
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
const rel = (from, to) => path.relative(from, to).split(path.sep).join('/') || '.';
/* A built file (presentation.html, styles.css, the host copies, dev-checked.json) written with one kind of line ending: the one the
   file on disk mostly has (git on Windows checks files out with CRLF), LF for a new file. Not written at all when only line endings
   would change, so a build with nothing new leaves git status clean (git counts a file of another size as changed without a look). */
function writeText(file, text) {
  const lf = String(text).replace(/\r\n/g, '\n');
  let old = null;
  try { old = fs.readFileSync(file, 'utf8'); } catch (e) { fs.mkdirSync(path.dirname(file), { recursive: true }); /* a new file, its folder made */ }
  const crlf = old === null ? 0 : (old.match(/\r\n/g) || []).length, lone = old === null ? 0 : (old.match(/\n/g) || []).length - crlf;
  if (old !== null && old.replace(/\r\n/g, '\n') === lf && !(crlf && lone)) return false;   // same words, one kind of ending: leave it
  fs.writeFileSync(file, crlf > lone ? lf.replace(/\n/g, '\r\n') : lf);
  return true;
}

/* ---------------------------------------------------------------- arguments */
/* Git Bash paths (/c/Users/...) as Windows paths. */
const fixPath = p => (process.platform === 'win32' && typeof p === 'string' ? p.replace(/^\/([a-zA-Z])(?=\/|$)/, (m, d) => `${d.toUpperCase()}:`) : p);
function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(fixPath(a)); continue; }
    const k = a.slice(2);
    if (!VALUE_FLAGS.has(k)) { opt[k] = true; continue; }
    if (argv[i + 1] === undefined) stop(`--${k} needs a value`);
    opt[k] = fixPath(argv[++i]);
  }
  return { pos, opt };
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
function walk(n, fn, parent) { if (typeof n !== 'object' || n.comment) return; if (fn(n, parent) === false) return; (n.children || []).forEach(c => walk(c, fn, n)); }
const elements = n => (n.children || []).filter(c => typeof c === 'object' && !c.comment);
const textOf = n => (typeof n === 'string' ? n : n.comment || n.raw !== undefined ? '' : (n.children || []).map(textOf).join(''));

/* ---------------------------------------------------------------- where a deck's files sit */
/* Every location inside a deck folder, relative to it: a move is one edit here. A person opening the folder sees presentation.html
   (the deck), slides/ (what people and agents edit) and support/ (what makes it look and run). The paths page-map.json names (theme,
   fonts, card frames) are these strings, relative to the deck folder, so the built page links them as written. */
const LAYOUT = {
  page: 'presentation.html',                // the built deck: open this
  slides: 'slides',                         // <slide>.html, <slide>.visual.js (.visual-2.js ...) and <slide>.css (its own styles), with the four files below
  map: 'slides/page-map.json',              // title, theme file, slide order, motions, font set, card frames
  notesDir: 'slides/commentary',            // the commentary folder: shell.json (what each note is for; never read here) and one words file per version (<version>.json, or commentary.json for a deck with no versions)
  checked: 'slides/dev-checked.json',       // the author's checked-text marks (dev mode); with a "version" in the map: slides/dev-checked.<version>.json
  support: 'support',                       // the look files below, the font licences beside them
  styles: 'support/styles.css',
  theme: 'support/theme.css',
  themeFonts: 'support/theme-fonts.css',
  fonts: 'support/fonts.css',
  cardFrame: 'support/card-frame.css',      // one slide's own: card-frame-<name>.css, named in the map's "card_frames"
  motion: 'support/motion',                 // <name>.js for each chart motion the deck uses; <name>.css for each slide effect of its own (slideFx)
  maps: 'support/maps',                     // the maps its slides draw, copied in by the build (copyMaps)
  engine: 'support/engine',                 // the shared files (HOST_FILES, LIBS_FILE) and the build's own code (TOOL_FILES), side by side
};
const HOST_FILES = ['host-runtime.js', 'host-motion.js', 'host.css'];   // the library's shared files: the same names in reports, dashboards and the library
const LIBS_FILE = 'host-libraries.json';                                // the deck's own copy of the pinned drawing-library addresses
const TOOL_FILES = ['item.js', 'pieces.js', 'wording.json'];             // the library code a build reads (build, dev, list, check, show <deck> <slide>)
const inDeck = (dir, key, ...more) => path.join(dir, ...LAYOUT[key].split('/'), ...more);
const inEngine = (dir, f) => inDeck(dir, 'engine', f);
/* The earlier layout: every file loose at the deck's root (EARLIER_ROOT), the build's code in host-tools/support/ with a pointer to the
   root's host-runtime.js. Read only to tell such a deck (build and the rest stop and name convert) and by convert, which moves it. A
   deck from the old scripts (no slides/ folder) keeps its root styles.css. */
const EARLIER = { map: 'page-map.json', styles: 'styles.css', tools: 'host-tools', toolsSub: 'support' };
const EARLIER_ROOT = () => [EARLIER.map, EARLIER.styles, EARLIER.tools, ...HOST_FILES, LIBS_FILE];
function earlierLayout(dir) {
  if (!fs.existsSync(inDeck(dir, 'slides'))) return false;
  return EARLIER_ROOT().some(f => fs.existsSync(path.join(dir, f)));
}
const CONVERT_LINE = dir => `${dir} is in the earlier deck layout (its files loose beside presentation.html). Move them into slides/ and support/ once: ${ME} convert "${dir}"`;
function needLayout(dir) { if (earlierLayout(dir)) stop(CONVERT_LINE(dir)); }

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
      const isDeck = p => fs.existsSync(inDeck(p, 'slides')) || fs.existsSync(inDeck(p, 'page'));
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
let DECK = null;   // the deck being worked on: the words' placeholders read its visuals' data
/* The deck folder of a command's first argument. A deck in the earlier layout stops here and names convert (earlyOk: convert itself). */
function deckOf(p, earlyOk) {
  if (!p) stop('give the deck: its folder, or its name when it is in the decks folder');
  const d = resolveDeck(p);
  if (!d) stop(`no deck "${p}" (looked for ${path.resolve(p)}${plainName(p) ? ` and ${path.join(decksHome(process.cwd()).folder, p)}` : ''})`);
  if (!earlyOk) needLayout(d);
  try { const m = fs.readFileSync(fs.existsSync(inDeck(d, 'slides')) ? inDeck(d, 'styles') : path.join(d, EARLIER.styles), 'utf8').match(/--acronyms:\s*["']([^"']*)["']/); DECK_ACRONYMS = m ? m[1].split(/[\s,]+/).filter(Boolean) : []; } catch (e) { DECK_ACRONYMS = []; }   // the deck's own acronyms
  DECK = d;
  return d;
}
function fileKey(f) { const m = f.match(/^(\d+)([a-z]?)-/i); return m ? [Number(m[1]), m[2].toLowerCase(), f] : [Infinity, '', f]; }
/* Every slide file in slides/, in the old order (the number in its name, then its name): the order convert writes into the map. */
function diskSlides(dir) {
  return fs.readdirSync(inDeck(dir, 'slides')).filter(f => /^[^.]+\.html$/i.test(f)).sort((a, b) => {
    const x = fileKey(a), y = fileKey(b); return (x[0] === y[0] ? 0 : x[0] < y[0] ? -1 : 1) || x[1].localeCompare(y[1]) || x[2].localeCompare(y[2]);
  });
}
/* page-map.json: { title, theme, slides: [file names without .html, in order] }. null when the deck has none. */
const MAP_FILE = LAYOUT.map;
function readMap(dir) {
  const p = inDeck(dir, 'map');
  if (!fs.existsSync(p)) return null;
  let m;
  try { m = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { stop(`${p} is not valid JSON (${e.message}). Fix it: it holds "title", "theme" and "slides"`); }
  if (!m || typeof m !== 'object' || Array.isArray(m) || !Array.isArray(m.slides) || m.slides.some(x => typeof x !== 'string' || !x.trim())) stop(`${p}: "slides" must be a list of slide file names without .html, first slide first`);
  const dup = m.slides.find((x, i) => m.slides.indexOf(x) !== i);
  if (dup) stop(`${p} lists "${dup}" twice: a slide appears once`);
  return m;
}
function writeMap(dir, map) { writeText(inDeck(dir, 'map'), JSON.stringify(map, null, 2) + '\n'); }
function slideFiles(dir, noMap) {
  const s = inDeck(dir, 'slides');
  if (!fs.existsSync(s)) {
    if (fs.existsSync(inDeck(dir, 'page'))) stop(`${dir} is a deck made by the old scripts (no slides/ folder). It still opens; edit its slides by hand in presentation.html between SLIDES:START and SLIDES:END. check and screenshot work on it; convert and build do not.`);
    stop(`no slides/ folder in ${dir}. Make a deck first: copy the presentation skill's starter-deck/ folder whole to decks/<name>/ (references/add-a-slide.md)`);
  }
  if (noMap) return diskSlides(dir);
  needLayout(dir);   // screenshot.js --dev comes here without deckOf
  const map = readMap(dir);
  if (!map) stop(`${dir} has no ${MAP_FILE}: it is an old-form deck. Run once: ${ME} convert "${dir}"`);
  const have = new Set(diskSlides(dir)), gone = map.slides.filter(n => !have.has(`${n}.html`));
  if (gone.length) stop(`${MAP_FILE} lists ${gone.map(n => `"${n}"`).join(', ')} but slides/ has no ${gone.map(n => `${n}.html`).join(', ')}. Fix the name in "slides", or delete its line`);
  return map.slides.map(n => `${n}.html`);
}
/* Slide files the map does not list: not built, named by list and build. */
function unlistedSlides(dir) {
  const map = readMap(dir);
  if (!map || !fs.existsSync(inDeck(dir, 'slides'))) return [];
  const listed = new Set(map.slides.map(n => `${n}.html`));
  return diskSlides(dir).filter(f => !listed.has(f));
}
const unlistedLine = f => `${LAYOUT.slides}/${f}: not in ${MAP_FILE}, so it is not shown: add "${f.replace(/\.html$/, '')}" to "slides" there, or delete the file`;
function readSlide(dir, f) {
  const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8');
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
  const map = readMap(dir);
  if (map && typeof map.title === 'string' && map.title.trim()) return map.title;
  const p = inDeck(dir, 'page');
  const t = fs.existsSync(p) ? (fs.readFileSync(p, 'utf8').match(/<title>([\s\S]*?)<\/title>/) || [])[1] : null;
  return t ? unesc(t) : path.basename(dir);
}

/* ---------------------------------------------------------------- the design library */
/* A library folder holds items/<type folder>/ and support/ (item.js, host-runtime.js, host-motion.js, host.css). A deck's engine folder
   (LAYOUT.engine) holds the same files at its top, so the build's own copy is read through the same call. */
const inLib = (l, f) => path.join(l, fs.existsSync(path.join(l, 'item.js')) ? '' : 'support', f);
/* Where the library is, in this order: --library <folder>; a design-library folder beside a .claude folder found walking up from the deck;
   the design-library beside the skill this deck.js sits in; last, a "Design library:" line a person wrote in their own CLAUDE.md.
   deck.js never writes a library path into any file. */
function findLibrary(dir, given, quiet) {
  const cands = [];
  if (given) cands.push(path.resolve(given));
  for (let d = path.resolve(dir); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.claude'))) cands.push(path.join(d, 'design-library'));
    if (d === path.dirname(d)) break;
  }
  cands.push(path.join(SKILL, '..', '..', '..', 'design-library'));
  for (let d = path.resolve(dir), i = 0; i < 10; i++, d = path.dirname(d)) {
    const md = path.join(d, 'CLAUDE.md');
    if (fs.existsSync(md)) {
      const m = fs.readFileSync(md, 'utf8').match(/Design library:\**\s*`?([^`\n|]+?)`?\s*(?:\||$)/m);
      if (m) { const p = m[1].trim().replace(/^\[[^\]]*\]\(([^)]+)\)$/, '$1').replace(/^~(?=[\\/])/, os.homedir()); cands.push(path.resolve(d, p)); }
    }
    if (d === path.dirname(d)) break;
  }
  const hit = cands.find(c => fs.existsSync(inLib(c, 'item.js')));
  if (!hit && quiet) return null;
  if (!hit) stop('design library not found: pass --library <folder>');
  return hit;
}
/* The drawing-library files a slide may load: the pinned addresses in the design library's LIBRARIES (support/item.js), the
   only ones a library item hands out, as the report template and the dashboard take them. null when no library is found. */
function libraryUrls(l) { try { const I = require(inLib(l, 'item.js')); return I.LIBRARY_URLS || (I.LIBRARIES || []).flatMap(x => x.urls || []); } catch (e) { return null; } }
function writeLibs(dir, l) { const u = libraryUrls(l); if (u) writeText(inEngine(dir, LIBS_FILE), JSON.stringify(u, null, 2) + '\n'); return !!u; }
function pinnedScripts(dir) {
  try { const u = JSON.parse(fs.readFileSync(inEngine(dir, LIBS_FILE), 'utf8')); return Array.isArray(u) ? u : null; } catch (e) { return null; }
}
let ITEM = null;
/* The deck's own copy of what a build reads (TOOL_FILES in the engine folder, beside the deck's host-runtime.js, which item.js loads as
   its sibling), copied once with the other shared files. build, dev, list, check and show <deck> <slide> use it; convert uses the library. */
let LOCAL = null;
const toolsFolder = dir => { const f = inDeck(dir, 'engine'); return fs.existsSync(path.join(f, 'item.js')) ? f : null; };
function copyTools(dir, l) {
  fs.mkdirSync(inDeck(dir, 'engine'), { recursive: true });
  TOOL_FILES.forEach(f => { if (fs.existsSync(inLib(l, f))) writeText(inEngine(dir, f), fs.readFileSync(inLib(l, f), 'utf8')); });
}
const themePath = (dir, map) => path.join(dir, map && map.theme ? map.theme : LAYOUT.theme);   // the theme file the map names
function tools(dir) {
  if (LOCAL) return LOCAL;
  const f = toolsFolder(dir);
  if (!f) { const I = lib(dir); return I; }
  LOCAL = require(inLib(f, 'item.js')); LOCAL.folder = f; LOCAL.local = true;
  const th = LOCAL.themeTokens;
  LOCAL.themeTokens = () => { try { const tf = themePath(dir, readMap(dir)); return LOCAL.CORE.tokens(LOCAL.parseThemeCss(fs.readFileSync(tf, 'utf8'))); } catch (e) { return th(); } };
  return LOCAL;
}
function lib(dir, given) { if (!ITEM) { const l = findLibrary(dir, given); ITEM = require(inLib(l, 'item.js')); ITEM.folder = l; } return ITEM; }

/* ---------------------------------------------------------------- the built page */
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
        Array.prototype.forEach.call(slide.querySelectorAll('[data-trigger="manual"][data-item]'), function (el) { window.ItemMotion.play(el); });
      }
      /* Motions (data-motion on a visual's box): the runtime plays one when its box scrolls into view and has no call to start one, so a
         slide shown plays its motions through the box's Replay button: at once on a later show, after a short wait on the first (the
         runtime's own play counts, box._motionBusy is set once it ran). Reduced motion and export: the runtime keeps the visual as drawn. */
      function playLibMotions(slide) {
        if (!slide || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('is-export')) return;
        Array.prototype.forEach.call(slide.querySelectorAll('[data-motion]'), function (box) {
          var go = function () { var b = box.querySelector('.item-replay'); if (b) b.click(); };
          if (box._deckShown) { go(); return; }
          box._deckShown = true;
          setTimeout(function () { if (box._motionBusy === undefined && Reveal.getCurrentSlide() === slide) go(); }, 900);
        });
      }
      Reveal.on('ready', function () { placeBar(); buildBar(); updateBar(); if (window.ItemHost) window.ItemHost.draw(); playMotion(Reveal.getCurrentSlide()); playLibMotions(Reveal.getCurrentSlide()); });
      /* a visual draws to its box's size: size it again when its slide shows (hidden slides have no size) */
      function fitVisuals(slide) {
        if (window.ItemHost && window.ItemHost.resize && slide && slide.querySelector('[data-visual]')) window.ItemHost.resize();
      }
      Reveal.on('slidechanged', function (e) { updateBar(); playMotion(e.currentSlide); fitVisuals(e.currentSlide); playLibMotions(e.currentSlide); });
      Reveal.on('resize', placeBar);
    })();`;
/* The engine for a deck with effect lines in its map (slideFx); a deck without them gets ENGINE exactly as it was. Export: no effect
   between slides and every part of a build shown (the check, pictures). Reduced motion: every part shown (styles.css already stops
   the movement). A chart motion inside a build's part plays when the part appears, not when its slide does. */
function engineFor(fx) {
  if (!fx || !fx.mapped) return ENGINE;
  const deck = BUILT_IN_FX.includes(fx.deck) ? fx.deck : 'none';   // a deck-wide effect of the deck's own sits on every slide (withFx)
  const swaps = [
    [`      Reveal.initialize({ width: 1280, height: 720, margin: 0, controls: false, progress: false, slideNumber: false, hash: true,
        transition: isExport ? 'none' : 'slide', backgroundTransition: 'fade', center: false });`,
    `      /* The map's effects: a slide's own (data-transition) is dropped in export; builds (class fragment) show every part in export and reduced motion */
      var still = isExport || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (isExport) Array.prototype.forEach.call(document.querySelectorAll('.reveal .slides section[data-transition]'), function (s) { s.removeAttribute('data-transition'); });
      /* A chart motion inside a build's part waits for the part: the runtime arms a box only once it carries data-motion again (wake) */
      if (!still) Array.prototype.forEach.call(document.querySelectorAll('.reveal .fragment[data-motion], .reveal .fragment [data-motion]'), function (b) { b.setAttribute('data-motion-wait', b.getAttribute('data-motion')); b.removeAttribute('data-motion'); });
      function wake(box) { box.setAttribute('data-motion', box.getAttribute('data-motion-wait')); box.removeAttribute('data-motion-wait'); window.dispatchEvent(new CustomEvent('item:draw')); }
      Reveal.initialize({ width: 1280, height: 720, margin: 0, controls: false, progress: false, slideNumber: false, hash: true,
        transition: isExport ? 'none' : '${deck}', fragments: !still, backgroundTransition: 'fade', center: false });`],
    [`        Array.prototype.forEach.call(slide.querySelectorAll('[data-motion]'), function (box) {
          var go = function () { var b = box.querySelector('.item-replay'); if (b) b.click(); };
          if (box._deckShown) { go(); return; }`,
    `        Array.prototype.forEach.call(slide.querySelectorAll('[data-motion-wait]'), function (box) { if (!box.closest('.fragment:not(.visible)')) wake(box); });
        Array.prototype.forEach.call(slide.querySelectorAll('[data-motion]'), function (box) {
          var go = function () { var b = box.querySelector('.item-replay'); if (b) b.click(); };
          if (box.closest('.fragment:not(.visible)')) return;   /* a build's part not shown yet: it plays when it appears (fragmentshown) */
          if (box._deckShown) { go(); return; }`],
    [`      Reveal.on('resize', placeBar);`,
    `      Reveal.on('resize', placeBar);
      /* a build's part appears: a motion inside it plays now (the runtime's first play once woken, the Replay button after) */
      Reveal.on('fragmentshown', function (e) {
        if (still) return;
        (e.fragments || [e.fragment]).forEach(function (f) {
          var boxes = Array.prototype.slice.call(f.querySelectorAll('[data-motion], [data-motion-wait]'));
          if (f.matches('[data-motion], [data-motion-wait]')) boxes.unshift(f);
          boxes.forEach(function (box) {
            var first = box.hasAttribute('data-motion-wait'); box._deckShown = true;
            if (first) wake(box); else { var b = box.querySelector('.item-replay'); if (b) b.click(); }
          });
        });
      });`],
  ];
  return swaps.reduce((t, [a, b]) => { if (!t.includes(a)) throw new Error('engineFor: the engine text changed; update its swaps'); return t.replace(a, b); }, ENGINE);
}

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
  <link rel="stylesheet" href="${escA(LAYOUT.styles)}">
${o.theme ? `  <link rel="stylesheet" href="${escA(o.theme)}">\n` : ''}${o.fonts ? `  <link rel="stylesheet" href="${escA(o.fonts)}">\n` : ''}${(o.setFonts ? `  <link rel="stylesheet" href="${escA(o.setFonts)}">\n` : '')}${(o.frameFiles || []).map(f => `  <link rel="stylesheet" href="${escA(f)}">\n`).join('')}${o.css ? `  <style id="item-css">\n${o.css}\n  </style>\n` : ''}${o.fxCss ? `  <style id="slide-effects">\n${o.fxCss}\n  </style>\n` : ''}  <script src="https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js"></script>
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
    ${engineFor(o.fx)}
  </script>
${o.motion ? `  <script id="host-motion">\n${o.motion}\n  </script>\n` : ''}${(o.motions || []).map(m => `  <script class="item-motion">\n${m}\n  </script>\n`).join('')}${o.frameScript ? `  <script id="card-frames">\n${o.frameScript}\n  </script>\n` : ''}${o.js.map(j => `  <script class="item-js">\n${j}\n  </script>\n`).join('')}${(o.maps || []).map(m => `  <script class="item-map">\n${m}\n  </script>\n`).join('')}  <script id="host-runtime">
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
/* A slide's own style file, slides/<name>.css beside slides/<name>.html (a library slide folder's slide.css, copied by hand under
   the slide's name): put in the page with the slide's <style> blocks. '' when there is none. */
function slideCss(dir, f) { try { return fs.readFileSync(inDeck(dir, 'slides', f.replace(/\.html$/, '.css')), 'utf8').trim(); } catch (e) { return ''; } }
/* A piece's note: what it is, in two or three sentences, for the next person. A visual script: "// note: ..." lines among its top
   comments (under line 1). A slide file: <!-- note: ... --> before its <section>. Never slide words, never checked as words or figures. */
function visualNote(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n'), out = [];
  for (const l of lines) { const t = l.trim(); if (t && !/^\/\//.test(t)) { if (/^const\s/.test(t)) continue; break; } const m = /^\/\/\s*note:\s*(.*)$/.exec(t); if (m) out.push(m[1].trim()); }
  return out.length ? out.join(' ') : null;
}
function slideNoteRange(text) {   // { note, lines: Set of 1-based line numbers it covers } or null
  const a = text.indexOf('<section'), head = a === -1 ? text : text.slice(0, a), m = /<!--\s*note:\s*([\s\S]*?)-->/.exec(head);
  if (!m) return null;
  const first = lineAt(text, m.index), last = lineAt(text, m.index + m[0].length - 1), lines = new Set();
  for (let i = first; i <= last; i++) lines.add(i);
  return { note: m[1].replace(/\s+/g, ' ').trim(), lines };
}

/* The library's host files, kept current in the deck when the library is found (the deck keeps its copies otherwise, and the
   build says so): host-runtime.js and host-motion.js in the engine folder, host.css inside styles.css. Never edited by hand. */
const VISUAL_CSS = '.reveal .slides [data-item] .chart[data-visual] { height: auto; flex: 1 1 0; min-height: 0; }   /* a visual script\'s chart fills its spot */';
function refreshHost(dir) {
  needLayout(dir);   // nothing is copied into a deck in the earlier layout: convert moves it first
  const css = inDeck(dir, 'styles');
  if (fs.existsSync(css)) {   // decks made before visual scripts: the deck rule their charts need
    const t = fs.readFileSync(css, 'utf8');
    if (!t.includes('.chart[data-visual] { height: auto')) {
      const at = t.indexOf('.reveal .slides [data-item][data-spot^="chart"]'), eol = at === -1 ? -1 : t.indexOf('\n', at);
      writeText(css, eol === -1 ? t.replace(/\s*$/, '\n') + VISUAL_CSS + '\n' : t.slice(0, eol + 1) + VISUAL_CSS + '\n' + t.slice(eol + 1));
    }
  }
  // The deck's own copies (HOST_FILES) are all a build reads. A deck made before they were stored lacks some: the first build copies
  // those in from the library once and says so; with no library then, it stops and names them.
  const missing = HOST_FILES.concat(LIBS_FILE, TOOL_FILES[0]).filter(f => !fs.existsSync(inEngine(dir, f)));   // item.js stands for the build's own code
  if (missing.length) {
    const l = findLibrary(dir, null, true);
    const must = missing.filter(f => f !== 'host-motion.js');   // host-motion.js: only a deck with moving slides needs it (render stops then)
    if (!l && must.length) stop(`this deck lacks its own copy of ${must.join(', ')} and no design library was found to copy ${must.length === 1 ? 'it' : 'them'} from once. Pass --library <folder>, or put the file${must.length === 1 ? '' : 's'} in ${inDeck(dir, 'engine')}`);
    const got = l ? missing.filter(f => HOST_FILES.includes(f) && fs.existsSync(inLib(l, f))) : [];
    got.forEach(f => writeText(inEngine(dir, f), fs.readFileSync(inLib(l, f), 'utf8')));
    if (l && !fs.existsSync(inEngine(dir, LIBS_FILE)) && writeLibs(dir, l)) got.push(LIBS_FILE);
    if (l && missing.includes(TOOL_FILES[0])) { copyTools(dir, l); got.push(TOOL_FILES.join(', ')); }
    if (got.length) console.log(`First build of this deck with its own shared files: copied ${got.join(', ')} from the design library into ${LAYOUT.engine}/ once; later builds read the deck's copies (to refresh them: delete ${LAYOUT.engine}/, then build).`);
  }
  copyMaps(dir);
  syncHostCss(dir);
}
/* The maps a visual's "// maps:" line names (CT-41: us-states), copied once from the library's support/maps/ into the deck's maps
   folder when missing, with their licence, so a visual copied in by hand needs no second copy. No library: checkStatic names them. */
const mapsOfText = text => String(text).replace(/\r\n/g, '\n').split('\n').filter(l => /^\/\/\s*maps:/.test(l.trim())).flatMap(l => l.trim().replace(/^\/\/\s*maps:\s*/, '').split(/\s+/)).filter(Boolean);
function namedVisuals(dir, f) {   // the visual files a slide file names (data-visual-file), in page order
  let t; try { t = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8'); } catch (e) { return []; }
  return [...new Set([...t.matchAll(/<div\b[^>]*\bdata-visual-file="([^"]+)"[^>]*>/g)].map(m => unesc(m[1])).filter(Boolean))];
}
function copyMaps(dir) {
  const map = readMap(dir);
  if (!map) return;
  const want = new Set();
  map.slides.forEach(n => namedVisuals(dir, `${n}.html`).forEach(v => { try { mapsOfText(fs.readFileSync(inDeck(dir, 'slides', v), 'utf8')).forEach(x => want.add(x)); } catch (e) { /* checkStatic names a missing visual */ } }));
  const lack = [...want].filter(n => !fs.existsSync(inDeck(dir, 'maps', `${n}.js`)));
  if (!lack.length) return;
  const l = findLibrary(dir, null, true);
  if (!l) return;
  const got = [];
  lack.forEach(n => {
    const src = inLib(l, path.join('maps', `${n}.js`)), to = inDeck(dir, 'maps', `${n}.js`);
    if (!fs.existsSync(src)) return;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(src, to);
    const lic = src.replace(/\.js$/, '-LICENSE.txt');
    if (fs.existsSync(lic)) fs.copyFileSync(lic, to.replace(/\.js$/, '-LICENSE.txt'));
    got.push(n);
  });
  if (got.length) console.log(`Copied the map${got.length === 1 ? '' : 's'} ${got.join(', ')} a visual draws (its "// maps:" line) from the design library into ${LAYOUT.maps}/ once, with ${got.length === 1 ? 'its licence' : 'their licences'}; send ${LAYOUT.support}/ with the deck.`);
}
/* host.css lives in the engine folder as host.css; styles.css carries it inline between two marks, rewritten from the deck's copy. */
const HOST_MARK = '/* ---- host.css, copied from the design library ---- */', HOST_END = '/* ---- library items on a slide (deck.js) ---- */';
function syncHostCss(dir) {
  const css = inDeck(dir, 'styles'), host = inEngine(dir, 'host.css');
  if (!fs.existsSync(css) || !fs.existsSync(host)) return;
  const text = fs.readFileSync(css, 'utf8').replace(/\r\n/g, '\n');
  const a = text.indexOf(HOST_MARK), b = text.indexOf(HOST_END);
  if (a === -1 || b === -1) return;
  writeText(css, text.slice(0, a + HOST_MARK.length) + '\n' + fs.readFileSync(host, 'utf8').replace(/\r\n/g, '\n').trim() + '\n\n' + text.slice(b));
}
const norm = f => { try { return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return null; } };
/* The deck's page and its parts, from the slide files. Writes nothing (build writes the page; dev serves it with dev marks). */
/* ---------------------------------------------------------------- notes (slides/commentary/<version>.json): hand-written words a slide shows by token */
const NOTE_TOKEN = /\[\[([A-Za-z][\w-]*)\]\]/g;
const NOTE_WARN = [], NOTE_LABEL_WARN = [];
let NOTES = { list: [], map: {}, error: null };
let NOTES_FILE = `${LAYOUT.notesDir}/commentary.json`;   // the words file in use: set by readNotes (the map's "version" names it)
/* The version the map names: its file is slides/commentary/<version>.json. No "version" line: slides/commentary/commentary.json. */
function noteVersion(dir) {
  const m = readMap(dir), v = m && m.version;
  if (v === undefined || v === null) return { name: null, error: null };
  if (typeof v !== 'string' || !/^[\w][\w. -]*$/.test(v) || /\.\.|\.json$/i.test(v) || v === 'shell') return { name: null, error: `${MAP_FILE}: "version" must be a plain name (letters, digits, - _ . and spaces) that is not "shell": it names the words file ${LAYOUT.notesDir}/<version>.json. Fix the name, or delete the line` };
  return { name: v, error: null };
}
const notesFileOf = (dir, name) => `${LAYOUT.notesDir}/${name || 'commentary'}.json`;
/* The old layout: commentary.json and commentary-shell.json loose in slides/. Never read; named with how to move them. */
function oldNotesLine(dir) {
  const old = ['commentary.json', 'commentary-shell.json'].filter(f => fs.existsSync(inDeck(dir, 'slides', f)));
  if (!old.length) return null;
  const v = noteVersion(dir).name, to = f => f === 'commentary-shell.json' ? `${LAYOUT.notesDir}/shell.json` : notesFileOf(dir, v);
  return `${old.map(f => `${LAYOUT.slides}/${f}`).join(' and ')} ${old.length === 1 ? 'is' : 'are'} the old commentary layout and ${old.length === 1 ? 'is' : 'are'} not read. Move by hand: make the folder ${LAYOUT.notesDir}/, then ${old.map(f => `move ${LAYOUT.slides}/${f} to ${to(f)}${f === 'commentary.json' ? ' and wrap its list as { "written_for": { "deliverable": "...", "version": "...", "identified_by": "..." }, "items": [ ...the list... ] }' : ''}`).join(', and ')}`;
}
/* The deck's notes: { list, map: id -> note, error, name, exists }. No file: no notes, no error (a slide that shows [[id]] is a problem in noteProblems). */
function readNotes(dir) {
  const nv = noteVersion(dir), res = { list: [], map: {}, error: nv.error, name: nv.name, exists: false, written_for: null };
  NOTES_FILE = notesFileOf(dir, nv.name);
  if (nv.error) return res;
  const f = inDeck(dir, 'notesDir', `${nv.name || 'commentary'}.json`);
  if (!fs.existsSync(f)) return res;
  res.exists = true;
  let j;
  try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { res.error = `${NOTES_FILE}: not valid JSON: ${e.message}`; return res; }
  if (!j || typeof j !== 'object' || Array.isArray(j) || !Array.isArray(j.items)) { res.error = `${NOTES_FILE}: must be { "written_for": { "deliverable", "version", "identified_by" }, "items": [ { "id", "commentary", "source" } ] }`; return res; }
  res.written_for = j.written_for;
  j.items.forEach((n, i) => {
    if (!n || typeof n.id !== 'string' || typeof n.commentary !== 'string') { res.error = res.error || `${NOTES_FILE}: item ${i + 1} needs an "id" and a "commentary" (words)`; return; }
    if (res.map[n.id]) { res.error = res.error || `${NOTES_FILE}: id "${n.id}" is used twice`; return; }
    res.list.push(n); res.map[n.id] = n;
  });
  return res;
}
const jsStr = t => t.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/'/g, "\\'").replace(/\n/g, ' ');
/* Each [[id]] of a slide (its markup, and a visual's script text) becomes the note's words in <span data-note="id">. The source is never written. A token with no note stays as written. */
function applyNotes(html, map) {
  if (!Object.keys(map).length) return html;
  const span = id => `<span data-note="${escA(id)}">${esc(map[id].commentary)}</span>`;
  return html.replace(/(<script type="text\/x-visual">[\s\S]*?<\/script>)|\[\[([A-Za-z][\w-]*)\]\]/g, (all, scr, id) => {
    if (scr) return scr.replace(NOTE_TOKEN, (a, i) => map[i] ? jsStr(span(i)) : a);
    return map[id] ? span(id) : all;
  });
}
/* Build problems: an id with no note, a {...} in a note, a bad file. Warning (NOTE_WARN): a note no slide shows. */
function noteProblems(dir, parts, out) {
  NOTE_WARN.length = 0; NOTE_LABEL_WARN.length = 0;
  const notes = readNotes(dir), oldLine = oldNotesLine(dir);
  if (notes.error) out.push(notes.error);
  if (oldLine) out.push(oldLine);
  const used = new Set(), first = [];
  parts.forEach(p => {
    const f = `${LAYOUT.slides}/${p.file}`, base = p.file.replace(/\.html$/, '');
    const srcs = [[f, fs.readFileSync(inDeck(dir, 'slides', p.file), 'utf8')]].concat(fs.readdirSync(inDeck(dir, 'slides'))
      .filter(x => x.startsWith(base + '.visual') && /\.js$/.test(x)).map(x => [`${LAYOUT.slides}/${x}`, fs.readFileSync(inDeck(dir, 'slides', x), 'utf8')]));
    srcs.forEach(([name, text]) => { for (const m of text.matchAll(NOTE_TOKEN)) {
      used.add(m[1]);
      if (notes.error || notes.map[m[1]]) continue;
      if (!notes.exists) { first.push(`${name}:${lineAt(text, m.index)} note: [[${m[1]}]]`); continue; }
      out.push(`${name}:${lineAt(text, m.index)} note: [[${m[1]}]] has no item in ${NOTES_FILE}`);
    } });
  });
  if (first.length && !notes.error && !oldLine) out.push(`${NOTES_FILE} is not there, and ${first.length === 1 ? 'a slide shows' : first.length + ' slides show'} a note (${first.slice(0, 3).join('; ')}${first.length > 3 ? '; ...' : ''}). ${notes.name ? `Add that file (the commentary skill), or change "version" in ${MAP_FILE}` : `Add that file (the commentary skill), or put "version": "<name>" in ${MAP_FILE} to read ${LAYOUT.notesDir}/<name>.json`}`);
  notes.list.forEach(n => {
    if (/\{[^{}]*\}/.test(n.commentary)) out.push(`${NOTES_FILE}: ${n.id} holds a {...} placeholder: a note is words only; put the figure in a sentence beside it`);
    if (!used.has(n.id)) NOTE_WARN.push(`${NOTES_FILE}: ${n.id} is shown by no slide`);
  });
  const wf = notes.written_for;
  if (notes.name && wf && typeof wf === 'object' && typeof wf.version === 'string' && wf.version !== notes.name)
    NOTE_LABEL_WARN.push(`${NOTES_FILE}: "written_for" says version "${wf.version}" but the file is named "${notes.name}": check it was written for this version, then fix the label or the file name`);
}
/* The map's "fonts" file (a font set, after the theme so it wins) and its "card_frame" / "card_frames" files (the outside of a hero card or table).
   A listed file that is missing stops the build. A frame's name is read from its css: [data-card-frame="<name>"]. */
const FRAME_WARN = [];
function mapFile(dir, name, key) {
  const f = path.join(dir, name);
  if (!fs.existsSync(f)) stop(key === 'fonts'
    ? `${MAP_FILE} lists fonts "${name}" but ${f} is not there. Copy a font set in: design-library/items/font-sets/<FS folder>/fonts.css to ${name}, with its licence (.txt) beside it in ${LAYOUT.support}/ (references/look-and-motion.md); or remove the line`
    : `${MAP_FILE} lists ${key} "${name}" but ${f} is not there. Copy a card frame in: design-library/items/card-frames/<CF folder>/frame.css to ${name} (references/look-and-motion.md); or remove the line`);
  return f;
}
function fontsFile(dir, map) { if (!map || !map.fonts) return null; mapFile(dir, map.fonts, 'fonts'); return map.fonts; }
const frameName = f => (fs.readFileSync(f, 'utf8').match(/\[data-card-frame="([^"]+)"\]/) || [])[1] || null;
function cardFrames(dir, map, parts) {
  FRAME_WARN.length = 0;
  const out = { files: [], script: '' };
  if (!map || (!map.card_frame && !map.card_frames)) return out;
  const cfg = { all: null, slides: {}, skip: [] };
  const take = (file, key) => { const f = mapFile(dir, file, key); const n = frameName(f); if (!n) stop(`${f} has no rule starting [data-card-frame="<name>"]: it is not a card frame`); if (!out.files.includes(file)) out.files.push(file); return n; };
  if (map.card_frame) cfg.all = take(map.card_frame, 'card_frame');
  // "standard": written by hand for a slide whose visual does not fit the chosen frame, when the check
  // says a visual's "// frames:" line leaves the frame out. A key is the slide's name in "slides" or its section id (the page tags by id).
  const idOf = {};
  (parts || []).forEach(p => { const id = (p.section.match(/<section\b[^>]*\bid="([^"]*)"/) || [])[1]; if (id) idOf[p.file.replace(/\.html$/, '')] = id; });
  Object.entries(map.card_frames || {}).forEach(([key, file]) => { const slide = idOf[key] || key; if (file === 'standard') cfg.skip.push(slide); else cfg.slides[slide] = take(file, 'card_frames'); });
  const mk = () => `(function () {
  var C = ${JSON.stringify(cfg)};
  function tag() {   /* cards are drawn by script: each top-level .lib-card (hero card or table box) gets its frame's name, its slide's own or the default */
    Array.prototype.forEach.call(document.querySelectorAll('.lib-card'), function (c) {
      if (c.parentElement && c.parentElement.closest('.lib-card')) return;   /* a card inside a card gets no second frame */
      var s = c.closest('section[id]'), n = s && C.skip.indexOf(s.id) < 0 && (C.slides[s.id] || C.all);
      if (n && c.getAttribute('data-card-frame') !== n) c.setAttribute('data-card-frame', n);
    });
  }
  tag();
  new MutationObserver(tag).observe(document.body, { childList: true, subtree: true });
})();`;
  out.script = mk();
  return out;
}
/* The map's "motion" lines: { slide file name: { spot or '': { kind, settings } } }. Stops on a slide that is not in the deck, a motion
   with no motion/<name>.js, a spot the slide lacks. "<slide>" is every visual box of the slide; "<slide>.<spot>" one. */
function motionMap(dir, files) {
  const map = readMap(dir), raw = map && map.motion;
  if (!raw) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) stop(`${MAP_FILE}: "motion" is { "<slide>": "<motion name>" } or { "<slide>": { "kind": "<motion name>", "on": "West" } }`);
  const names = files.map(f => f.replace(/\.html$/, '')), out = {};
  for (const [key, v] of Object.entries(raw)) {
    const at = key.indexOf('.'), slide = at === -1 ? key : key.slice(0, at), spot = at === -1 ? '' : key.slice(at + 1);
    if (!names.includes(slide)) stop(`${MAP_FILE}: "motion" names the slide "${slide}", which is not in the deck's slides. Fix the name, or delete the line`);
    const kind = typeof v === 'string' ? v : v && v.kind;
    if (typeof kind !== 'string' || !/^[a-z][a-z0-9-]*$/.test(kind)) stop(`${MAP_FILE}: the motion for "${key}" has no name (a string, or an object with "kind")`);
    if (!fs.existsSync(inDeck(dir, 'motion', `${kind}.js`))) { const lf = libFolderOf(dir, 'motion', kind); stop(`${MAP_FILE}: the motion "${kind}" (slide "${key}") has no file ${LAYOUT.motion}/${kind}.js in the deck. Copy it in: design-library/items/motion/${lf || '<MO folder>'}/motion.js to ${LAYOUT.motion}/${kind}.js (a motion's file takes the name after its id${lf ? '' : '; the library\'s support/index/motion.md lists them'}; references/look-and-motion.md)`); }
    const settings = typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'kind')) : {};
    (out[slide] = out[slide] || {})[spot] = { kind, settings };
  }
  return out;
}
/* A slide's text with data-motion (and data-motion-settings) on its visual boxes. */
function withMotions(mm, file, text) {
  const slide = file.replace(/\.html$/, ''), mine = mm[slide];
  if (!mine) return text;
  const used = new Set();
  let out = text;
  for (const m of [...text.matchAll(/<div\b[^>]*\bdata-visual-file="[^"]+"[^>]*>/g)].reverse()) {
    const spot = (m[0].match(/\bdata-spot="([^"]*)"/) || [])[1] || '', e = mine[spot] || mine[''];
    if (!e) continue;
    used.add(mine[spot] ? spot : '');
    const extra = ` data-motion="${e.kind}"${Object.keys(e.settings).length ? ` data-motion-settings='${JSON.stringify(e.settings).replace(/'/g, '&#39;')}'` : ''}`;
    out = out.slice(0, m.index + m[0].length - 1) + extra + '>' + out.slice(m.index + m[0].length);
  }
  const lost = Object.keys(mine).filter(k => !used.has(k));
  if (lost.length) stop(`${MAP_FILE}: "motion" line "${slide}${lost[0] ? '.' + lost[0] : ''}": ${LAYOUT.slides}/${file} has no chart, table or figure ${lost[0] ? `spot "${lost[0]}"` : 'box'} to move`);
  return out;
}
/* ---------------------------------------------------------------- slide effects: between slides, and builds */
/* The map's "transition" (every slide), "transitions" ({ slide: name }, one slide) and "builds" ({ slide: [spot, ...] }, the parts that
   appear one click each, in that order; a part not listed is there from the start). none, fade and slide are the engine's own; any other
   name is the deck's own file support/motion/<name>.css, whose rules start [data-transition="<name>"]. A build's parts fade in through
   support/motion/fade-in.css (rules on [data-build="fade-in"]). No lines: the engine's slide across, no builds, as before. */
const BUILT_IN_FX = ['none', 'fade', 'slide'], BUILD_FX = 'fade-in', FX_KEYS = ['transition', 'transitions', 'builds'];
const fxFile = (dir, name) => inDeck(dir, 'motion', `${name}.css`);
function slideFx(dir, files, texts) {
  const map = readMap(dir) || {}, names = files.map(f => f.replace(/\.html$/, ''));
  const fx = { deck: 'slide', slides: {}, builds: {}, files: [], mapped: FX_KEYS.some(k => map[k] !== undefined) };
  if (!fx.mapped) return fx;
  const effect = (name, where) => {
    if (typeof name !== 'string' || !/^[a-z][a-z0-9-]*$/.test(name)) stop(`${MAP_FILE}: ${where} has no effect name: write one of ${BUILT_IN_FX.join(', ')}, or the name of a file in ${LAYOUT.motion}/`);
    if (BUILT_IN_FX.includes(name)) return name;
    const f = fxFile(dir, name);
    if (!fs.existsSync(f)) { const lf = libFolderOf(dir, 'effects', name); stop(`${MAP_FILE}: ${where} asks for the effect "${name}", which is neither built in (${BUILT_IN_FX.join(', ')}) nor a file ${LAYOUT.motion}/${name}.css in the deck. Fix the name, or copy the file in from the design library: design-library/items/effects/${lf || '<FX folder>'}/effect.css to ${LAYOUT.motion}/${name}.css (an effect's file takes the name after its id${lf ? '' : '; the library\'s support/index/effects.md lists them'}; references/look-and-motion.md)`); }
    if (!new RegExp(`\\[data-transition="?${name}"?\\]`).test(fs.readFileSync(f, 'utf8'))) stop(`${MAP_FILE}: ${where} asks for "${name}", but ${LAYOUT.motion}/${name}.css has no rule on [data-transition="${name}"]: it is not an effect between slides`);
    if (!fx.files.includes(name)) fx.files.push(name);
    return name;
  };
  const slideOf = (s, key) => { if (!names.includes(s)) stop(`${MAP_FILE}: "${key}" names the slide "${s}", which is not in the deck's slides. Fix the name, or delete the line`); return s; };
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  if (map.transition !== undefined) fx.deck = effect(map.transition, '"transition"');
  if (map.transitions !== undefined) {
    if (!isObj(map.transitions)) stop(`${MAP_FILE}: "transitions" is { "<slide>": "<effect>" }`);
    Object.entries(map.transitions).forEach(([s, v]) => { fx.slides[slideOf(s, 'transitions')] = effect(v, `slide "${s}"`); });
  }
  if (fx.files.includes(fx.deck)) names.forEach(s => { if (!fx.slides[s]) fx.slides[s] = fx.deck; });   // a deck-wide effect of the deck's own: on every slide
  if (map.builds !== undefined) {
    if (!isObj(map.builds)) stop(`${MAP_FILE}: "builds" is { "<slide>": ["<part>", ...] }, the parts in the order they appear`);
    Object.entries(map.builds).forEach(([s, parts]) => {
      slideOf(s, 'builds');
      if (!Array.isArray(parts) || parts.some(p => typeof p !== 'string' || !p.trim())) stop(`${MAP_FILE}: the build for slide "${s}" is a list of its parts, such as ["chart", "bullets"]`);
      const text = texts[names.indexOf(s)], has = [...new Set([...text.matchAll(/\bdata-spot="([^"]+)"/g)].map(m => m[1]))];
      const miss = parts.find(p => !has.includes(p));
      if (miss) stop(`${MAP_FILE}: the build for slide "${s}" names the part "${miss}", which the slide does not have (its parts: ${has.join(', ') || 'none'})`);
      const dup = parts.find((p, i) => parts.indexOf(p) !== i);
      if (dup) stop(`${MAP_FILE}: the build for slide "${s}" lists the part "${dup}" twice: a part appears once`);
      if (parts.length) fx.builds[s] = parts;
    });
    if (Object.keys(fx.builds).length && !fs.existsSync(fxFile(dir, BUILD_FX))) stop(`${MAP_FILE}: "builds" needs the build effect "${BUILD_FX}", which is not a file ${LAYOUT.motion}/${BUILD_FX}.css in the deck. Copy it in from the design library: design-library/items/effects/${libFolderOf(dir, 'effects', BUILD_FX) || `<FX folder of the ${BUILD_FX} build>`}/effect.css to ${LAYOUT.motion}/${BUILD_FX}.css (references/look-and-motion.md); or delete the "builds" line`);
    if (Object.keys(fx.builds).length) fx.files.push(BUILD_FX);
  }
  return fx;
}
/* A slide's text with its effect on the <section> (data-transition) and its build on its parts: each element of a listed spot gets
   class="fragment custom", data-build and data-fragment-index (its place in the list). Dev mode (noBuilds): no builds, every part shown. */
function withFx(fx, file, text, noBuilds) {
  const slide = file.replace(/\.html$/, ''), t = fx.slides[slide], parts = noBuilds ? null : fx.builds[slide];
  let out = text;
  if (t) out = out.replace(/<section\b[^>]*>/, open => open.replace(/\s+data-transition="[^"]*"/, '').replace(/>$/, ` data-transition="${t}">`));
  if (parts) out = out.replace(/<([a-zA-Z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*?)\bdata-spot="([^"]+)"((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (all, tag, pre, spot, post) => {
    const i = parts.indexOf(spot);
    if (i === -1) return all;
    let open = all;
    if (/\sclass="/.test(open)) open = open.replace(/\sclass="([^"]*)"/, (m, c) => ` class="${c} fragment custom"`);
    else open = open.replace(new RegExp(`^<${tag}`), `<${tag} class="fragment custom"`);
    return open.replace(/\s*(\/?)>$/, ` data-build="${BUILD_FX}" data-fragment-index="${i}"$1>`);
  });
  return out;
}
/* The effects' own rules in the page: each effect file the deck uses, and every part shown in print (a build's hidden parts included). */
function fxCss(dir, fx) {
  if (!fx.files.length) return '';
  return fx.files.map(n => fs.readFileSync(fxFile(dir, n), 'utf8').trim()).join('\n') +
    (fx.files.includes(BUILD_FX) ? '\n@media print { .reveal .slides section .fragment { opacity: 1 !important; visibility: inherit !important; transform: none !important; } }' : '');
}
function render(dir, opt) {
  const files = slideFiles(dir);
  freshData();
  NOTES = readNotes(dir);
  DECK = dir;   // the words' placeholders read this deck's visuals (devPage and screenshot.js come here without deckOf)
  const rt = inEngine(dir, 'host-runtime.js'), mo = inEngine(dir, 'host-motion.js');
  if (!fs.existsSync(rt)) stop(`${rt} is missing and no design library was found to copy it from`);
  const texts = files.map(f => fs.readFileSync(inDeck(dir, 'slides', f), 'utf8'));
  files.forEach((f, i) => { const s = splitSlide(texts[i], f).section; if (oldForm(s)) stop(`${LAYOUT.slides}/${f} is in an old form: ${staticSpots(s).length ? 'a static chart or typed table sits in a spot' : 'its chart, table or words\' data was copied into the slide'}. Convert the deck once: ${ME} convert "${dir}"`); });
  const mm = motionMap(dir, files), fx = slideFx(dir, files, texts);
  const parts = files.map((f, i) => splitSlide(applyNotes(withVisuals(dir, withFx(fx, f, withMotions(mm, f, fillText(texts[i], { dev: !!(opt && opt.dev) }).text), !!(opt && opt.dev))), NOTES.map), f));   // placeholders filled from the slide's data; each visual's box with its script and rows; the map's effects
  parts.forEach((p, i) => { const c = slideCss(dir, files[i]); if (c) p.styles.push(c); });   // slides/<name>.css beside a slide: its own styles (a library slide's slide.css, copied)
  const uniq = a => [...new Set(a)];
  const moving = parts.some(p => /data-trigger="manual"/.test(p.section));
  if (moving && !fs.existsSync(mo)) stop(`${mo} is missing and no design library was found to copy it from`);
  const pinned = pinnedScripts(dir) || [];   // any other script address stays out of the deck; checkStatic says so
  const loads = uniq(files.flatMap(f => namedVisuals(dir, f).concat(fs.readdirSync(inDeck(dir, 'slides')).filter(x => x.startsWith(f.replace(/\.html$/, '.visual')) && /\.js$/.test(x))))
    .filter((x, i, a) => a.indexOf(x) === i).flatMap(x => (visualOf(dir, x) || { header: { loads: [] } }).header.loads));   // a freeform visual's drawing library (// loads:), for every visual a slide names
  const map = readMap(dir), themeFile = map && map.theme ? map.theme : null;
  if (themeFile && !fs.existsSync(path.join(dir, themeFile))) stop(`${MAP_FILE} names the theme file "${themeFile}" but ${path.join(dir, themeFile)} is not there. Copy a theme in: design-library/items/themes/<TH folder>/theme.css to ${themeFile} (and its theme-fonts.css and licence, when it has them, to ${LAYOUT.support}/; references/look-and-motion.md)`);
  const cf = cardFrames(dir, map, parts);
  const html = shell({
    title: titleOf(dir),
    theme: themeFile,
    fonts: themeFile && fs.existsSync(inDeck(dir, 'themeFonts')) ? LAYOUT.themeFonts : null,
    setFonts: fontsFile(dir, map),
    frameFiles: cf.files, frameScript: cf.script,
    fx, fxCss: fxCss(dir, fx),
    css: uniq(parts.flatMap(p => p.styles)).join('\n'),
    js: uniq(parts.flatMap(p => p.scripts)),
    srcs: uniq(parts.flatMap(p => p.srcs || []).concat(loads)).filter(u => pinned.includes(u)),
    motion: moving ? fs.readFileSync(mo, 'utf8').trim() : '',
    motions: uniq(Object.values(mm).flatMap(m => Object.values(m).map(e => e.kind))).sort().map(n => `(function () {
${fs.readFileSync(inDeck(dir, 'motion', `${n}.js`), 'utf8').trim()}
})();`),   // each in its own function: two motions both declare top-level names such as ms
    runtime: fs.readFileSync(rt, 'utf8').trim(),
    // maps the slides draw (LAYOUT.maps/<name>.js, copied in by copyMaps): once each, before host-runtime.js registers them
    maps: fs.existsSync(inDeck(dir, 'maps')) ? fs.readdirSync(inDeck(dir, 'maps')).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(inDeck(dir, 'maps', f), 'utf8').trim()) : [],
    slides: parts.map(p => `<!-- ${LAYOUT.slides}/${p.file} -->\n${p.section}`).join('\n\n'),
  });
  return { html, parts, files };
}
/* Every build: one line per copy of a visual before conversion, until it is deleted (never counted as a problem). */
const oldCopies = dir => fs.readdirSync(inDeck(dir, 'slides')).filter(f => /\.visual(-\d+)?\.old\.txt$/.test(f))
  .map(f => `check: ${LAYOUT.slides}/${f}: the visual before conversion; redo any hand edits in ${LAYOUT.slides}/${f.replace(/\.old\.txt$/, '.js')}, then delete it`);
function build(dir, quiet) {
  if (path.resolve(dir).toLowerCase() === path.resolve(STARTER).toLowerCase()) stop(`${dir} is the starter deck itself, kept empty for copying. Copy the whole folder to decks/<name>/ with an ordinary folder copy, write "title" in its ${MAP_FILE}, then build the copy. Nothing was built`);
  refreshHost(dir);
  const { html, parts, files } = render(dir);
  writeText(inDeck(dir, 'page'), html);   // slide files and host copies checked out with CRLF come in beside LF text: one ending, unwritten when unchanged
  const problems = checkStatic(dir, parts);
  if (quiet) return problems;
  console.log(`Built ${inDeck(dir, 'page')}: ${files.length} slide${files.length === 1 ? '' : 's'}.`);
  if (problems.length) console.log(`\n${problems.length} to fix (file:line):\n${problems.map(p => '  ' + p).join('\n')}`);
  else console.log('Static checks: nothing to fix.');
  FRAME_WARN.forEach(w => console.log(`warning: ${w}`));
  const vw = visWarnings();
  if (vw) console.log(vw);
  const old = oldCopies(dir);
  if (old.length) console.log(`\n${old.join('\n')}`);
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
    const pc = I.pieceOf(id);
    walk(parse(pc ? (pc.has('slide.html') ? pc.read('slide.html') : pc.has('layout.html') ? pc.read('layout.html') : '') : I.copyOf(I.get(id)).html), n => {
      if (n.raw !== undefined) return false;
      const t = normText((n.children || []).filter(c => typeof c === 'string').join(' '));
      if (t.length >= 4 && /[a-z]{3}/i.test(t)) set.add(t);
    });
  } catch (e) { /* not in this library */ }
  return (SAMPLE_CACHE[id] = set);
}
function sampleWording(libFolder, text, more) {
  const ids = [...new Set([...text.matchAll(/data-(?:from|item|component)="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)).concat(more || []).filter(x => /^[A-Z]{2}-\d{2,}$/.test(x)))];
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
    const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8'), p = splitSlide(text, f);
    if (!p.section) return;
    let visual = null;
    const notes = [];
    walk(parse(p.section), n => {
      if (n.raw !== undefined) return false;
      const spot = attr(n, 'data-spot') || '', vf = attr(n, 'data-visual-file');
      let item = attr(n, 'data-item') || '';
      if (vf) { const v = visualOf(dir, unesc(vf), item); if (v && v.id) item = v.id; }   // a visual copied by hand: its id from its line 1
      if (/^(chart|table)(-\d+)?$/.test(spot) || VISUAL_KINDS.includes(typeOfId(item))) { visual = visual || spot || item; return false; }   // the visual's own words are not commentary
      if (/^(bullets|text)(-\d+)?$/.test(spot)) { notes.push(n); return false; }
    });
    if (!visual) return;
    const ids = slideIdsOf(dir, text);
    const samples = new Set(libFolder ? ids.flatMap(i => [...sampleTexts(libFolder, i)]) : []);
    const real = notes.some(n => {
      const lis = []; walk(n, x => { if (x.tag === 'li') { lis.push(x); return false; } });
      return (lis.length ? lis : [n]).some(x => { const raw = textOf(x).replace(/\s+/g, ' ').trim(); return raw && !/^WORD:/.test(raw) && !samples.has(normText(raw)); });
    });
    if (real) return;
    const at = (text.match(/data-spot="(bullets|text)/) || {}).index;
    out.push(notes.length
      ? `${LAYOUT.slides}/${f}${at !== undefined ? ':' + lineAt(text, at) : ''} commentary: the slide holds a ${VISUAL_KINDS.includes(typeOfId(visual)) ? 'chart, table or hero card' : visual.replace(/-\d+$/, '')} and its bullets and text spots are empty or still sample wording. Say what the reader should take from it there`
      : `${LAYOUT.slides}/${f} commentary: the slide holds a ${VISUAL_KINDS.includes(typeOfId(visual)) ? 'chart, table or hero card' : visual.replace(/-\d+$/, '')} and no bullets or text spot to say what it shows. Use a library slide with one, or add <p data-spot="text"> beside it`);
  });
  return out;
}
// A note, not a problem: headlines that hold no digit. Slides with no chart, table or figure of their own (a title, a section divider, a quote) are left out.
/* Warnings from the visuals' run checks (too many series or points: chart-scripts.md, section 9): shown, never counted. */
const VIS_WARN = [];
const visWarnings = () => { const w = [...new Set(VIS_WARN)]; return w.length ? `\n${w.length} visual warning${w.length === 1 ? '' : 's'} (information, not counted above):\n${w.map(x => '  ' + x).join('\n')}` : ''; };
function checkStatic(dir, parts) {
  VIS_WARN.length = 0;
  const out = [], ids = {}, libFolder = findLibrary(dir, null, true) || toolsFolder(dir), pinned = pinnedScripts(dir), named = new Set();
  const unlisted = unlistedSlides(dir), deckMap = readMap(dir) || {}, mapTitle = deckMap.title;
  unlisted.forEach(f => out.push(unlistedLine(f)));
  if (typeof mapTitle === 'string' && mapTitle.length > 30) out.push(`${MAP_FILE}: the title is ${mapTitle.length} characters; the bottom bar takes 30 at most`);
  if (typeof mapTitle === 'string' && (!mapTitle.trim() || STARTER_TITLE.test(mapTitle))) out.push(`${MAP_FILE}: the deck has no title yet ("${mapTitle}"): write it in "title", 30 characters at most (it shows in the bottom bar)`);
  purposeProblems(deckMap).forEach(x => out.push(x));
  mapPieceProblems(dir, deckMap, parts).forEach(x => out.push(x));
  lookProblems(dir, deckMap).forEach(x => out.push(x));
  parts.forEach(p => {
    const f = `${LAYOUT.slides}/${p.file}`;
    if (p.bad) { out.push(`${f}: ${p.bad}`); return; }
    (p.srcs || []).filter(u => !pinned || !pinned.includes(u)).forEach(u => out.push(`${f}: <script src="${u}"> is not loaded: ${pinned
      ? 'a slide loads only the pinned drawing-library files listed in the design library\'s support/item.js LIBRARIES (a new library: add its row there)'
      : 'no design library was found to check it against the pinned files in its support/item.js LIBRARIES'}`));
    const text = fs.readFileSync(inDeck(dir, 'slides', p.file), 'utf8');
    const id = (p.section.match(/<section\b[^>]*\bid="([^"]*)"/) || [])[1];
    const base = p.file.replace(/\.html$/, '');
    if (!id) out.push(`${f}: the <section> has no id: give it one, its file name: <section id="${base}" ...>`);
    else if (ids[id]) out.push(`${f}: id "${id}" is also used by ${LAYOUT.slides}/${ids[id]}: give each slide its own id; use its file name: <section id="${base}" ...>`); else ids[id] = p.file;
    const noteLines = (slideNoteRange(text) || { lines: new Set() }).lines;   // a note is not slide words
    text.split('\n').forEach((l, i) => {
      if (noteLines.has(i + 1)) return;
      if (/WORD/.test(l)) out.push(`${f}:${i + 1} to reword: ${l.trim().slice(0, 110)}`);
      else if (/\bMANUAL:/.test(l)) out.push(`${f}:${i + 1} ${l.trim().replace(/^<!--\s*|\s*-->$/g, '').slice(0, 200)}`);
      else if (/\bdata-sample\b/.test(l)) out.push(`${f}:${i + 1} sample values from the library: put a visual in this part by hand (a library chart, table or hero card's .visual.js copied to slides/<slide>.visual.js, its const file naming this deck's data; references/change-a-slide.md), then delete data-sample`);
      else if (SAMPLE.test(l) && !/application\/json|^\s*[{"]/.test(l)) out.push(`${f}:${i + 1} library sample text: ${l.trim().slice(0, 90)}`);
    });
    if (libFolder) sampleWording(libFolder, p.section, slideIdsOf(dir, text)).forEach(t => {
      const i = text.split('\n').findIndex(l => normText(l.replace(/<[^>]+>/g, ' ')).includes(t.slice(0, 40)));
      out.push(`${f}${i >= 0 ? ':' + (i + 1) : ''} still the library sample's wording: "${t.slice(0, 80)}${t.length > 80 ? '...' : ''}"`);
    });
    wordingProblems(f, text, p.section, libFolder).forEach(x => out.push(x));
    /* a slide with a visual or data for its words fills its figures from them: when they give no rows, they are what to fix */
    const from = /\bdata-visual-file="[^"]+"/.test(text) ? 'visual' : /<div\b[^>]*\bdata-words\b/.test(text) ? 'data for the words (<div data-words>)' : null;
    fillText(text).problems.forEach(q => out.push(`${f}:${q.line} figure: ${q.spot}: ${q.ph} left as written: ${from && /^the slide has no data/.test(q.why) ? `the slide's ${from} gives no rows yet, so there is nothing to fill it from: fix that first (its own line in this list)` : q.why}. ${ME} show "${dir}" ${id || p.file} lists the metrics`));
    /* each visual script the slide names: its sources, its header and the checks of running it on its rows (chart-scripts.md, section 9) */
    for (const m of text.matchAll(/<div\b[^>]*\bdata-visual-file="([^"]+)"[^>]*>/g)) {
      const name = unesc(m[1]), item = (m[0].match(/\bdata-item="([^"]*)"/) || [])[1] || '', v = visualOf(dir, name, item);
      named.add(name);
      if (!v) {
        const k = [...text.matchAll(/<div\b[^>]*\bdata-visual-file="([^"]+)"[^>]*>/g)].findIndex(x => x.index === m.index), mine = `${base}.visual${k > 0 ? '-' + (k + 1) : ''}.js`;
        out.push(`${f}:${lineAt(text, m.index)} data-visual-file "${name}": no such file in slides/. ${fs.existsSync(inDeck(dir, 'slides', mine)) && mine !== name
          ? `${LAYOUT.slides}/${mine} is there: write data-visual-file="${mine}"`
          : `Copy the visual there: a library chart, table or hero card (design-library/items/<type>/<id>-<name>.visual.js), a text box's text.visual.js, or a library slide's ${name}, saved as ${LAYOUT.slides}/${mine}; then write data-visual-file="${mine}"`}`);
        continue;
      }
      [...new Set(v.problems.concat(v.checks))].forEach(c => (/^warning: /.test(c) ? VIS_WARN : out).push(`${LAYOUT.slides}/${name} check: ${c}`));   // a warning (too many series or points) is information
      v.libOnly.forEach(b => out.push(`${LAYOUT.slides}/${name}:${b.from} library-only block "${b.name}": ${LIB_ONLY[b.name]}. Delete ${b.from === b.to ? `line ${b.from}` : `lines ${b.from} to ${b.to}`} (export const ${b.name} ...)`));
      v.header.maps.filter(n => !fs.existsSync(inDeck(dir, 'maps', `${n}.js`))).forEach(n => out.push(`${LAYOUT.slides}/${name}: its "// maps:" line names the map "${n}", which is not in the deck: copy design-library/support/maps/${n}.js (and ${n}-LICENSE.txt) to ${LAYOUT.maps}/`));
    }
    for (const m of text.matchAll(/<div\b[^>]*\bdata-words\b[^>]*>/g)) {   // data for the words: its file and columns
      const file = unesc((m[0].match(/\bdata-file="([^"]*)"/) || [])[1] || ''), at = `${f}:${lineAt(text, m.index)}`;
      if (!file) { out.push(`${at} data for the words names no data-file: write data-file="data/<table>.csv" in its <div data-words>`); continue; }
      const r = sourceRows(dir, file);
      if (r.error) { out.push(`${at} data for the words: ${r.error}`); continue; }
      const cols = tools(dir).columnsOf(r.rows), want = wordsCols(unesc((m[0].match(/\bdata-columns="([^"]*)"/) || [])[1] || ''));
      if (/\bdata-columns=/.test(m[0]) && !want.value.length) out.push(`${at} data for the words names no value columns: write data-columns="label=<text column>; value=<column>,<column>" in its <div data-words>, or delete data-columns to use every column (${file}'s columns: ${cols.join(', ')})`);
      [want.label].concat(want.value).filter(Boolean).filter(c => !cols.includes(c)).forEach(c => out.push(`${at} data for the words: column "${c}" is not in ${file} (its columns: ${cols.join(', ')})`));
    }
    for (const m of text.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {   // a slide's own static sample chart
      const at = lineAt(text, m.index);
      let o;
      try { o = JSON.parse(m[1]); } catch (e) { out.push(`${f}:${at} chart JSON is not valid: ${e.message}`); continue; }
      if (SAMPLE.test(m[1])) out.push(`${f}:${at} chart still holds library sample labels (Group A, Measure A ...)`);
      checkChart(o).forEach(w => out.push(`${f}:${at} ${w}`));
    }
    let still = p.section;   // an animation's own buttons belong to it; everything else on a slide is fixed
    for (const m of [...p.section.matchAll(/<div\b(?=[^>]*\bdata-trigger="manual")[^>]*\bdata-item="[^"]*"[^>]*>/g)].reverse()) { const e = elementEnd(p.section, m.index); if (e !== -1) still = still.slice(0, m.index) + still.slice(e); }
    still = still.replace(/<script type="text\/x-visual">[\s\S]*?<\/script>/g, '');   // a visual's script is not slide markup
    for (const m of still.matchAll(/<(select|input|button|details|iframe|textarea)\b/g)) out.push(`${f}:${lineAt(text, text.indexOf(m[0]))} <${m[1]}> on a slide: a slide shows one fixed cut, no controls`);
    const h = p.section.match(/data-spot="headline"[^>]*>([\s\S]*?)<\/h[12]>/);
    if (h && h[1].replace(/<[^>]+>/g, '').trim().length > 120) out.push(`${f}: headline over 2 lines (120 characters)`);
  });
  fs.readdirSync(inDeck(dir, 'slides')).filter(x => /\.visual(-\d+)?\.js$/.test(x) && !named.has(x) && !unlisted.some(f => x.startsWith(f.replace(/\.html$/, '.visual'))))
    .forEach(x => out.push(`${LAYOUT.slides}/${x}: no slide names it (data-visual-file): put it in a slide's spot, or delete it`));
  fs.readdirSync(inDeck(dir, 'slides')).filter(x => /\.css$/i.test(x) && !fs.existsSync(inDeck(dir, 'slides', x.replace(/\.css$/i, '.html'))))
    .forEach(x => out.push(`${LAYOUT.slides}/${x}: no slide ${x.replace(/\.css$/i, '.html')} beside it, so no slide uses it: a slide's own styles are ${LAYOUT.slides}/<slide name>.css. Rename it, or delete it`));
  noteProblems(dir, parts, out);
  return out;
}
/* ---------------------------------------------------------------- what a slide is for, and the deck's look files */
/* The map's "purpose": { "<slide>": "<what the slide is for, in a sentence>" }, slides as "slides" names them. list prints it; the built
   deck never shows it. A purpose naming a slide "slides" does not list is a problem; a listed slide with none is a warning. */
const purposeOf = map => (isObjMap(map && map.purpose) ? map.purpose : {});
function purposeProblems(map) {
  if (!map || map.purpose === undefined) return [];
  if (!isObjMap(map.purpose)) return [`${MAP_FILE}: "purpose" is { "<slide>": "<what the slide is for, in a sentence>" }, slides as "slides" names them`];
  const names = map.slides || [], out = [];
  Object.entries(map.purpose).forEach(([k, v]) => {
    if (!names.includes(k)) out.push(`${MAP_FILE}: "purpose" names the slide "${k}", which "slides" does not list (its slides: ${names.join(', ') || 'none'}). Fix the name, or delete the line`);
    else if (typeof v !== 'string') out.push(`${MAP_FILE}: the purpose of "${k}" is one sentence in quotes`);
  });
  return out;
}
const noPurpose = (dir, files) => { const p = purposeOf(readMap(dir)); return files.map(f => f.replace(/\.html$/, '')).filter(n => typeof p[n] !== 'string' || !p[n].trim()); };
/* Slides with no note at all: none in the slide file (<!-- note: ... --> before <section>) and none in any visual it names ("// note:"). */
function noNote(dir, files) {
  return files.filter(f => {
    let t; try { t = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8'); } catch (e) { return false; }
    if (slideNoteRange(t)) return false;
    return !namedVisuals(dir, f).some(v => { try { return !!visualNote(fs.readFileSync(inDeck(dir, 'slides', v), 'utf8')); } catch (e) { return false; } });
  });
}
const lineOneId = f => { try { return (fs.readFileSync(f, 'utf8').match(/^\s*(?:\/\*|\/\/)\s*([A-Z]{2}-\d{2,})\s+(\S+?),? /) || []).slice(1, 3); } catch (e) { return []; } };
/* Look files and map lines that a hand copy can leave out of step: a font set, card frame, motion or effect file in the deck that the
   map uses nowhere; a card_frames line naming no slide; a visual whose own "// frames:" line leaves out its slide's frame. */
function mapPieceProblems(dir, map, parts) {
  const out = [], names = map.slides || [], sup = inDeck(dir, 'support'), same = (a, b) => path.resolve(dir, a).toLowerCase() === path.resolve(dir, b).toLowerCase();
  if (fs.existsSync(inDeck(dir, 'fonts')) && !(typeof map.fonts === 'string' && same(map.fonts, LAYOUT.fonts)))
    out.push(`${LAYOUT.fonts} is in the deck but ${MAP_FILE} has no "fonts" line naming it, so the deck does not use it: add "fonts": "${LAYOUT.fonts}", or delete the file`);
  const frames = [map.card_frame].concat(Object.values(isObjMap(map.card_frames) ? map.card_frames : {})).filter(x => typeof x === 'string' && x !== 'standard');
  (fs.existsSync(sup) ? fs.readdirSync(sup) : []).filter(x => /^card-frame.*\.css$/i.test(x) && !frames.some(fr => same(fr, `${LAYOUT.support}/${x}`)))
    .forEach(x => out.push(`${LAYOUT.support}/${x} is in the deck but ${MAP_FILE} names it nowhere, so no card uses it: add "card_frame": "${LAYOUT.support}/${x}" (every hero card and table), or "card_frames": { "<slide>": "${LAYOUT.support}/${x}" } (one slide); or delete the file`));
  const ids = {};
  parts.forEach(p => { ids[p.file.replace(/\.html$/, '')] = (p.section.match(/<section\b[^>]*\bid="([^"]*)"/) || [])[1] || ''; });
  const cf = isObjMap(map.card_frames) ? map.card_frames : {};
  Object.keys(cf).filter(k => !names.includes(k) && !Object.values(ids).includes(k)).forEach(k => out.push(`${MAP_FILE}: "card_frames" names the slide "${k}", which the deck does not have (its slides: ${names.join(', ') || 'none'}). Fix the name, or delete the line`));
  parts.forEach(p => {
    const name = p.file.replace(/\.html$/, ''), id = ids[name], own = cf[name] !== undefined ? cf[name] : cf[id];
    if (own === 'standard') return;
    const file = typeof own === 'string' ? own : map.card_frame;
    if (typeof file !== 'string' || !fs.existsSync(path.join(dir, file))) return;
    const frame = frameName(path.join(dir, file));
    if (!frame) return;
    namedVisuals(dir, p.file).forEach(vn => {
      const v = visualOf(dir, vn);
      if (v && v.frames && !v.frames.includes(frame)) out.push(`${LAYOUT.slides}/${vn}: its "// frames:" line says it suits ${v.frames.map(x => `"${x}"`).join(', ')}, not the card frame "${frame}" (${file}): add "card_frames": { "${name}": "standard" } to ${MAP_FILE} so this slide shows the standard card, or choose a frame it suits`);
    });
  });
  const mo = isObjMap(map.motion) ? map.motion : {}, kinds = new Set(Object.values(mo).map(v => (typeof v === 'string' ? v : v && v.kind)).filter(Boolean));
  const fxUsed = new Set([map.transition].concat(Object.values(isObjMap(map.transitions) ? map.transitions : {})).filter(x => typeof x === 'string'));
  if (isObjMap(map.builds) && Object.values(map.builds).some(v => Array.isArray(v) && v.length)) fxUsed.add(BUILD_FX);
  const md = inDeck(dir, 'motion');
  (fs.existsSync(md) ? fs.readdirSync(md) : []).forEach(x => {
    const at = `${LAYOUT.motion}/${x}`, n = x.replace(/\.(js|css)$/i, ''), [lid, lname] = lineOneId(path.join(md, x)), nm = lname || n;
    const say = (why, fix) => out.push(`${at} is in the deck but ${MAP_FILE} ${why}. ${lname && lname !== n ? `It is the library's ${lid} ${lname}: name it ${lname}${path.extname(x)}, then ${fix}` : fix.replace(/^./, c => c.toUpperCase())}; or delete the file`);
    if (/\.js$/i.test(x) && !kinds.has(n)) say('has no "motion" line using it, so it never plays', `add "motion": { "<slide>": "${nm}" } (or "<slide>.<spot>" for one box)`);
    if (/\.css$/i.test(x) && !fxUsed.has(n)) say('uses it nowhere', nm === BUILD_FX ? 'add "builds": { "<slide>": ["<part>", "<part>"] } (the slide\'s parts that appear one click each, in order)'
      : `add "transitions": { "<slide>": "${nm}" } (one slide), or "transition": "${nm}" (every slide)`);
  });
  return out;
}
/* The theme's own font and the font licences, against the library (when found): a theme whose library folder has theme-fonts.css
   needs it in the deck; a theme-fonts.css left from another theme is named; each licence (.txt) of the theme's font or of the font set
   sits in support/ beside them. */
function lookProblems(dir, map) {
  const out = [], themeFile = path.join(dir, typeof map.theme === 'string' ? map.theme : LAYOUT.theme), tf = inDeck(dir, 'themeFonts');
  const [tid] = lineOneId(themeFile), [fid] = fs.existsSync(tf) ? lineOneId(tf) : [];
  let I = null;
  try { if (findLibrary(dir, null, true)) I = lib(dir); } catch (e) { I = null; }
  const piece = id => { try { return I && id ? I.pieceOf(id) : null; } catch (e) { return null; } };
  const tp = piece(tid), where = p => `design-library/${(p.folderRel || path.relative(I.folder, p.dir)).split(path.sep).join('/')}`;
  if (fid && tid && fid !== tid) out.push(`${LAYOUT.themeFonts} is the font of ${fid}, but the theme (${rel(dir, themeFile)}) is ${tid}: ${tp && tp.has('theme-fonts.css') ? `replace it with ${where(tp)}/theme-fonts.css` : `delete it${tp ? ` (${tid} has no font of its own)` : ''}`}`);
  if (tp && tp.has('theme-fonts.css') && !fs.existsSync(tf)) out.push(`${rel(dir, themeFile)} is ${tid}, whose font is in its own theme-fonts.css: copy ${where(tp)}/theme-fonts.css to ${LAYOUT.themeFonts}`);
  const licences = (p, what) => (p ? p.names.filter(n => /\.txt$/i.test(n)) : []).filter(n => !fs.existsSync(inDeck(dir, 'support', n)))
    .forEach(n => out.push(`${what} needs its font licence beside it: copy ${where(p)}/${n} to ${LAYOUT.support}/${n}`));
  if (tp && tp.has('theme-fonts.css')) licences(tp, `${rel(dir, themeFile)} (${tid})`);
  if (typeof map.fonts === 'string' && fs.existsSync(path.join(dir, map.fonts))) { const [sid] = lineOneId(path.join(dir, map.fonts)), sp = piece(sid); if (sp && sp.h.type === 'font-set') licences(sp, `${map.fonts} (${sid})`); }
  return out;
}
/* ---------------------------------------------------------------- data: the sources a visual script or the words name */
/* The project folder a source is named from (chart-scripts.md, section 2): two folders above a deck in decks/<d>/, else the deck's own folder. */
const projectRoot = dir => (path.basename(path.dirname(dir)).toLowerCase() === 'decks' ? path.dirname(path.dirname(dir)) : dir);
const CSV_ONLY = src => `${src}: a deck reads a .csv or .json table. Write it as CSV in the Python script that makes it (df.to_csv("${src.replace(/\.\w+$/, '.csv')}", index=False)) and name that file`;
const SOURCES = new Map(), VISUALS = new Map();
function freshData() { SOURCES.clear(); VISUALS.clear(); }   // one read per source and per visual, each build
function sourceRows(dir, src) {
  const key = `${dir}|${src}`;
  if (!SOURCES.has(key)) SOURCES.set(key, readSource(dir, src));
  return SOURCES.get(key);
}
/* A source as a header or data-words names it: { rows } or { error }. A source the deck can never read (not .csv or .json,
   over 10,000 rows) stops: a visual reads a prepared, chart-ready table. */
function readSource(dir, src) {
  const root = projectRoot(dir), I = tools(dir);
  if (typeof src !== 'string' || !src.trim()) return { error: 'no source named (const file = "data/<table>.csv";)' };
  let rows;
  if (src.includes('::')) {
    const [f, an, tb] = src.split('::').map(s => s.trim());
    if (!f || !an) return { error: `${src}: a report table is "reports/<report>::<section>::<table>", named from the project folder` };
    const folder = path.resolve(root, f);
    if (!fs.existsSync(path.join(folder, 'run.py'))) return { error: `${src}: no report (run.py) in ${folder}` };
    const r = runReport(folder, an, tb);
    if (r.error) return { error: `${src}: ${r.error}` };
    rows = r.rows;
    if (rows.length > I.ROW_LIMIT) stop(`${src} has ${rows.length.toLocaleString('en-US')} rows; a visual reads a prepared table: aggregate it in Python`);
    return { rows };
  }
  if (src === 'sample') return { error: 'const file is "sample", the library\'s own made-up rows: name this deck\'s data there (const file = "data/<table>.csv"; or a "reports/<report>::<section>::<table>"), then the columns and format below it' };
  if (!/\.\w+$/.test(src)) return { error: `"${src}" is not a source a deck reads: a data file (.csv, .json) or a report table ("reports/<report>::<section>::<table>"), named from the project folder` };
  if (!/\.(csv|json)$/i.test(src)) stop(CSV_ONLY(src));
  const file = path.resolve(root, src);
  if (!fs.existsSync(file)) return { error: `${src} not found (read from the project folder, ${root})` };
  try { rows = I.loadRows(file, src); } catch (e) { if (/ rows; /.test(e.message)) stop(e.message); return { error: `${src}: ${e.message}` }; }
  return { rows };
}
function runReport(folder, analytic, table) {
  const go = a => {
    const cmd = ['run.py', 'data', a, ...(table ? [table] : []), '--json'];
    let r = spawnSync('python', cmd, { cwd: folder, encoding: 'utf8' });
    if (r.error) r = spawnSync('python3', cmd, { cwd: folder, encoding: 'utf8' });
    const s = r.stdout || '', at = Math.min(...['[', '{'].map(c => { const i = s.indexOf(c); return i === -1 ? 1e9 : i; }));
    try { r.rows = at < 1e9 ? JSON.parse(s.slice(at)) : null; } catch (e) { r.rows = null; }
    if (table === 'metrics' && r.rows && typeof r.rows === 'object' && !Array.isArray(r.rows)) r.rows = [r.rows];   // a section's metrics: one row, a column per metric
    return r;
  };
  let r = go(analytic);
  if ((r.status || !Array.isArray(r.rows)) && /^s\d+_/.test(analytic)) r = go(analytic.replace(/^s\d+_/, ''));
  if (r.status || !Array.isArray(r.rows)) {
    const said = ((r.stderr || '') + (r.stdout || '')).trim().split(/\r?\n/).filter(l => /STOP|Error|It has/i.test(l)).slice(-2).join(' / ');
    return { error: `python run.py data ${analytic}${table ? ' ' + table : ''} failed in ${folder}: ${said || 'no rows'}` };
  }
  return { rows: r.rows.map(x => { const o = {}; Object.keys(x).forEach(k => { o[k] = x[k] === '' || x[k] === undefined ? null : x[k]; }); return o; }) };
}
/* ---- the old form's data-shape, read only by convert (does the slide's reshaping change the rows?) ---- */
function parseShape(s) {
  if (!s) return null;
  const o = {};
  s.split(';').map(x => x.trim()).filter(Boolean).forEach(x => { const [k, v] = x.split('='); o[k.trim()] = v === undefined ? true : v.trim(); });
  return o.by || o.top || o.order ? o : null;
}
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
const toNumber = v => (typeof v === 'number' ? v : Number(String(v).replace(/[^0-9.\-]/g, '')));
/* ---- number formats of the words' placeholders ($short, short, $0, 0, $, , , %, none; a decimal count after it) ---- */
const WHOLE = f => f === '$0' || f === '0';
const fmtBase = f => String(f).replace(/\.[0-3]$/, '');
const fmtValid = f => f === 'none' || /^none\.[0-3]$/.test(f) || !!FORMATS[fmtBase(f)];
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
/* the words' own default format for a column of data-words (none is written in the slide) */
function guessFormat(col, rows) {
  const vs = rows.map(r => r[col]).filter(v => typeof v === 'number');
  if (/paid|cost|amount|revenue|spend|premium|price|dollar|billed|allowed|charge/i.test(col)) return vs.some(v => Math.abs(v) >= 10000) ? '$short' : '$0';
  if (/rate|share|pct|percent|ratio/i.test(col)) return '%';
  return vs.some(v => Math.abs(v) >= 10000) ? 'short' : vs.some(v => Math.abs(v) >= 100) ? '0' : ',';
}
/* A visual's number format (chart-scripts.md, section 3) as the words' placeholder format, the figure the words show without one. */
function wordsFormat(spec) {
  const s = String(spec || '').replace(/^\+/, ''), pct = /^\.(\d)%$/.exec(s), dec = /^(\$short|short|\$,|,)\.([0-3])$/.exec(s);
  if (pct) return `%.${Math.min(3, +pct[1])}`;
  if (dec) return `${dec[1]}.${dec[2]}`;   // fixed decimals: "$short.1" stays "$short.1", ",.2" stays ",.2"
  return { '$short': '$short', short: 'short', '$,': '$0', ',': ',', '$cents': '$,.2' }[s] || 'none';
}
/* An old data-format ("$short; trend_pct=%.1") part as a visual's number format; null for none. */
function visualFormat(old) {
  const m = /^(.*?)(?:\.([0-3]))?$/.exec(String(old || '').trim()), base = m[1], dec = m[2];
  if (base === '%') return `.${dec === undefined ? 1 : dec}%`;
  return { '$short': '$short', short: 'short', '$0': '$,', '0': ',', '$,': '$cents', ',': ',' }[base] || null;
}

/* ---------------------------------------------------------------- visual scripts on the slides */
function deckTheme(dir) {
  try {
    const tf = themePath(dir, readMap(dir));
    const text = fs.existsSync(tf) ? fs.readFileSync(tf, 'utf8') : fs.readFileSync(inDeck(dir, 'styles'), 'utf8');   // an old-form deck keeps its THEME block in styles.css
    const m = (text.split('\n')[0].match(/\b(TH-\d{2,})\b/)) || text.match(/THEME:START (TH-\d{2,})/);
    return tools(dir).themeTokens(m ? m[1] : undefined);
  } catch (e) { return { series: [] }; }
}
/* The sample wording of a library item the checks look for in a copy: its sample rows' text. */
function sampleOf(I, id) {
  try {
    const pc = I.pieceOf(id);
    if (!pc) return I.sampleTexts(I.get(id));
    const out = new Set();   // a folder item: the text in its sample rows, and the sample words in its scripts
    Object.values((pc.sample && pc.sample.rows) || {}).forEach(b => ((b && b.sample) || []).forEach(r => Object.values(r || {}).forEach(x => { if (typeof x === 'string' && x.trim().length >= 4 && /[a-z]{2}/i.test(x)) out.add(x.trim()); })));
    pc.visuals.forEach(v => {
      const body = v.text.split('\n').slice(I.CORE.header(v.text).lines).join('\n');
      [/<h[1-4][^>]*>([^<$]*)/g, /class="cap"[^>]*>([^<$]*)/g, /\b(?:name|text):\s*"([^"]*)"/g].forEach(re => { for (const m of body.matchAll(re)) { const t = m[1].replace(/\s+/g, ' ').trim(); if (t.length >= 4 && /[a-z]{2}/i.test(t) && /\s/.test(t)) out.add(t); } });
      if (pc.kind === 'text' && v.own) I.CORE.stringsOf(body).forEach(x => x.text.replace(/<[^>]*>/g, '|').split('|').forEach(q => { const t = q.replace(/\s+/g, ' ').trim(); if (t.split(' ').length >= 3 && /[a-z]{2}/i.test(t)) out.add(t); }));
    });
    return [...out];
  } catch (e) { return []; }
}
/* Blocks a library visual file carries for the library's own page, never for a deck: a plain copy brings them, add leaves them out.
   checkStatic counts each one left in a deck's visual, saying what it is and which lines to delete. */
const LIB_ONLY = {
  sample: 'the library\'s made-up sample rows, not this deck\'s data',
  notesText: 'the library page\'s notes on the item',
  basisLine: 'the library page\'s basis line (the slide\'s footnote says what the data is)',
  keyHtml: 'the key the library page shows under the chart; a slide does not show it (say what the marks mean in the slide\'s words)',
  wrapHtml: 'the library page\'s heading and frame round the chart (the slide has its own)',
};
/* The script's "export const <name> = ..." blocks: [{ name, from, to }] (1-based lines). A block ends on its own line, or on a line
   that is only `; ]; }; or ; (as the library writes them). */
function exportBlocks(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^export const (\w+)\s*=/.exec(lines[i]);
    if (!m) continue;
    let j = i;
    if (!/;\s*$/.test(lines[i])) { j = i + 1; while (j < lines.length && !/^(`|\]|\})?;\s*$/.test(lines[j])) j++; }
    j = Math.min(j, lines.length - 1);
    out.push({ name: m[1], from: i + 1, to: j + 1 });
    i = j;
  }
  return out;
}
const blankBlocks = (text, blocks) => { if (!blocks.length) return text; const lines = String(text).replace(/\r\n/g, '\n').split('\n'); blocks.forEach(b => { for (let i = b.from - 1; i < b.to; i++) lines[i] = ''; }); return lines.join('\n'); };
/* The card frames a visual suits, from its own "// frames:" line (a hero card or table copied from the library keeps it): a list of
   frame names, or null for any (no line, or "any"). */
function framesOf(text) {
  const l = String(text).replace(/\r\n/g, '\n').split('\n').find(x => /^\/\/\s*frames:/.test(x.trim()));
  if (!l) return null;
  const v = l.trim().replace(/^\/\/\s*frames:\s*/, '').trim();
  return !v || /^any\b/i.test(v) ? null : v.split(/[;,]/).map(x => x.trim()).filter(Boolean);
}
/* The library ids a slide file comes from: its section's data-from (written by the add command of before) or data-component (a library slide copied by
   hand keeps it), its line-1 comment ("<!-- LV-05 ..., copied from the design library"), and each visual's own id (its line 1, else
   the box's data-item). The sample-wording checks read the library's words for these. */
function slideIdsOf(dir, text) {
  const ids = [], sec = (text.match(/<section\b[^>]*>/) || [''])[0];
  ['data-from', 'data-component'].forEach(k => { const v = attrOf(sec, k); if (v) ids.push(...v.split(/\s+/)); });
  const one = text.match(/^\s*<!--\s*([A-Z]{2}-\d{2,})\s+\S+, copied from the design library/);
  if (one) ids.push(one[1]);
  for (const m of text.matchAll(/<div\b[^>]*\bdata-visual-file="([^"]+)"[^>]*>/g)) { const di = attrOf(m[0], 'data-item') || '', v = visualOf(dir, unesc(m[1]), di); ids.push((v && v.id) || di); }
  return [...new Set(ids.filter(x => /^[A-Z]{2}-\d{2,}$/.test(x || '')))];
}
/* A slide's visual script, slides/<name>: { name, text, header, files (rows by source), run, problems (sources), checks (static
   and run, chart-scripts.md section 9) }; null when the file is missing. Run in Node with the deck's theme. */
function visualOf(dir, name, itemId) {
  const p = inDeck(dir, 'slides', name);
  if (VISUALS.has(p)) return VISUALS.get(p);
  let v = null;
  if (fs.existsSync(p)) {
    const I = tools(dir), text = fs.readFileSync(p, 'utf8'), header = I.CORE.header(text), files = {}, problems = [];
    header.files.forEach(src => { const r = sourceRows(dir, src); if (r.error) problems.push(r.error); else files[src] = r.rows; });
    /* the library item: line 1 of the visual ("// CT-34 plain-bars, copied from the design library. ..."), else the box's data-item */
    const id = (String(header.from || '').match(/^[A-Z]{2}-\d{2,}$|^[A-Z]{2}-\d{2,}(?= )/) || [])[0] || (/^[A-Z]{2}-\d{2,}$/.test(itemId || '') ? itemId : null);
    const opts = { words: I.sampleWords(), samples: id ? sampleOf(findLibrary(dir, null, true) ? lib(dir) : I, id) : [] };   // the sample wording is the library's, read when it is found
    /* the checks read the script with its styles and its library-only blocks blanked (same lines): styles hold no figures, and a
       library-only block is named once, as itself (checkStatic) */
    const blocks = exportBlocks(text), lintText = blankBlocks(text, blocks.filter(b => b.name === 'css' || LIB_ONLY[b.name]));
    let run = null, checks;
    if (Array.isArray(files[header.file])) { run = I.CORE.run(lintText, files, deckTheme(dir), opts); checks = run.checks; }
    else checks = I.CORE.lint(lintText, files, opts);
    v = { name, text, header, files, run, problems, checks, id, libOnly: blocks.filter(b => LIB_ONLY[b.name]), frames: framesOf(text) };
  }
  VISUALS.set(p, v);
  return v;
}
/* The box the runtime draws (chart-scripts.md, section 4, "Deck"): the script and the rows of every source its header names. A
   table or hero card (the script returns HTML) has no chart class. */
function visualBox(dir, name, itemId) {
  const v = visualOf(dir, name, itemId);
  if (!v || v.header.file == null) return `\n<div data-visual data-visual-file="${escA(name)}"></div>\n`;   // nothing to draw: checkStatic names the missing file, or the MANUAL line of a box given no data
  const kind = v.run && !v.run.error ? tools(dir).CORE.kindOf(v.run.out) : /^(TB|HC)-/.test(v.id || itemId || '') ? 'html' : 'option';
  const rows = {};
  v.header.files.forEach(f => { if (v.files[f]) rows[f] = v.files[f]; });
  return `\n<div${kind === 'html' ? '' : ' class="chart"'} data-visual data-visual-file="${escA(name)}">\n<script type="text/x-visual">\n${v.text.replace(/\r\n/g, '\n').replace(/<\/script/gi, '<\\/script').replace(/\n?$/, '\n')}</script>\n` +
    `<script type="application/json" data-rows>${JSON.stringify(rows).replace(/</g, '\\u003c')}</script>\n</div>\n`;
}
/* A slide's text with each spot that names a visual (data-visual-file) holding its box. */
function withVisuals(dir, text) {
  let out = text;
  for (const m of [...text.matchAll(/<div\b[^>]*\bdata-visual-file="([^"]+)"[^>]*>/g)].reverse()) {
    const end = elementEnd(out, m.index);
    if (end === -1) continue;
    const item = (m[0].match(/\bdata-item="([^"]*)"/) || [])[1] || '';
    out = out.slice(0, m.index + m[0].length) + visualBox(dir, unesc(m[1]), item) + out.slice(end - 6);
  }
  return out;
}
/* data-columns of data for the words: "label=month; value=paid,count" as { label, value: [...] } */
function wordsCols(s) {
  const out = { label: null, value: [] };
  String(s || '').split(';').map(x => x.trim()).filter(Boolean).forEach(x => {
    const at = x.indexOf('='), k = x.slice(0, at).trim(), v = x.slice(at + 1).split(',').map(c => c.trim()).filter(Boolean);
    if (k === 'label') out.label = v[0] || null; else if (k === 'value') out.value = v;
  });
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
const METRICS = ['largest', 'largest_label', 'smallest', 'smallest_label', 'latest', 'latest_label', 'first', 'first_label', 'total', 'average',
  'change', 'change_pct', 'change_last', 'change_last_pct', 'count', 'row', 'diff', 'diff_pct'];
const ROW_METRICS = { row: 1, diff: 2, diff_pct: 2 };   // metrics that name rows, and how many
/* a format: an optional sign part (+ shows the sign, abs drops it), an optional number format, an optional decimal count (.0 to .3) */
const FORMAT_RE = /^(\+|abs)?(\$short|short|\$0|0|\$,|,|%|none)?(?:\.([0-3]))?$/;
const FORMAT_HELP = 'one of $short short $0 0 $, "," % none, after + (shows the sign) or abs (drops it) if wanted, then .1 .2 or .3 for that many decimals if wanted';
/* a row label as a placeholder writes it: in double quotes when it holds a space, a comma, a bracket or a quote mark; null when it cannot be written */
const labelArg = l => { const t = esc(String(l)); if (!t || /["{}\n]/.test(t)) return null; return /[\s\[\],]/.test(t) ? `"${t}"` : t; };
const labelArgs = s => [...String(s).matchAll(new RegExp(LABEL_SRC, 'g'))].map(m => unesc(m[0].replace(/^"|"$/g, '')).trim());
/* The slide's own data, in the order it sits in the file (chart-scripts.md, section 11): for each visual, from its header and its
   rows, one series per numeric column const (in header order), labelled by its first text column const; then data for the words
   (<div data-words data-file data-columns>): one series per value column, a text one as text. key: how a placeholder names it. A
   series whose number format is a % (a fraction, 0.052) holds percents (5.2), as the placeholders' % format reads them. */
function slideSeries(section) {
  const out = [], dir = DECK;
  if (!dir) return out;
  const keyOf = raw => { let k = String(raw).trim(); if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) k = k.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); return k && /^\d/.test(k) ? '_' + k : k; };
  const add = (raw, kind, fmt, item, pairs, words) => {
    let k = keyOf(raw); if (!k || !pairs.length) return;
    const base = k; let i = 2;
    if (words && out.some(x => x.key === k)) k = `${base}_words`;   // the words' own copy of a column a visual on the slide also shows
    while (out.some(x => x.key === k)) k = `${base}_${i++}`;
    out.push({ key: k, col: String(raw), display: pretty(raw), kind, item, fmt: fmtValid(fmt) ? fmt : 'none', values: pairs.map(p => p[1]), labels: pairs.map(p => p[0]), words: !!words });
  };
  const isText = (rows, c) => rows.some(r => r && typeof r[c] === 'string' && r[c] !== '');
  const isNum = (rows, c) => rows.some(r => r && typeof r[c] === 'number') && rows.every(r => !r || r[c] == null || typeof r[c] === 'number');
  const pairsOf = (rows, label, c, pct) => rows.filter(r => r && typeof r[c] === 'number' && isFinite(r[c])).map(r => [label ? r[label] : null, pct ? r[c] * 100 : r[c]]);
  walk(parse(section), n => {
    if (n.raw !== undefined) return false;
    const vf = attr(n, 'data-visual-file'), item = attr(n, 'data-item') || '';
    if (vf !== null) {
      const v = visualOf(dir, unesc(vf), item), hd = v && v.header, rows = v && v.files[hd.file];
      if (!Array.isArray(rows)) return false;
      const cols = Object.keys(hd.columns).flatMap(k => [].concat(hd.columns[k] == null ? [] : hd.columns[k]).map(col => ({ slot: k, col }))).filter(x => typeof x.col === 'string');
      const label = (cols.find(x => isText(rows, x.col)) || {}).col, seen = new Set();
      cols.filter(x => !seen.has(x.col) && isNum(rows, x.col)).forEach(x => {
        seen.add(x.col);
        const spec = tools(dir).CORE.specFor(hd.formats[x.slot === 'value' ? 'format' : `${x.slot}_format`], x.col);   // a map: this column's spec
        add(x.col, 'data', wordsFormat(spec), item, pairsOf(rows, label, x.col, /%$/.test(String(spec || ''))), false);
      });
      return false;
    }
    if (attr(n, 'data-words') !== null) {
      const file = unesc(attr(n, 'data-file') || ''), r = file ? sourceRows(dir, file) : { error: 'no file' };
      if (r.error) return false;
      const rows = r.rows;
      let want = wordsCols(unesc(attr(n, 'data-columns') || ''));
      if (attr(n, 'data-columns') === null) {   // no data-columns (written by hand): the first text column names the rows, every other column is a figure
        const cols = tools(dir).columnsOf(rows), lab = cols.find(c => rows.slice(0, 200).some(x => x && typeof x[c] === 'string' && x[c] !== '')) || null;
        want = { label: lab, value: cols.filter(c => c !== lab) };
      }
      const label = want.label && rows.some(x => x && want.label in x) ? want.label : null;
      want.value.forEach(c => {
        if (isNum(rows, c)) {
          const g = wordsGuess(c, rows), pct = fmtBase(g) === '%' && rows.every(x => !x || typeof x[c] !== 'number' || Math.abs(x[c]) <= 1.5);
          add(c, 'data', g, item, pairsOf(rows, label, c, pct), true);
        } else if (isText(rows, c)) add(c, 'text', 'none', item, rows.filter(x => x && typeof x[c] === 'string' && x[c] !== '').map(x => [label ? x[label] : null, x[c]]), true);
      });
      return false;
    }
  });
  return out;
}
/* the words' default format for a column: guessed from its name and values, decimals kept in view */
const wordsGuess = (c, rows) => { const g = guessFormat(c, rows); return WHOLE(g) && rows.some(r => r && typeof r[c] === 'number' && !Number.isInteger(r[c])) ? (g === '$0' ? '$,' : ',') : g; };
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
  if (!series.length) return { why: 'the slide has no data (a visual, or data for its words) to fill it from. To give its words data, write one hidden line in the slide, before </section>: <div data-words data-file="data/<table>.csv" hidden></div> (its first text column names the rows, every other column is a figure; data-columns="label=<column>; value=<column>,<column>" picks them)' };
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
    const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8');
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
            out.push(`${LAYOUT.slides}/${f}:${lineAt(text, s.innerStart + at + m.index)} typed figure: ${s.name}: "${m[0].trim()}" is in the slide's data: write {${c.ph}${spec ? ':' + spec : ''}}`);
            break;
          }
        }
      });
    });
  });
  return out;
}
/* File names and paths in a slide's words: a slide names no files ("Comes from claims data, ..."). */
const FILE_RE = /(?:[\w.-]+[\\/])*[\w-]+\.(?:csv|xlsx|xls|parquet|json|py|sql|md|html?|txt|ipynb)\b/gi;
function fileNameWarnings(dir, files) {
  const out = [];
  files.forEach(f => {
    const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8');
    outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name))).forEach(s => {
      const inner = text.slice(s.innerStart, s.innerEnd);
      if (/\bdata-(item|slot|rows)\b/.test(inner)) return;
      let pos = 0;
      inner.split(MARKUP).forEach(part => {
        const at = pos; pos += part.length;
        if (part.startsWith('<')) return;
        for (const m of part.matchAll(FILE_RE)) out.push(`${LAYOUT.slides}/${f}:${lineAt(text, s.innerStart + at + m.index)} file name: ${s.name}: "${m[0]}": a slide names no files; say what the data is in words`);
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
    const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8');
    outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && /^(headline|title|text(-\d+)?|bullets(-\d+)?|footnote)$/.test(s.name))).forEach(s => {
      const inner = text.slice(s.innerStart, s.innerEnd);
      if (/\bdata-(item|slot|rows)\b/.test(inner)) return;
      const parts = s.kind === 'list' && s.items ? s.items.map(i => [i.innerStart, text.slice(i.innerStart, i.innerEnd)]) : [[s.innerStart, inner]];
      parts.forEach(([at, t]) => {
        const words = unesc(t.split(MARKUP).filter(p => !p.startsWith('<')).join(' ').replace(/&nbsp;/g, ' ')).trim();
        if (!words || words.startsWith('{') || !/^[a-z]/.test(words)) return;   // a placeholder, a digit, a sign or a capital first
        out.push(`${LAYOUT.slides}/${f}:${lineAt(text, at)} capital: ${s.name.replace(/-\d+$/, '')}: "${words.slice(0, 50)}${words.length > 50 ? '...' : ''}" starts with a lowercase letter: start it with a capital (sentence case)`);
      });
    });
  });
  return out;
}
/* The warning block build and check print: never counted as something to fix, never an exit code, never a stop. Each check runs one
   slide at a time; a failure inside it becomes one warning line naming that slide. (Figures typed in a visual's own text are its
   script's static check, listed with the problems.) */
function typedWarning(dir, files) {
  const run = (what, fn) => [].concat(...files.map(f => { try { return fn(dir, [f]); } catch (e) { return [`${LAYOUT.slides}/${f} ${what}: the ${what} check could not read this slide (${String(e && e.message || e).slice(0, 120)}); the build went on`]; } }));
  const w = run('typed figure', typedFromData), n = run('file name', fileNameWarnings), lc = run('capital', caseWarnings);
  let out = '';
  if (w.length) out += `\n${w.length} typed figure${w.length === 1 ? '' : 's'} the slide's own data can supply (a warning, not counted above: write the placeholder, or another one show lists that says what the sentence means, so the figure follows the data):\n${w.map(x => '  ' + x).join('\n')}`;
  if (n.length) out += `\n${n.length} more warning${n.length === 1 ? '' : 's'}, not counted above (file names on a slide):\n${n.map(x => '  ' + x).join('\n')}`;
  if (lc.length) out += `\n${lc.length} text${lc.length === 1 ? '' : 's'} starting with a lowercase letter (a warning, not counted above: every headline, bullet, label under a figure and note starts with a capital):\n${lc.map(x => '  ' + x).join('\n')}`;
  if (NOTE_WARN.length) out += `\n${NOTE_WARN.length} note${NOTE_WARN.length === 1 ? '' : 's'} no slide shows (a warning, not counted above):\n${NOTE_WARN.map(x => '  ' + x).join('\n')}`;
  if (NOTE_LABEL_WARN.length) out += `\n${NOTE_LABEL_WARN.length} commentary label warning${NOTE_LABEL_WARN.length === 1 ? '' : 's'} (not counted above):\n${NOTE_LABEL_WARN.map(x => '  ' + x).join('\n')}`;
  let np = [], nn = [];
  try { np = noPurpose(dir, files); nn = noNote(dir, files); } catch (e) { /* never stops a build */ }
  if (np.length) out += `\n${np.length} slide${np.length === 1 ? '' : 's'} with no purpose (a warning, not counted above: say what each slide is for, in one sentence, in ${MAP_FILE}: "purpose": { "<slide>": "..." }):\n${np.map(x => `  ${x}`).join('\n')}`;
  if (nn.length) out += `\n${nn.length} slide${nn.length === 1 ? '' : 's'} with no note (a warning, not counted above: two or three sentences saying what the piece is, as "// note: ..." lines under line 1 of its visual, or <!-- note: ... --> on the first line of a slide with no visual):\n${nn.map(f => `  ${LAYOUT.slides}/${f}${namedVisuals(dir, f).length ? ` (and ${namedVisuals(dir, f).map(v => `${LAYOUT.slides}/${v}`).join(', ')})` : ''}`).join('\n')}`;
  return out;
}

/* ---------------------------------------------------------------- library items, read only by convert (an old slide re-made from its library item) */
/* A slide, layout or theme is a folder in the library (item.js pieceOf); a chart, table, hero card or animation is still one file (item.js get). */
function getItemOr(I, id) {
  const pc = I.pieceOf(id);
  if (pc) return { h: pc.h, piece: pc };
  try { return I.get(id); } catch (e) { return null; }
}
const spotNames = html => [...new Set([...String(html).matchAll(/\bdata-spot="([^"]+)"/g)].map(m => m[1]))];
/* What a deck copies from an item: for a folder item, its files (slide.html or layout.html, its css, one script per box, or the
   text box's text.visual.js); for a one-file item, item.js copyOf. */
function copyOfItem(I, it) {
  if (!it.piece) return I.copyOf(it);
  const p = it.piece, h = p.h, read = n => (p.has(n) ? p.read(n) : '');
  const out = { id: h.id, type: h.type, name: h.name, purpose: h.purpose, data: I.parseNote(h.data) || [], dataLine: h.data || '', recipe: h.recipe || '',
    css: read('slide.css') || read('layout.css') || read('text.css'), js: '', piece: p };
  if (p.kind === 'text') {
    out.script = read('text.visual.js');
    const hd = I.CORE.header(out.script);
    out.scripts = hd.loads; out.maps = hd.maps;
  } else {
    out.html = read('slide.html') || read('layout.html');
    out.spots = spotNames(out.html);
    out.visuals = p.visuals.map(v => ({ spot: v.spot, file: v.file, id: v.id, script: v.text, data: I.parseNote(I.CORE.header(v.text).data) || [] }))
      .sort((x, y) => out.spots.indexOf(x.spot) - out.spots.indexOf(y.spot));   // page order
  }
  return out;
}

/* A visual script with its header filled for this deck's data: the item.js scriptOf, for the scripts of folder items
   (item.js scriptOf reads only one-file items). o: { file, rows, cols: { slot: [columns] }, formats }
   (convert gives them from the old slide). Gives { script, manual, info, notes }; a column the data lacks throws. */
const CONST_LINE = /^(\s*const\s+([A-Za-z_$][\w$]*)\s*=\s*)("(?:[^"\\]|\\.)*"|\[[^\]]*\]|\{[^}]*\}|-?\d[\d.eE+-]*|null)(\s*;?)(\s*\/\/.*)?$/;
const litOf = v => (v === null || v === undefined ? 'null' : Array.isArray(v) ? `[${v.map(x => JSON.stringify(x)).join(', ')}]`
  : typeof v === 'object' ? `{${Object.keys(v).map(k => `${JSON.stringify(k)}: ${JSON.stringify(v[k])}`).join(', ')}}` : JSON.stringify(v));
function formatSlotOf(name, note) {   // the slot a format const formats; a bare format: the value slot, else the first figure slot
  if (name !== 'format') return name.slice(0, -7);
  const keys = note.map(s => s.name.replace(/-/g, '_'));
  if (keys.includes('value')) return 'value';
  const fig = note.find(s => s.count === 'figure' || s.kind === 'figure');
  return fig ? fig.name.replace(/-/g, '_') : 'value';
}
function fillScript(I, text, o) {
  const manual = [], info = [], notes = [], given = {};
  const lines = String(text).replace(/\r\n/g, '\n').split('\n'), hd = I.CORE.header(lines.join('\n')), id = String(hd.from || '').split(' ')[0] || 'this item';
  const note = (I.parseNote(hd.data) || []).filter(s => s.name), key = s => s.name.replace(/-/g, '_'), many = s => s.count === 'one or more' || s.count === 'any';
  if (!o.file) throw new Error('give the source: a data file, or a table a report section returns');
  const src = o.file, cols = o.rows ? I.columnsOf(o.rows) : null;
  Object.entries(o.cols || {}).forEach(([k, v]) => {
    const name = k.replace(/-/g, '_');
    if (/_file$/.test(name)) { given[name] = v.join(','); return; }   // a second source: plan_file
    const s = note.find(x => key(x) === name);
    if (!s) { notes.push(`${k} is not a slot of ${id} (its slots: ${note.map(x => x.name).join(', ')}); ignored`); return; }
    if (!many(s) && v.length > 1) throw new Error(`${s.name} takes one column; give one`);
    if (cols) v.forEach(col => { if (!cols.includes(col)) throw new Error(`column "${col}" is not in ${src} (its columns: ${cols.join(', ')})`); });
    given[name] = many(s) ? v : v[0];
  });
  Object.entries(o.formats || {}).forEach(([k, v]) => { if (!I.CORE.specOk(v)) throw new Error(`format ${k}=${v}: not a number format (",", "$,", "$cents", "short", "$short", ".1%", "month", "text", "{v} days", "+" before any)`); });
  const colsOf = slot => { const v = given[slot]; return v == null ? [] : [].concat(v); };
  for (let i = 0; i < hd.lines; i++) {
    const m = CONST_LINE.exec(lines[i]);
    if (!m) continue;
    const name = m[2];
    let value, comment = m[5] || '';
    if (name === 'file') value = src;
    else if (/_file$/.test(name)) {
      value = given[name] !== undefined ? given[name] : null;
      if (value === null) { comment = `   // MANUAL: ${name}: give its source in this const`; manual.push(`${name}: give its source`); }
    } else if (name === 'format' || /_format$/.test(name)) {
      const slot = formatSlotOf(name, note), asked = (o.formats || {})[slot] !== undefined ? o.formats[slot] : (o.formats || {})[name];
      const cs = colsOf(slot), own = c => ((o.formats || {})[c] !== undefined ? o.formats[c] : undefined);   // a format given for one column: that column's own
      if (asked !== undefined) value = asked;
      else if (cs.length > 1 || cs.some(c => own(c) !== undefined)) {
        const gs = cs.map(c => (own(c) !== undefined ? { spec: own(c), why: 'given' } : I.guessFormat([c], o.rows)));
        value = gs.every(g => g.spec === gs[0].spec) ? gs[0].spec : Object.fromEntries(cs.map((c, j) => [c, gs[j].spec]));
        cs.forEach((c, j) => { if (gs[j].why !== 'given') info.push(`${name} for ${c}: "${gs[j].spec}" (${gs[j].why}); change it in the script's header to choose`); });
      } else { const g = I.guessFormat(cs, o.rows); value = g.spec; if (cs.length) info.push(`${name}: "${g.spec}" (${g.why}); change it in the script's header to choose`); }
    } else {
      const s = note.find(x => key(x) === name);
      if (given[name] !== undefined) value = given[name];
      else {
        value = s && s.count === 'any' ? [] : null;   // an optional list slot: an empty list, so the script can map it
        const need = s && (s.count === 'one' || s.count === 'one or more');
        if (need) { const msg = `${name}: give a ${s.kind === 'number' ? 'number' : 'text'} column of ${src}`; comment = `   // MANUAL: ${msg}`; manual.push(msg); }
        else info.push(`${name}${s ? ` (${s.count})` : ''}: no column given, so ${value === null ? 'null' : '[]'}`);
      }
    }
    lines[i] = m[1] + litOf(value) + ';' + comment;
  }
  if (hd.recipe && /\.\w+$/.test(src)) {   // a recipe column a reader reads is worked out in Python: in the script that writes the data file
    const at = lines.findIndex(l => /^\/\/ recipe:/.test(l)), msg = `recipe: work out "${hd.recipe}" in the Python script that writes ${src}, then delete this line`;
    if (at !== -1) { lines.splice(at + 1, 0, `// MANUAL: ${msg}`); manual.push(msg); }
  }
  return { script: lines.join('\n'), manual, info, notes };
}
/* A visual script for an item, filled: a one-file item through item.js scriptOf, a text box (a folder) through fillScript. */
function scriptFor(I, it, o) {
  try { return it.piece ? fillScript(I, it.piece.read('text.visual.js'), o) : I.scriptOf(it, o); } catch (e) { stop(e.message); }
}
const FILE_CONST = /^([ \t]*const\s+file\s*=\s*)("(?:[^"\\]|\\.)*"|null)[ \t]*;?[^\n]*$/m;
const NO_DATA = 'MANUAL: file: name its rows (a "data/<table>.csv" or "reports/<report>::<section>::<table>"), then the columns below; then delete this comment';
/* A box of a library slide given no data: the box's own script, file null with a MANUAL line (chart-scripts.md 14.2). */
function unpointed(I, vis) {
  const t = String(vis.script || '').replace(/\r\n/g, '\n');
  return FILE_CONST.test(t) ? t.replace(FILE_CONST, `$1null;   // ${NO_DATA}`) : `const file = null;   // ${NO_DATA}\n${t}`;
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
    const what = [s.words ? 'data for the words' : 'visual', s.kind === 'text' ? 'text' : '', s.hidden ? 'a hidden helper series (a waterfall\'s base: the running total under each step)' : ''].filter(Boolean).join(', ');
    const naming = s.key !== s.col ? `; the column "${s.col}" is named ${s.key}${/_words$/.test(s.key) && s.words ? ', as the chart shows ' + s.key.replace(/_words$/, '') : ''}` : '';
    out.push('', `Series ${k + 1}: ${s.key}  (${what}, ${s.values.length} point${s.values.length === 1 ? '' : 's'}, data format ${s.fmt}${naming}${k ? `; write it as {${s.key}.metric}` : '; the first series needs no prefix'})`);
    table(seriesMetrics(s).map(m => fig(k, m.name, m.name)).filter(Boolean));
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
  'Formats, after a colon: $short $7.5M, short 7.5M, $0 $1,209, 0 1,209, $, $1,209.46, "," 1,209.46, % 12.3%, none. Before it: + shows the sign (+$short), abs drops it (abs% prints -1.0 as 1%; for "down 1%"). After it: .1 .2 or .3 decimals, always shown (%.1 prints 1.0%). No format: the visual\'s format (shown below), changes in % in %, count as a whole number. A visual\'s own labels and axes follow its format const, not a placeholder.',
  `A label or text figure (a month, a period) takes ${LABEL_FORMATS}: "{first_label:month_long} to {latest_label:month_long}" prints "October 2024 to September 2026"; {count} is how many rows (months) there are.`,
];
/* deck.js show <deck> <slide>: every metric the slide's data offers, with its value now and the placeholder that writes it. */
function showFigures(a) {
  const dir = deckOf(a.pos[0]), files = slideFiles(dir), i = findSlide(dir, files, a.pos[1]), f = files[i];
  const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8'), sec = splitSlide(text, f).section, series = slideSeries(sec);
  const out = [`${slideLabel(i, readSlide(dir, f).id, f)} (${LAYOUT.slides}/${f}): figures its words can follow`];
  if (!series.length) out.push(`No data in this slide (no chart series, table, tiles or data for its words): a placeholder in its words is left as written. To give its words data, write one hidden line in ${LAYOUT.slides}/${f}, before </section>: <div data-words data-file="data/<table>.csv" hidden></div> (references/deck-basics.md).`);
  else out.push(...FIGURE_HELP, ...figureLines(series, { diffs: !!a.opt.diffs, show: `${ME} show "${a.pos[0]}" ${a.pos[1]}` }));
  console.log(out.join('\n'));
}

const isObjMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
/* The library folder of a folder item by its name, in one type folder ("effects", "motion", "themes" ...): "MO-01-draw-in", or null. */
function libFolderOf(dir, typeDir, name) {
  try {
    const l = findLibrary(dir, null, true), d = l && path.join(l, 'items', typeDir);
    if (!d || !fs.existsSync(d)) return null;
    return fs.readdirSync(d).find(x => /^[A-Z]{2}-\d{2,}-/.test(x) && x.replace(/^[A-Z]{2}-\d{2,}-/, '') === name) || null;
  } catch (e) { return null; }
}

/* ---------------------------------------------------------------- convert */
/* deck.js convert <deck>: every chart, table, hero card or animation whose data was copied into its slide (data-source, chart JSON
   with "col", data-cols) becomes a visual script, re-added from the library by its id with the columns and format the slide
   recorded (chart-scripts.md, section 13). The old block goes to <name>.visual.old.txt beside it, which no build reads. One with no
   library id, or one the library cannot fill, gets a stub with a MANUAL line. Data for the words keeps only its file and columns. */
/* A deck with no page-map.json gets one from its file names in their order (names kept, numbers included); its THEME block moves
   from styles.css into theme.css. Returns what it did, one line each. */
/* A deck in the earlier layout (EARLIER_ROOT files loose at its root, the build's code in host-tools/support/) moved into LAYOUT: the
   map, notes and checked marks into slides/, the shared files and the build's code into the engine folder, motion/ and maps/ into
   support/, every other loose file or folder into support/. host-tools/ goes (its pointer to the root's host-runtime.js is not needed:
   item.js now sits beside the deck's own copy). The map's paths (theme, fonts, card frames) follow their files. Slide files, and so the
   checked marks' keys, keep their names. Nothing is overwritten: a file whose new place is taken stays where it is and is named. Returns
   what it did, one line each; none for a deck already in the layout. */
function relayout(dir) {
  const did = [], moved = {}, kept = [], groups = {};
  const slideSide = { [path.basename(LAYOUT.map)]: LAYOUT.map, [path.basename(LAYOUT.checked)]: LAYOUT.checked, 'commentary.json': `${LAYOUT.notesDir}/commentary.json`, 'commentary-shell.json': `${LAYOUT.notesDir}/shell.json` };
  const folders = { motion: LAYOUT.motion, maps: LAYOUT.maps };
  const placeOf = name => slideSide[name] || folders[name] || (HOST_FILES.includes(name) || name === LIBS_FILE ? `${LAYOUT.engine}/${name}` : `${LAYOUT.support}/${name}`);
  const move = (fromRel, toRel) => {   // a file, or a folder merged file by file into one already there
    const from = path.join(dir, fromRel), to = path.join(dir, toRel);
    if (fs.statSync(from).isDirectory() && fs.existsSync(to)) {
      fs.readdirSync(from).forEach(n => move(`${fromRel}/${n}`, `${toRel}/${n}`));
      try { fs.rmdirSync(from); } catch (e) { /* something stayed: named below */ }
      return;
    }
    if (fs.existsSync(to)) { kept.push(`${fromRel} (${toRel} is already there)`); return; }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
    moved[fromRel] = toRel;
    const g = path.posix.dirname(toRel); (groups[g] = groups[g] || []).push(fromRel);
  };
  const tools = path.join(dir, EARLIER.tools);
  if (fs.existsSync(tools)) {   // host-tools/support/: item.js, pieces.js, wording.json into the engine folder; its host-runtime.js pointer dropped
    const sub = path.join(tools, EARLIER.toolsSub);
    const each = (abs, relBase) => fs.readdirSync(abs).forEach(n => {
      const rel = `${relBase}/${n}`, p = path.join(abs, n);
      if (fs.statSync(p).isDirectory()) { if (p === sub) return each(p, rel); return move(rel, `${LAYOUT.engine}/${n}`); }
      if (n === 'host-runtime.js' && fs.statSync(p).size < 200 && /require\(\s*['"][./]*host-runtime\.js['"]\s*\)/.test(fs.readFileSync(p, 'utf8'))) { fs.rmSync(p); return; }
      move(rel, `${LAYOUT.engine}/${n}`);
    });
    each(tools, EARLIER.tools);
    try { if (fs.existsSync(sub)) fs.rmdirSync(sub); fs.rmdirSync(tools); did.push(`${EARLIER.tools}/ removed: its files are in ${LAYOUT.engine}/`); } catch (e) { kept.push(`${EARLIER.tools}/ (files left in it)`); }
  }
  const keep = new Set([LAYOUT.page, LAYOUT.slides, LAYOUT.support].map(x => x.split('/')[0]));
  fs.readdirSync(dir).filter(n => !keep.has(n) && n !== EARLIER.tools && !n.startsWith('.')).forEach(n => move(n, placeOf(n)));
  Object.entries(groups).forEach(([g, list]) => did.push(`moved into ${g}/: ${list.join(', ')}`));
  if (moved['commentary.json']) did.push(`${LAYOUT.notesDir}/commentary.json is a bare list: wrap it by hand as { "written_for": { "deliverable": "...", "version": "...", "identified_by": "..." }, "items": [ ...the list... ] } (and rename it <version>.json if the map has a "version" line)`);
  if (kept.length) did.push(`left where ${kept.length === 1 ? 'it is' : 'they are'}: ${kept.join('; ')}. Keep one copy of each, delete the other, then run convert again`);
  const map = readMap(dir);
  if (map && Object.keys(moved).length) {   // the map's paths follow their files
    const follow = v => (typeof v === 'string' && moved[v.replace(/^\.\//, '')]) || v, before = JSON.stringify(map);
    ['theme', 'fonts', 'card_frame'].forEach(k => { if (map[k]) map[k] = follow(map[k]); });
    if (map.card_frames && typeof map.card_frames === 'object') Object.keys(map.card_frames).forEach(k => { map.card_frames[k] = follow(map.card_frames[k]); });
    if (JSON.stringify(map) !== before) { writeMap(dir, map); did.push(`${MAP_FILE}: its theme, font and card frame paths now point into ${LAYOUT.support}/`); }
  }
  return did;
}
function convertLayout(dir) {
  const did = [];
  if (!readMap(dir)) {
    const names = diskSlides(dir).map(f => f.replace(/\.html$/, ''));
    writeMap(dir, { title: titleOf(dir), theme: LAYOUT.theme, slides: names });
    did.push(`${MAP_FILE} written: ${names.length} slide${names.length === 1 ? '' : 's'} in the order of their file names (names kept, numbers included, nothing renamed)`);
  }
  const map = readMap(dir), tf = themePath(dir, map), sf = inDeck(dir, 'styles');
  if (!fs.existsSync(tf)) {
    const css = fs.existsSync(sf) ? fs.readFileSync(sf, 'utf8').replace(/\r\n/g, '\n') : '';
    const m = css.match(/\/\* THEME:START (TH-\d{2,})([^\n]*?):[^\n*]*\*\/\n([\s\S]*?)\/\* THEME:END \*\/\n?/);
    if (m) {
      writeText(tf, `/* ${m[1]}${m[2]}: copied from the design library. Edit a colour freely; every visual follows. */\n${m[3]}`);
      writeText(sf, (css.slice(0, m.index).replace(/\n+$/, '\n\n') + css.slice(m.index + m[0].length).replace(/^\n+/, '')).replace('deck.js theme <deck> <TH id> rewrites the THEME block.', 'theme.css (a library theme copied over it replaces it: references/look-and-motion.md).'));
      did.push(`the THEME block moved from styles.css into ${path.basename(tf)} (${m[1]})`);
    } else {
      writeText(tf, '/* No library theme recorded: this deck\'s colours are in styles.css. A library theme copied over this file replaces it (references/look-and-motion.md). */\n');
      did.push(`no THEME block in styles.css: ${path.basename(tf)} written empty (colours stay in styles.css)`);
    }
    if (!map.theme) { map.theme = LAYOUT.theme; writeMap(dir, map); }
  }
  return did;
}
function cmdConvert(a) {
  const dir = deckOf(a.pos[0], true);
  slideFiles(dir, true);   // stops for a deck with no slides/ folder
  const moved = relayout(dir);
  if (earlierLayout(dir)) { moved.forEach(l => console.log(l)); stop(`${dir} is still partly in the earlier layout: see the lines above, then run ${ME} convert "${dir}" again`); }
  const layout = moved.concat(convertLayout(dir));
  const files = slideFiles(dir), I = lib(dir, a.opt.library), root = projectRoot(dir), said = [];
  let n = 0;
  files.forEach(f => {
    const p = inDeck(dir, 'slides', f);
    let text = fs.readFileSync(p, 'utf8');
    if (!oldForm(splitSlide(text, f).section)) return;
    const stem = f.replace(/\.html$/, ''), found = [], a0 = text.indexOf('<section'), b0 = text.lastIndexOf('</section>');
    let k = fs.readdirSync(inDeck(dir, 'slides')).filter(x => x.startsWith(stem + '.visual') && /\.js$/.test(x)).length;
    for (const m of text.matchAll(/<(div|table)\b[^>]*>/g)) {
      if (m.index < a0 || m.index > b0 || found.some(x => m.index > x.start && m.index < x.end)) continue;
      const still = STATIC_TAG(m[1], m[0]);   // a static chart or typed table in a spot (chart-scripts.md 14.2)
      if (!still && (m[1] !== 'div' || !OLD_TAG(m[0]))) continue;
      const end = m[1] === 'div' ? elementEnd(text, m.index) : ((closeOf(text, 'table', m.index + m[0].length) || {}).after || -1);
      if (end === -1) { said.push(`${LAYOUT.slides}/${f}: an old-form <${m[1]}> has no closing </${m[1]}>: convert it by hand`); continue; }
      const words = !still && /\bdata-words\b/.test(m[0]);
      found.push({ start: m.index, end, words, still, name: words ? null : `${stem}.visual${++k > 1 ? '-' + k : ''}.js` });
    }
    for (const x of found.slice().reverse()) {
      const block = text.slice(x.start, x.end);
      const rename = x.words && !/\bdata-source="/.test(block.match(/^<div\b[^>]*>/)[0]);   // data for the words of the first rewrite: data-cols is now data-columns
      if (rename) said.push(`${LAYOUT.slides}/${f}: data for the words: data-cols is now data-columns`);
      const rep = x.still ? convertStatic(I, dir, f, text, x.name, block, said)
        : rename ? block.replace(/^(<div\b[^>]*?)\bdata-cols=/, '$1data-columns=') : x.words ? convertWords(dir, root, f, block, said) : convertItem(I, dir, root, f, x.name, block, said);
      text = text.slice(0, x.start) + rep + text.slice(x.end);
    }
    fs.writeFileSync(p, text);
    n++;
  });
  if (!n && !layout.length) { console.log(`Nothing to convert, nothing changed: ${dir} is already in the current layout (${LAYOUT.page}, ${LAYOUT.slides}/, ${LAYOUT.support}/), has its ${MAP_FILE} and theme file, and no slide holds copied data, a static chart or a typed table.`); return; }
  layout.forEach(l => console.log(l));
  if (n) {
    console.log(`Converted ${n} slide${n === 1 ? '' : 's'}:\n${said.map(s => '  ' + s).join('\n')}`);
    console.log('\nEach old block is kept beside its visual as .visual.old.txt: redo any hand edits from it in the new script, then delete it.\n');
  } else console.log('No slide holds copied data, a static chart or a typed table.\n');
  build(dir);
}
/* The old form, which build stops on and convert turns into visual scripts: data copied into a slide (data-source, data-cols,
   chart JSON with "col"), and data for the words still naming its columns in data-cols (now data-columns). */
const OLD_TAG = tag => /\bdata-source="/.test(tag) || /\bdata-cols="/.test(tag);
/* A library slide from before visual boxes: a static chart (data-echart) or a typed table (a <table> as a table or chart spot). */
const STATIC_TAG = (tag, open) => (tag === 'div' && /\bdata-echart\b/.test(open)) || (tag === 'table' && /\bdata-spot="(table|chart)[^"]*"/.test(open));
const staticSpots = t => [...String(t).matchAll(/<(div|table)\b[^>]*>/g)].filter(m => STATIC_TAG(m[1], m[0])).map(m => attrOf(m[0], 'data-spot') || 'chart');
const oldForm = t => /\bdata-(source|shape|calc|manual|typed)="/.test(t) || [...t.matchAll(/<div\b[^>]*>/g)].some(m => OLD_TAG(m[0])) || /<script type="application\/json"[^>]*>[^<]*"col"\s*:/.test(t) || staticSpots(t).length > 0;
/* A static chart or typed table in a slide's spot: the library slide's current box for that spot (its id and script), with file null
   and a MANUAL line (chart-scripts.md 14.2). No such box in the library: a stub with a MANUAL line. The old block goes to .old.txt. */
function convertStatic(I, dir, f, text, name, block, said) {
  const open = block.match(/^<(div|table)\b[^>]*>/)[0], spot = attrOf(open, 'data-spot') || 'chart', style = attrOf(open, 'style'), old = name.replace(/\.js$/, '.old.txt');
  fs.writeFileSync(inDeck(dir, 'slides', old), block + '\n');
  const from = (attrOf((text.match(/<section\b[^>]*>/) || [''])[0], 'data-from') || '').split(/\s+/).find(x => isSlideId(x));
  const it = from ? getItemOr(I, from) : null, vis = it ? (copyOfItem(I, it).visuals || []).find(v => v.spot === spot) : null;
  let script, id;
  if (vis) { script = unpointed(I, vis); id = vis.id; said.push(`${LAYOUT.slides}/${name}: ${from}'s ${spot} box (${id}) from the library; file null with a MANUAL line`); }
  else {
    id = 'own';
    script = [`// own: a static ${/^<table/.test(open) ? 'table' : 'chart'}, converted by deck.js convert. Edit freely.`,
      `// MANUAL: ${from ? `the library's ${from} has no visual box for its ${spot} spot` : 'no library slide recorded (data-from)'}: name the rows in const file and draw them, from ${old}; or copy a library chart, table or hero card's .visual.js over this file (references/change-a-slide.md); then delete this line`,
      'const file = null;', '', 'export default (rows, h) => null;', ''].join('\n');
    said.push(`${LAYOUT.slides}/${name}: a stub to finish by hand (no library box for ${from || 'this slide'} ${spot})`);
  }
  fs.writeFileSync(inDeck(dir, 'slides', name), script);
  const cls = /^<div/.test(open) ? attrOf(open, 'class') : null;   // a chart's own class (its size in the slide's grid) stays, as a library slide has it
  return `<div${cls ? ` class="${escA(cls)}"` : ''} data-item="${id}" data-visual-file="${escA(name)}" data-spot="${escA(spot)}"${style ? ` style="${escA(style)}"` : ''}></div>`;
}
const attrOf = (open, k) => { const m = open.match(new RegExp(`\\b${k}="([^"]*)"`)); return m ? unesc(m[1]) : null; };
/* an old data-source, read from the deck folder, as a header names it: from the project folder */
function newRecord(dir, root, old) {
  if (!old) return null;
  const parts = old.split('::');
  return [rel(root, path.resolve(dir, parts[0].trim())), ...parts.slice(1).map(s => s.trim())].join('::');
}
/* the columns an old block recorded, by slot: data-cols, else the "col" on each object its chart marks with "slot" */
function oldMap(I, block, colsAttr, notes) {
  const map = {}, put = (s, c) => { if (!c || /^MANUAL /.test(c)) return; (map[s] = map[s] || []).includes(c) || map[s].push(c); };
  if (colsAttr) {
    colsAttr.split(';').map(x => x.trim()).filter(Boolean).forEach(x => {
      const at = x.indexOf('='), s = x.slice(0, at).trim();
      x.slice(at + 1).split(',').map(v => v.trim()).forEach(v => { if (/^".*"$/.test(v)) notes.push(`${s}: the figure typed as is (${decodeURIComponent(v)}) was left out: put it in a column of the data`); else put(s, decodeURIComponent(v)); });
    });
    return map;
  }
  const j = (block.match(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  let o = null; try { o = JSON.parse(j); } catch (e) { return map; }
  I.marks(o).forEach(m => {
    const names = I.slotNames(String(m.obj.slot)), col = m.obj.col;
    if (typeof col !== 'string') return;
    if (String(m.obj.slot).includes(':')) put(names[0], col);
    else if (names.length > 1) col.split(',').forEach((c, i) => names[i] && put(names[i], c.trim()));
    else put(names[0], col);
  });
  return map;
}
/* do the old block's data-shape and data-calc change the rows? (then the Python script that writes the data must) */
function shapeLines(open, rows, map, record) {
  const out = [], shape = attrOf(open, 'data-shape'), calc = attrOf(open, 'data-calc');
  if (shape && rows) {
    const sh = parseShape(shape), cols = [...new Set(Object.values(map).flat())];
    const shaped = sh ? applyShape(rows.map(r => Object.assign({}, r)), sh) : rows;
    const same = shaped.length === rows.length && shaped.every((r, i) => cols.every(c => c in r && (r[c] === rows[i][c] || (typeof r[c] === 'number' && Math.abs(r[c] - rows[i][c]) < 1e-9))));
    if (!same) out.push(`the old slide reshaped the rows in Node (${shape}): do that in the Python script that writes ${record}, then delete this line`);
  }
  if (calc) out.push(`the old slide worked out ${calc} in Node: add those columns in the Python script that writes ${record}, name them in the header, then delete this line`);
  return out;
}
function convertItem(I, dir, root, f, name, block, said) {
  const open = block.match(/^<div\b[^>]*>/)[0], id = attrOf(open, 'data-item') || '', record = newRecord(dir, root, attrOf(open, 'data-source'));
  const notes = [], map = oldMap(I, block, attrOf(open, 'data-cols'), notes), old = name.replace(/\.js$/, '.old.txt');
  fs.writeFileSync(inDeck(dir, 'slides', old), block + '\n');
  const src = record ? readSource(dir, record) : { error: 'the old block names no data-source' }, rows = src.rows || null;
  const fmts = String(attrOf(open, 'data-format') || '').split(';').map(x => x.trim()).filter(Boolean), formats = {};
  fmts.forEach(x => {
    const at = x.indexOf('='), spec = visualFormat(at === -1 ? x : x.slice(at + 1).trim());
    if (!spec) return;
    if (at === -1) formats.value = spec;
    else { const col = x.slice(0, at).trim(), slot = Object.keys(map).find(s => map[s].includes(col)); if (slot && slot !== 'value') formats[slot] = spec; }
  });
  const extra = shapeLines(open, rows, map, record || 'the data');
  let script, how;
  try {
    if (!record) throw new Error(src.error);
    const it = getItemOr(I, id), copy = it && copyOfItem(I, it);
    if (copy && copy.script !== undefined) {
      script = scriptFor(I, it, { file: record, rows, cols: map, formats }).script;
      how = `re-added ${id} from the library`;
    } else throw new Error(`${id || 'this visual'} is not a visual script in the library`);
  } catch (e) {
    const lit = v => (v.length === 1 ? JSON.stringify(v[0]) : `[${v.map(x => JSON.stringify(x)).join(', ')}]`);
    script = [`// own: ${id || 'a visual'}, converted by deck.js convert. Edit freely.`, `// MANUAL: ${e.message}; write this visual from ${old}, then delete this line`,
      `const file = ${JSON.stringify(record || 'data/<table>.csv')};`, ...Object.entries(map).map(([s, v]) => `const ${s.replace(/-/g, '_')} = ${lit(v)};`),
      `const format = ${JSON.stringify(formats.value || ',')};`, '', 'export default (rows, h) => null;', ''].join('\n');
    how = `a stub to finish by hand (${e.message})`;
  }
  if (extra.length) { const lines = script.split('\n'), at = I.CORE.header(script).lines; let i = 0; while (i < at && /^\s*\/\//.test(lines[i])) i++; lines.splice(i, 0, ...extra.map(x => `// MANUAL: ${x}`)); script = lines.join('\n'); }
  fs.writeFileSync(inDeck(dir, 'slides', name), script);
  said.push(`${LAYOUT.slides}/${name}: ${how}; data ${record || 'none'}${notes.length ? '; ' + notes.join('; ') : ''}${extra.length ? `; ${extra.length} MANUAL line${extra.length === 1 ? '' : 's'}` : ''}`);
  const keep = [];
  for (const m of open.replace(/^<div\b/, '').replace(/\/?>$/, '').matchAll(/([^\s=]+)(?:\s*=\s*"([^"]*)")?/g)) { if (/^data-(source|shape|format|calc|manual|typed|cols|sample|visual-file)$/.test(m[1])) continue; keep.push(m[2] === undefined ? m[1] : `${m[1]}="${m[2]}"`); }
  const spot = keep.findIndex(x => /^data-spot=/.test(x));
  keep.splice(spot === -1 ? keep.length : spot, 0, `data-visual-file="${escA(name)}"`);
  return `<div ${keep.join(' ')}></div>`;
}
function convertWords(dir, root, f, block, said) {
  const open = block.match(/^<div\b[^>]*>/)[0], record = newRecord(dir, root, attrOf(open, 'data-source'));
  const j = (block.match(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  let o = {}; try { o = JSON.parse(j); } catch (e) { /* no data */ }
  const axis = [].concat(o.xAxis || [], o.yAxis || []).find(x => x && typeof x.col === 'string'), label = axis ? axis.col : null;
  const value = [].concat(o.series || []).map(s => s && s.col).filter(c => typeof c === 'string');
  const r = record ? readSource(dir, record) : { error: 'no data-source' };
  const extra = shapeLines(open, r.rows || null, { label: label ? [label] : [], value }, record || 'the data');
  said.push(`${LAYOUT.slides}/${f}: data for the words now names ${record} (label=${label || 'none'}; value=${value.join(',')})${extra.length ? '; MANUAL: ' + extra.join('; ') : ''}`);
  return `<div data-words data-file="${escA(record || '')}" data-columns="${escA(`${label ? `label=${label}; ` : ''}value=${value.join(',')}`)}" hidden></div>${extra.map(x => `\n<!-- MANUAL: data for the words: ${x} -->`).join('')}`;
}

/* ---------------------------------------------------------------- slide markup */
function elementEnd(text, start) {   // the index after the </div> closing the <div> that opens at start
  const re = /<(\/?)div\b[^>]*>/g; re.lastIndex = start; let depth = 0, m;
  while ((m = re.exec(text))) { depth += m[1] ? -1 : 1; if (!depth) return re.lastIndex; }
  return -1;
}

/* ---------------------------------------------------------------- dev mode */
/* A slide's label: its place in the deck and its id ("S3 · paid-by-month"). The number moves with the slide; the name does not. */
const slideLabel = (i, id, file) => `S${i + 1} \u00b7 ${id || file.replace(/\.html$/, '')}`;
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
      const inner = text.slice(s.innerStart, s.innerEnd), vf = m[0].match(/\bdata-visual-file="([^"]*)"/);
      if (vf) { s.kind = 'visual'; s.reason = `a visual: its words and figures are in ${LAYOUT.slides}/${unesc(vf[1])}; edit them there`; }   // a text box in a text spot (14.1)
      else if (TEXT_SPOT.test(name) && !(name === 'kicker' && section !== undefined && inner.trim() === section)) {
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
/* The sources a slide reads, as the headers and data-words name them (from the project folder): its visuals' files, then its words'. */
function sourcesOf(dir, text) {
  const out = [];
  for (const m of text.matchAll(/data-visual-file="([^"]+)"/g)) { const v = visualOf(dir, unesc(m[1])); if (v) out.push(...v.header.files); }
  for (const m of text.matchAll(/<div\b[^>]*\bdata-words\b[^>]*>/g)) { const file = attrOf(m[0], 'data-file'); if (file) out.push(file); }
  return [...new Set(out)];
}
/* A date and time in this machine's local time: YYYY-MM-DD HH:MM. */
const localStamp = d => { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
/* A slide's visuals for dev mode: per visual file, the source it reads, its columns and its format (from its header). */
function visualsMeta(dir, text) {
  const out = {};
  for (const m of text.matchAll(/data-visual-file="([^"]+)"/g)) {
    const name = unesc(m[1]), v = visualOf(dir, name);
    if (!v) continue;
    const hd = v.header;
    out[name] = { source: hd.file || '', format: hd.formats.format || '', from: hd.from || '',
      columns: Object.entries(hd.columns).filter(([, x]) => x != null && !(Array.isArray(x) && !x.length)).map(([k, x]) => `${k} ${[].concat(x).join(', ')}`).join('; '), checks: v.problems.concat(v.checks) };
  }
  return out;
}
/* The source card: the hover line (Data) and the Details a pinned card opens to. */
function slideCard(dir, proj, f, text, built) {
  const details = [];
  details.push(['File', `${LAYOUT.slides}/${f}`]);
  const from = (text.match(/data-from="([^"]*)"/) || [])[1];
  if (from) details.push(['Library item', from]);
  const root = projectRoot(dir), srcs = sourcesOf(dir, text);
  const data = !srcs.length ? 'no data' : srcs.map(s => {   // a file: its name and local last-changed date; a report table: the report, section and table (no date: the tool has no real one for it)
    const parts = s.split('::').map(x => x.trim()), p = path.resolve(root, parts[0]), name = path.basename(parts[0].replace(/[\\/]+$/, ''));
    if (parts.length > 1) return `report ${name}${parts[1] ? `, section ${parts[1].replace(/^s\d+_/, '')}` : ''}${parts[2] ? `, table ${parts[2]}` : ''}${fs.existsSync(p) ? '' : ' (not found)'}`;
    return `${name} (${fs.existsSync(p) ? localStamp(fs.statSync(p).mtime).slice(0, 10) : 'not found'})`;
  }).join('; ');
  Object.entries(visualsMeta(dir, text)).forEach(([name, v]) => details.push(['Visual', `${LAYOUT.slides}/${name}: ${v.from ? v.from + ', ' : ''}reads ${v.source}; ${v.columns}${v.format ? `; format ${v.format}` : ''}${v.checks.length ? `; ${v.checks.length} check${v.checks.length === 1 ? '' : 's'}: ${v.checks.join(' | ')}` : ''}`]));
  const filled = /\{/.test(text) ? fillText(text).text : text;   // a footnote's placeholders as the slide shows them
  const fs1 = spotsOf(filled).find(s => s.name === 'footnote' && s.innerStart !== undefined), foot = fs1 && filled.slice(fs1.innerStart, fs1.innerEnd);
  if (foot && foot.replace(/<[^>]+>/g, '').trim()) details.push(['Source line', normText(foot.replace(/<[^>]+>/g, ' '))]);
  const figs = fillText(text).figs;   // calculated figures in the words
  if (figs.length) details.push(['Figures', figs.map(g => `${g.spot} ${g.ph}: metric ${g.metric}, format ${g.fmt || 'none (text)'}, now ${g.value}`).join('; ')]);
  details.push(['Built', built]);
  return { data, details };
}
const DEV_CLIENT = path.join(__dirname, 'dev-client.js');
/* dev-checked.json (LAYOUT.checked): per slide file, {"checked": [fingerprints of the sentences marked as checked]}. The earlier
   shapes (a bare list; an object that also holds a "findings" field, which is ignored) are read the same way. Only dev mode reads
   and writes it; build never does. */
const CHECKED_NAME = dir => { const v = noteVersion(dir).name; return v ? LAYOUT.checked.replace(/\.json$/, `.${v}.json`) : LAYOUT.checked; };   // marks are kept per version: a tick on one version does not carry to another
const CHECKED_FILE = dir => path.join(dir, ...CHECKED_NAME(dir).split('/'));
const FP_RE = /^[0-9a-f]{16}$/;
function checkedEntry(v) {   // one slide's checked fingerprints as a list; null when the entry is neither shape
  const fps = a => [...new Set(a.filter(x => typeof x === 'string' && FP_RE.test(x)))];
  if (Array.isArray(v)) return fps(v);
  if (v && typeof v === 'object' && Array.isArray(v.checked)) return fps(v.checked);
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
const fileVersion = text => require('crypto').createHash('sha1').update(text).digest('hex').slice(0, 12);   // a save is refused when the file changed since the page loaded
/* The deck's page with dev labels, marks and click-to-edit added; held in memory or the temporary folder, never in the deck folder. */
function devPage(dir, opt) {
  opt = opt || {};
  refreshHost(dir);
  const { html, parts, files } = render(dir, { dev: true });
  const problems = checkStatic(dir, parts);
  let proj = null;   // the project folder: the nearest folder above the deck that holds a CLAUDE.md
  for (let d = path.resolve(dir), i = 0; i < 10; i++, d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'CLAUDE.md'))) { proj = d; break; } if (d === path.dirname(d)) break; }
  const built = localStamp(new Date());
  const slides = files.map((f, i) => {
    const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8'), id = readSlide(dir, f).id;
    return { id, file: f, version: fileVersion(text), label: slideLabel(i, id, f), deck: path.basename(dir), path: path.relative(proj || path.dirname(dir), inDeck(dir, 'slides', f)).split(path.sep).join('/'), card: slideCard(dir, proj, f, text, built),
      spots: spotsOf(text).map(s => ({ name: s.name, nth: s.nth, kind: s.kind, editable: s.editable, reason: s.reason })),
      visuals: visualsMeta(dir, text),   // per visual file: the source and format its header names
      warnings: problems.filter(p => p.startsWith(`${LAYOUT.slides}/${f.replace(/\.html$/, '')}.`)) };
  });
  const meta = JSON.stringify({ slides, server: !!opt.server, checked: readChecked(dir), notes: Object.fromEntries(NOTES.list.map(n => [n.id, n.source || ''])) }).replace(/</g, '\\u003c');
  // each slide says which file it came from (ids can be missing or repeated)
  return html.replace(new RegExp(`<!-- ${LAYOUT.slides}/(\\S+?) -->\\n<section\\b`, 'g'), (m, f) => `${m} data-dev-file="${escA(f)}"`).replace('</body>', () => `  <script id="dev-meta" type="application/json">${meta}</script>\n  <script id="dev-script">\n${fs.readFileSync(DEV_CLIENT, 'utf8')}\n  </script>\n</body>`);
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
              if (!have || typeof have !== 'object' || Array.isArray(have)) return send(res, 409, JSON.stringify({ error: `${CHECKED_NAME(dir)} in the deck folder is not valid: fix it or delete it, then reload` }), 'application/json');
            }
            const out = {};
            for (const f of files) {   // a slide that no longer exists is dropped
              const e = checkedEntry(have[f]);
              let u = new Set(e || []);
              if (f === body.file) {
                if (!prune) { if (body.on) u.add(body.fp); else u.delete(body.fp); }   // a tick
                if (body.version === fileVersion(fs.readFileSync(inDeck(dir, 'slides', f), 'utf8')) && Array.isArray(body.live)) { const live = new Set(body.live); u = new Set([...u].filter(x => live.has(x))); }
              }
              if (!u.size) continue;
              out[f] = { checked: [...u].slice(0, 2000).sort() };
            }
            writeText(CHECKED_FILE(dir), JSON.stringify(out, null, 2) + '\n');
            send(res, 200, JSON.stringify({ ok: true, checked: Object.fromEntries(Object.entries(out).map(([f, v]) => [f, v.checked])) }), 'application/json');
          } catch (e) { send(res, 400, JSON.stringify({ error: String(e.message || e) }), 'application/json'); }
        });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/note') {   // new words for one note: written to the words file in use only, never into a slide file
        if (req.headers['x-dev-mode'] !== '1' || (req.headers.origin && req.headers.origin !== `http://${host}`)) return send(res, 403, 'forbidden');
        let raw = '';
        req.on('data', c => { raw += c; if (raw.length > 200000) req.destroy(); });
        req.on('end', () => {
          try {
            const body = JSON.parse(raw), notes = readNotes(dir), nf = inDeck(dir, 'notesDir', `${notes.name || 'commentary'}.json`);
            if (notes.error) return send(res, 400, JSON.stringify({ error: notes.error }), 'application/json');
            const words = typeof body.commentary === 'string' ? body.commentary.replace(/\s+/g, ' ').trim() : '';
            if (!notes.map[body.id]) return send(res, 400, JSON.stringify({ error: `no note ${body.id} in ${NOTES_FILE}` }), 'application/json');
            if (!words || words.length > 2000) return send(res, 400, JSON.stringify({ error: 'a note needs words (2000 characters at most)' }), 'application/json');
            const all = JSON.parse(fs.readFileSync(nf, 'utf8'));   // the whole file is written back: only this item's words change, "written_for" stays
            all.items.find(n => n && n.id === body.id).commentary = words;
            writeText(nf, JSON.stringify(all, null, 2) + '\n');
            const problems = build(dir, true);
            send(res, 200, JSON.stringify({ ok: true, warnings: problems.filter(p => p.startsWith(NOTES_FILE)) }), 'application/json');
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
            const file = inDeck(dir, 'slides', f), text = fs.readFileSync(file, 'utf8');
            if (body.version !== fileVersion(text)) return send(res, 409, JSON.stringify({ error: `${LAYOUT.slides}/${f} changed since this page loaded: reload the page and make the change again` }), 'application/json');
            const r = applyEdit(text, body);
            if (r.error) return send(res, 400, JSON.stringify({ error: r.error }), 'application/json');
            fs.writeFileSync(file, r.text);
            const problems = build(dir, true);
            send(res, 200, JSON.stringify({ ok: true, warnings: problems.filter(p => p.startsWith(`${LAYOUT.slides}/${f.replace(/\.html$/, '')}.`)) }), 'application/json');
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
    console.log(`Edits save into slides/ only, checked marks into ${CHECKED_NAME(dir)}; the page is rebuilt on every load.`);
  });
}

/* ---------------------------------------------------------------- list */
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
  const files = slideFiles(dir), lm = readMap(dir) || {};
  console.log(`${titleOf(dir)}: ${files.length} slides in ${inDeck(dir, 'slides')}`);
  console.log(`Fonts: ${lm.fonts || 'the theme\'s'}`);
  console.log(`Card frame: ${lm.card_frame || 'standard'}${lm.card_frames ? `; own: ${Object.entries(lm.card_frames).map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}`);
  const mo = lm.motion && typeof lm.motion === 'object' ? Object.entries(lm.motion) : [];
  if (mo.length) console.log(`Motions: ${mo.map(([k, v]) => `${k} ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('; ')}`);
  const tr = lm.transitions && typeof lm.transitions === 'object' ? Object.entries(lm.transitions) : [];
  if (lm.transition !== undefined || tr.length) console.log(`Between slides: ${typeof lm.transition === 'string' ? lm.transition : 'slide'}${tr.length ? `; own: ${tr.map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}`);
  const bu = lm.builds && typeof lm.builds === 'object' ? Object.entries(lm.builds) : [];
  if (bu.length) console.log(`Builds (one click each, in order): ${bu.map(([k, v]) => `${k} ${[].concat(v).join(', ')}`).join('; ')}`);
  const purpose = purposeOf(lm);
  files.forEach((f, i) => {
    const t = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8');
    const h = (t.match(/data-spot="headline"[^>]*>([\s\S]*?)<\/(h[12]|blockquote|p)>/) || t.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/) || [])[1] || '(no headline)';
    let from = (t.match(/data-from="([^"]*)"/) || [])[1];
    if (!from) { try { from = slideIdsOf(dir, t).join(' '); } catch (e) { from = ''; } }   // a slide copied by hand: its ids from line 1 and its visuals
    const where = chartPlace(t);
    const flags = [/WORD/.test(t) ? 'to word' : '', /data-sample/.test(t) ? 'sample values' : '', /data-visual-file=|data-words/.test(t) ? 'has data' : '', /MANUAL:/.test(t) ? 'MANUAL line' : '',hasFigures(t) ? 'figures from data' : '', where ? `chart ${where}` : ''].filter(Boolean);
    const pu = purpose[f.replace(/\.html$/, '')];
    console.log(`${String(i + 1).padStart(2)}  ${LAYOUT.slides}/${f}  ${slideLabel(i, readSlide(dir, f).id, f)}${from ? `  [${from}]` : ''}${flags.length ? `  (${flags.join(', ')})` : ''}\n    ${h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)}\n    purpose: ${typeof pu === 'string' && pu.trim() ? pu.trim() : `none yet (add it in ${MAP_FILE} "purpose")`}`);
  });
  const un = unlistedSlides(dir), pp = purposeProblems(lm);
  if (un.length || pp.length) console.log(`\n${un.length + pp.length} to fix:\n${un.map(f => '  ' + unlistedLine(f)).concat(pp.map(x => '  ' + x)).join('\n')}`);
  /* list says when the deck's shared files differ from the library's */
  const l = findLibrary(dir, null, true);
  if (l && HOST_FILES.some(x => fs.existsSync(inLib(l, x)) && fs.existsSync(inEngine(dir, x)) && norm(inLib(l, x)) !== norm(inEngine(dir, x))))
    console.log(`\nThe deck's shared drawing files (${LAYOUT.engine}/) differ from the library's; if a piece copied in from the library does not draw right, refresh them: delete ${LAYOUT.engine}/, then build (references/look-and-motion.md)`);
}
function styleMap(s) { const m = new Map(); (s || '').split(';').map(x => x.trim()).filter(Boolean).forEach(x => { const i = x.indexOf(':'); m.set(x.slice(0, i).trim(), x.slice(i + 1).trim()); }); return m; }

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
    /* a visual script's box: its run checks (data-checks, written by the runtime) and a failed draw */
    Array.prototype.forEach.call(s.querySelectorAll('[data-visual]'), function (box) {
      var f = box.getAttribute('data-visual-file') || 'visual', bad = box.querySelector('.visual-failed');
      if (bad) say(f + ': ' + bad.textContent.trim().slice(0, 160));
      (box.getAttribute('data-checks') || '').split('\\n').filter(Boolean).forEach(function (c) { out.push({ slide: s.id, page: f, msg: c }); });
    });
    Array.prototype.forEach.call(s.querySelectorAll('.chart[data-echart], .chart[data-visual]'), function (box) {
      var b = rel(box), svg = box.querySelector('svg'), id = box.getAttribute('data-visual-file') || (box.closest('[data-item]') ? box.closest('[data-item]').getAttribute('data-item') : 'chart');
      if (box.querySelector('.visual-failed')) return;   /* said above */
      if (!svg && box.querySelector('canvas')) return;   /* drawn on a canvas (Chart.js, or an old deck shown live): nothing to measure */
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
    if (s.classList.contains('section-divider')) return;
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
    var drawn = document.querySelectorAll('.chart[data-echart] svg').length >= document.querySelectorAll('.chart[data-echart]').length &&
      document.querySelectorAll('[data-visual] > .visual-out').length >= document.querySelectorAll('[data-visual] script[type="text/x-visual"]').length;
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
  const deck = inDeck(dir, 'page');
  let staticCount = 0, nodeProbs = [];
  if (fs.existsSync(inDeck(dir, 'slides'))) {
    const probs = (nodeProbs = build(dir, true)).concat(commentaryProblems(dir, slideFiles(dir), findLibrary(dir, null, true) || toolsFolder(dir)));
    staticCount = probs.length;
    if (probs.length) console.log(`Static checks (deck.js build): ${probs.length} to fix:\n${probs.map(p => '  ' + p).join('\n')}\n`);
    const vw = visWarnings();
    if (vw) console.log(`${vw.replace(/^\n/, '')}\n`);
    nodeProbs = nodeProbs.concat(VIS_WARN);   // the page's own copy of a warning is not listed again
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
  const all = JSON.parse(unesc(m[1])), measured = all.filter(x => x.space);
  const files = fs.existsSync(inDeck(dir, 'slides')) ? slideFiles(dir) : [];
  const fileOf = id => { const f = files.find(x => readSlide(dir, x).id === id); return f ? `${LAYOUT.slides}/${f}` : `slide ${id}`; };
  /* a visual's checks as the page ran them: those the build's own run in Node did not list already (the page's ECharts, a draw that failed) */
  const nodeSaid = new Set(nodeProbs);
  const pageSaid = all.filter(x => !x.space && !(x.page && nodeSaid.has(`${LAYOUT.slides}/${x.page} check: ${x.msg}`))).map(x => (x.page ? Object.assign({}, x, { msg: `${x.page}: check: ${x.msg}` }) : x));
  const found = pageSaid.filter(x => !/check: warning: /.test(x.msg)), pageWarn = pageSaid.filter(x => /check: warning: /.test(x.msg));   // a warning: information, never counted
  if (pageWarn.length) console.log(`${pageWarn.length} visual warning${pageWarn.length === 1 ? '' : 's'} from the page (information, not counted):\n${pageWarn.map(x => `  ${fileOf(x.slide)}: ${x.msg}`).join('\n')}\n`);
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
/* Commands the by-hand route replaced: typed by habit, each stops with one line naming the page with the steps; nothing is written. */
const REMOVED = {
  new: ['copy the skill\'s starter-deck/ folder whole to decks/<name>/, then write "title" in its slides/page-map.json', 'add-a-slide.md'],
  add: ['copy the library piece\'s files into slides/ and list the slide in slides/page-map.json', 'add-a-slide.md'],
  animate: ['copy the animated chart\'s .visual.js into slides/ as any chart', 'add-a-slide.md'],
  own: ['copy scripts/plain-slide.html to slides/<name>.html and write its visual yourself', 'add-a-slide.md'],
  show: ['a library item\'s parts are in its own files and in the library\'s support/index/ pages', 'add-a-slide.md'],
  swap: ['copy the new piece\'s .visual.js over the slide\'s visual, keeping its file and shared columns', 'change-a-slide.md'],
  place: ['edit data-place and grid-template-columns on the slide\'s <div data-place>', 'change-a-slide.md'],
  data: ['write one hidden line before </section>: <div data-words data-file="data/<table>.csv" hidden></div>', 'deck-basics.md'],
  motion: ['copy the motion\'s motion.js to support/motion/<name>.js and add its "motion" line to slides/page-map.json', 'look-and-motion.md'],
  effect: ['copy the effect\'s effect.css to support/motion/<name>.css and add its "transition", "transitions" or "builds" line to slides/page-map.json', 'look-and-motion.md'],
  theme: ['copy the theme\'s theme.css (and any theme-fonts.css and licence) to support/', 'look-and-motion.md'],
  fonts: ['copy the font set\'s fonts.css and licence to support/ and add "fonts": "support/fonts.css" to slides/page-map.json', 'look-and-motion.md'],
  'card-frame': ['copy the card frame\'s frame.css to support/card-frame.css and add "card_frame": "support/card-frame.css" to slides/page-map.json', 'look-and-motion.md'],
  'update-library': ['delete the deck\'s support/engine/ folder, then build', 'look-and-motion.md'],
};
const removedLine = cmd => `deck.js ${cmd}${cmd === 'show' ? ' <library id>' : ''} was removed: ${REMOVED[cmd][0]}. The steps: references/${REMOVED[cmd][1]}. Nothing was written`;
function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const libraryShow = cmd === 'show' && rest.some(x => /^[A-Z]{2}-\d{2,}$/.test(x));   // show <deck> <slide> stays; show <library id> is gone
  if (Object.prototype.hasOwnProperty.call(REMOVED, cmd) && (cmd !== 'show' || libraryShow)) stop(removedLine(cmd));
  const a = parseArgs(rest);
  const run = {
    show: x => { if (x.pos.length !== 2) stop(`${ME} show <deck> <slide>: the figures a slide's words can follow`); showFigures(x); },
    list: cmdList, dev: cmdDev, check: cmdCheck, convert: cmdConvert,
    refill: () => stop(`refill is gone: nothing in a slide holds data now. Rerun the script that writes the data, then ${ME} build <deck> (references/refresh-the-data.md)`),
    build: x => {
      const d = deckOf(x.pos[0]), p = inDeck(d, 'page');
      if (x.opt.title) stop(`build --title is gone: the title is "title" in ${inDeck(d, 'map')}. Edit it there (30 characters at most), then ${ME} build. Nothing was built`);
      build(d);
    } }[cmd];
  if (!run) { console.log(fs.readFileSync(__filename, 'utf8').match(/\/\*\*([\s\S]*?)\*\//)[1].replace(/^ \* ?/gm, '').trim()); process.exit(cmd ? 1 : 0); }
  run(a);
}
module.exports = { resolveDeck, devPage, writeText, CHECKER, spaceWarnings, SPACE };
if (require.main === module) main();
