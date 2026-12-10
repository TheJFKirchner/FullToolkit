#!/usr/bin/env node
/**
 * deck.js: builds, checks and lists the slide deck in the folder this file sits in, made of design-library pieces, kept in grouped
 * files. No dependencies (Node.js only, no npm install). Run from the deck folder; every command works on this folder:
 *
 *   node deck.js build                      runs each visual script on its data; new data: rerun the data script, build.
 *                                           Exit 1 when it lists anything to fix (the page is still written); warnings alone: 0
 *   node deck.js check [--browser <path>]
 *   node deck.js list
 *   node deck.js show <slide> [--diffs]
 *       the figures a slide's words can follow ({largest:$short}, {row[West]}, {diff[West,East]} ...): each with its value now
 *   node deck.js dev [--port N]             the deck in dev mode on 127.0.0.1: labels, marks, click a text to reword it
 *   node deck.js convert                    an earlier deck to the current one: files loose at its root moved into slides/ and support/; an old-form
 *       deck (no page-map.json, data copied into slides, static charts, typed tables) to the page map and visual scripts. A second run changes nothing
 *   node screenshot.js                      pictures of the slides (beside this file)
 *   --library <folder> on any command       where the design library is, when it cannot be found; recorded once as "library" in
 *                                           slides/page-map.json, so later commands find it without the flag
 *
 * The tool is this deck's own copy: deck.js and screenshot.js here, and support/tool/ (dev-client.js, format.js, the plain slide
 * templates). It is the presentation skill's starter-deck/, copied with the deck; to refresh it, copy those files from the starter over
 * these, file over file; nothing else changes. Everything else is by hand (references/add-a-slide.md, change-a-slide.md,
 * look-and-motion.md): copy the skill's starter-deck/ folder whole to decks/<name>/, write "title" in its slides/page-map.json, then copy
 * library files in (a visual as a block of slides/<name>.visual.js, a library slide's slide.html among the slides of slides/<name>.html and
 * its slide.css into slides/slides.css, a plain slide from support/tool/plain-slide.html, look files and motions to support/) and edit
 * them; build and check name every step left undone.
 * page-map.json "purpose": { slide id: sentence }. The deck folder (this file's own) holds presentation.html, slides/
 * and support/ (LAYOUT in this file). slides/page-map.json holds the deck's title, its theme file (support/theme.css) and its slide ids in
 * order. Grouped files (see "grouped files" below): every slides/*.html holds <section id="..."> slides, every slides/*.visual.js their
 * pictures as blocks under lines // ==== <block id> ====, a spot names its block (data-visual="<id>"), every slides/*.css is the slides'
 * styles. support/ holds the look files, motions and the shared drawing code
 * (support/engine/). Slide effects, from page-map.json: "transition" (none, fade, slide, or support/motion/<name>.css), "transitions"
 * { slide: effect }, "builds" { slide: [spot, ...] } (parts appear one click each; support/motion/fade-in.css). presentation.html is built
 * from those files. Visual scripts: the design-plus skill's references/writing-a-picture.md. Engine adapted from github.com/ryanbbrown/revealjs-skill (MIT).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const http = require('http');
const { pathToFileURL } = require('url');

/* The deck is the folder this file sits in: the tool travels with it (TOOL_DIR holds the rest of it), so its commands name no path
   outside the deck. */
const HERE = __dirname;
const TOOL_DIR = path.join(HERE, 'support', 'tool');
/* The skill's starter-deck/ is where this file is copied from: an empty deck to copy whole to decks/<name>/ with an ordinary folder
   copy: the tool, its map (a title still to write), theme, fonts and styles. It holds no shared drawing files: the copy's first build
   brings the library's current ones in (refreshHost), so it never goes stale against them. Its title starts STARTER_TITLE until
   written (checkStatic counts it). Never built in place: it is told by its name and the SKILL.md beside it. */
const isStarter = dir => path.basename(path.resolve(dir)) === 'starter-deck' && fs.existsSync(path.join(path.resolve(dir), '..', 'SKILL.md'));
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
/* How a command is typed: node deck.js from the deck folder (the form the skill teaches); from elsewhere, the path to this file. */
const typedCmd = f => { const r = path.relative(process.cwd(), path.join(HERE, f)); return r === f ? `node ${f}` : `node "${r.split(path.sep).join('/')}"`; };
const ME = typedCmd('deck.js'), SHOT = typedCmd('screenshot.js');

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
  built: 'support/tool/last-build.json',    // the tool's own note of when the page was last built, when that build left the page untouched (markBuilt)
};
const HOST_FILES = ['host-runtime.js', 'host-motion.js', 'host.css'];   // the library's shared files: the same names in reports, dashboards and the library
const LIBS_FILE = 'host-libraries.json';                                // the deck's own copy of the pinned drawing-library addresses
const TOOL_FILES = ['item.js', 'pieces.js', 'wording.json'];             // the library code a build reads (build, dev, list, check, show <slide>)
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
const CONVERT_LINE = dir => `${dir} is in the earlier deck layout (its files loose beside presentation.html). Move them into slides/ and support/ once: ${ME} convert`;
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
  if (!map) stop(`${dir} has no ${MAP_FILE}: it is an old-form deck. Run once: ${ME} convert`);
  if (CONVERTING) {   // convert: the per-file form it knows, one slides/<name>.html per slide
    const have = new Set(diskSlides(dir)), gone = map.slides.filter(n => !have.has(`${n}.html`));
    if (gone.length) stop(`${MAP_FILE} lists ${gone.map(n => `"${n}"`).join(', ')} but slides/ has no ${gone.map(n => `${n}.html`).join(', ')}. Fix the name in "slides", or delete its line`);
    return map.slides.map(n => `${n}.html`);
  }
  needGrouped(dir);
  const idx = slideIndex(dir), gone = map.slides.filter(n => !idx.byId.has(n));
  if (gone.length) stop(`${MAP_FILE} lists ${gone.map(n => `"${n}"`).join(', ')} but no ${LAYOUT.slides}/*.html holds ${gone.map(n => `<section id="${n}">`).join(', ')}. Fix the id in "slides", or delete its line`);
  return map.slides.map(n => slideKey(idx.byId.get(n)));
}
/* Slides the map does not list: not built, named by list and build. */
function unlistedSlides(dir) {
  const map = readMap(dir);
  if (!map || !fs.existsSync(inDeck(dir, 'slides')) || CONVERTING) return [];
  const listed = new Set(map.slides);
  return slideIndex(dir).list.filter(s => !listed.has(s.id)).map(slideKey);
}
const unlistedLine = f => `${LAYOUT.slides}/${f}: not in ${MAP_FILE}, so it is not shown: add "${nameOf(f)}" to "slides" there, or delete the slide`;
function readSlide(dir, f) {
  const text = slideText(dir, f);
  const open = text.match(/<section\b([^>]*)>/);
  return { file: f, text, id: open ? (open[1].match(/\bid="([^"]*)"/) || [])[1] || '' : '', attrs: open ? open[1] : '' };
}
function findSlide(dir, files, key) {
  if (key === undefined) stop('say which slide: its number or its id (deck.js list shows them)');
  const k = String(key);
  let i = /^\d+$/.test(k) ? Number(k) - 1 : files.findIndex(f => f === k || nameOf(f) === k);
  if (i < 0) i = files.findIndex(f => readSlide(dir, f).id === k || nameOf(f).replace(/^\d+[a-z]?-/, '') === k);
  if (i < 0 || i >= files.length) stop(`no slide "${k}". ${ME} list shows them`);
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
/* Where the library is, in this order: --library <folder>; the "library" line of the deck's own page-map.json (recordLibrary writes
   it when --library names a real library); a design-library folder beside a .claude folder found walking up from the deck; last, a
   "Design library:" line a person wrote in their own CLAUDE.md. A deck that has built once needs none: it reads its own copies
   (LAYOUT.engine); only checks against the library's sample words, a map or a host file still missing want it. */
let LIB_GIVEN = null;   // --library <folder> on any command: tried first wherever the library is looked for
const isLibrary = c => { try { return fs.existsSync(inLib(c, 'item.js')); } catch (e) { return false; } };
let LIB_GONE_SAID = false;   // the recorded library is missing: said once a run
/* The map's "library" line: { raw, folder } (folder resolved from the deck folder), or null. Never stops: a map that does not parse
   is named by the command itself. */
function recordedLibrary(dir) {
  try {
    const m = JSON.parse(fs.readFileSync(inDeck(dir, 'map'), 'utf8'));
    if (m && typeof m.library === 'string' && m.library.trim()) return { raw: m.library, folder: path.resolve(dir, fixPath(m.library.trim())) };
  } catch (e) { /* no map, or not valid */ }
  return null;
}
/* The place a top-level key's value sits in a JSON object's text: [start, end] of the value, or null. Strings and nesting skipped. */
function topValueAt(text, key) {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1; while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      const name = text.slice(i + 1, j);
      if (depth === 1 && /^\s*:/.test(text.slice(j + 1))) {
        if (name === key) {
          const v = j + 1 + text.slice(j + 1).match(/^\s*:\s*/)[0].length;
          if (text[v] !== '"') return null;
          let e = v + 1; while (e < text.length && text[e] !== '"') e += text[e] === '\\' ? 2 : 1;
          return [v, e + 1];
        }
      }
      i = j; continue;
    }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth--;
  }
  return null;
}
/* --library <folder> naming a real library: written once into the deck's slides/page-map.json as "library" (relative to the deck
   folder when on the same drive), so later commands find it with no flag. Only that line of the map changes; nothing is written
   when it already names that folder. The starter deck is never written into. */
function recordLibrary(dir, given) {
  if (!given || isStarter(dir) || !fs.existsSync(inDeck(dir, 'map'))) return;
  const want = path.resolve(given);
  if (!isLibrary(want)) { console.log(`warning: --library ${given} is not a design library (no item.js in it or in its support/ folder): not recorded in ${MAP_FILE}`); return; }
  const had = recordedLibrary(dir);
  if (had && samePath(had.folder, want)) return;
  const sameDrive = path.parse(path.resolve(dir)).root.toLowerCase() === path.parse(want).root.toLowerCase();
  const value = (sameDrive ? path.relative(path.resolve(dir), want) : want).split(path.sep).join('/');
  const file = inDeck(dir, 'map');
  let text, parsed;
  try { text = fs.readFileSync(file, 'utf8'); parsed = JSON.parse(text); } catch (e) { return; }   // not valid JSON: the command names it
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
  const eol = /\r\n/.test(text) ? '\r\n' : '\n', at = topValueAt(text, 'library');
  let out;
  if (at) out = text.slice(0, at[0]) + JSON.stringify(value) + text.slice(at[1]);
  else {
    const indent = (text.match(/\{\s*?\r?\n([ \t]+)"/) || [])[1] || '  ', line = `${indent}"library": ${JSON.stringify(value)}`, t = topValueAt(text, 'title');
    if (t && /^\s*,/.test(text.slice(t[1]))) { const c = text.indexOf(',', t[1]) + 1; out = text.slice(0, c) + eol + line + ',' + text.slice(c); }
    else if (t) out = text.slice(0, t[1]) + ',' + eol + line + text.slice(t[1]);
    else { const b = text.indexOf('{') + 1; out = text.slice(0, b) + eol + line + (Object.keys(parsed).length ? ',' : '') + text.slice(b); }
  }
  try { const back = JSON.parse(out); if (back.library !== value) return; } catch (e) { return; }   // never write a map that does not read back
  const wasCurrent = fs.existsSync(inDeck(dir, 'page')) && !newestSource(dir, builtAt(dir));
  try { fs.writeFileSync(file, out); } catch (e) { console.log(`warning: could not write the library into ${MAP_FILE} (${e.message}); pass --library again next time`); return; }
  if (wasCurrent) markBuilt(dir);   // only the library line changed: the page is still as new as its files
  console.log(`Recorded the design library in ${MAP_FILE} ("library": "${value}"): later commands find it there without --library.`);
}
function findLibrary(dir, given, quiet) {
  const cands = [];
  if (given || LIB_GIVEN) cands.push(path.resolve(given || LIB_GIVEN));
  const rec = recordedLibrary(dir);
  if (rec) {
    if (isLibrary(rec.folder)) cands.push(rec.folder);
    else if (!LIB_GONE_SAID && !(given || LIB_GIVEN)) {
      LIB_GONE_SAID = true;
      console.log(`warning: ${MAP_FILE} says the design library is at "${rec.raw}", but there is no design library there now (moved or renamed?). Looking for it the other ways; to fix, pass --library <folder> once (it is recorded again) or delete the "library" line`);
    }
  }
  for (let d = path.resolve(dir); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.claude'))) cands.push(path.join(d, 'design-library'));
    if (d === path.dirname(d)) break;
  }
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
   its sibling), copied once with the other shared files. build, dev, list, check and show <slide> use it; convert uses the library. */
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
/* A slide's styles: every slides/*.css (slidesCss, with the grouped files). */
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

/* ---------------------------------------------------------------- grouped files: several slides in one words file, several pictures in one pictures file */
/* Words: every slides/*.html holds one or more <section id="..."> slides, each with its <!-- note: ... --> above it when it has one;
   outside the slides only comments and blank lines. A slide is found by its id across every words file; the map's "slides" lists ids.
   Inside the tool a slide is named by its key "<file>#<id>" (results.html#paid-by-month): messages print it as slides/<key>, with
   :<line> the line in that file. A slide's text, as every check reads it, is its whole file with everything outside the slide's own
   block blanked to spaces (line breaks kept), so a line number is the file's line and a place in it is the same place in the file.
   Pictures: every slides/*.visual.js holds blocks, each starting at a marker line // ==== <id> ==== and running to the next marker or
   the end; above the first marker only comment and blank lines. A block is what one visual file held before; "same as: <id>" reuses
   another block of the same file with its own header consts and notes. A spot names its block: data-visual="<block id>". */
const MARKER = /^\/\/ ==== ([A-Za-z0-9_.-]+) ====[ \t]*$/;
const MARKER_LIKE = /^\s*\/\/\s*={2,}.*={2,}\s*$/;   // a line meant as a marker but not written as one
const GROUP_WARN = [];
let CONVERTING = false;   // convert reads the per-file form it knows; every other command reads grouped files
const nameOf = f => String(f).replace(/^.*#/, '').replace(/\.html$/, '');   // a slide's key (or an older file name) as its name in the map
const blockRef = b => `${LAYOUT.slides}/${b.file}#${b.id}`;
const blockLine = (b, n) => `${blockRef(b)}:${(b.base || b).first + n - 1}`;   // line n of a block's picture as the line in its file
function folderTexts(dir, re) {
  const sd = inDeck(dir, 'slides');
  let names = [];
  try { names = fs.readdirSync(sd).filter(f => re.test(f)).sort(); } catch (e) { names = []; }
  const texts = names.map(n => fs.readFileSync(path.join(sd, n), 'utf8'));
  return { names, texts, key: `${dir}\u0000${names.map((n, i) => `${n}\u0000${texts[i]}`).join('\u0000')}` };
}
/* The header const statements at the top of a block's lines (from index `from`): [{ name, a, b }] (line indexes, b included), and the
   index of the first line that is neither blank, a comment nor a const statement. A statement runs until its brackets close. */
function constStatements(lines, from) {
  const out = [];
  let i = from || 0;
  while (i < lines.length) {
    const t = lines[i].trim();
    if (!t || t.startsWith('//')) { i++; continue; }
    const m = /^const\s+([A-Za-z_$][\w$]*)\s*=/.exec(t);
    if (!m) break;
    let depth = 0, q = null, j = i;
    for (; j < lines.length; j++) {
      const l = lines[j];
      for (let k = 0; k < l.length; k++) {
        const c = l[k];
        if (q) { if (c === '\\') k++; else if (c === q) q = null; continue; }
        if (c === '"' || c === "'" || c === '`') q = c;
        else if (c === '/' && l[k + 1] === '/') break;
        else if ('([{'.includes(c)) depth++;
        else if (')]}'.includes(c)) depth--;
      }
      if (q !== '`') q = null;   // only a template string runs on to the next line
      if (depth <= 0 && !q) break;
    }
    out.push({ name: m[1], a: i, b: Math.min(j, lines.length - 1) });
    i = j + 1;
  }
  return { stmts: out, end: i };
}
/* A "same as" block's picture: the other block's text, each const this block declares in place of the other's const of that name, its
   note lines in place of the other's. { text } or { faults }. */
function sameAsText(b, o) {
  const own = b.lines.slice(1), other = o.lines, faults = [];
  const mine = constStatements(own, 0);
  for (let i = mine.end; i < own.length; i++) {
    if (own[i].trim() && !own[i].trim().startsWith('//')) { faults.push(`${blockLine(b, i + 2)} a "same as" block holds only comment lines and header consts (const label = "platform";); this line is neither: give the picture a block of its own, or delete the line`); break; }
  }
  const theirs = constStatements(other, 0), have = new Map(theirs.stmts.map(s => [s.name, s]));
  mine.stmts.forEach(s => { if (!have.has(s.name)) faults.push(`${blockLine(b, s.a + 2)} const ${s.name}: ${o.id} has no const ${s.name} to replace (its header consts: ${[...have.keys()].join(', ') || 'none'}). Fix the name, or delete the line`); });
  if (faults.length) return { faults };
  const lines = other.slice();
  // where each line of the picture comes from, so a line number in it is said as a line of the file: [block, its line n]
  const origin = other.map((l, i) => [o, i + 1]), ownAt = i => [b, i + 2];
  const swaps = mine.stmts.map(s => ({ a: have.get(s.name).a, b: have.get(s.name).b, with: own.slice(s.a, s.b + 1), from: own.slice(s.a, s.b + 1).map((l, k) => ownAt(s.a + k)) }));
  const noteAt = []; own.forEach((l, i) => { if (/^\s*\/\/\s*note:/.test(l)) noteAt.push(i); });
  const notes = noteAt.map(i => own[i]);
  if (notes.length) {   // its note lines replace the other's (in the header): at the place of the other's first note, else under line 1
    const at = [], from = noteAt.map(ownAt);
    for (let i = 0; i < theirs.end; i++) if (/^\s*\/\/\s*note:/.test(other[i])) at.push(i);
    if (at.length) { swaps.push({ a: at[0], b: at[0], with: notes, from }); at.slice(1).forEach(i => swaps.push({ a: i, b: i, with: [], from: [] })); }
    else swaps.push({ a: 1, b: 0, with: notes, from });
  }
  swaps.sort((x, y) => y.a - x.a || y.b - x.b).forEach(s => { lines.splice(s.a, s.b - s.a + 1, ...s.with); origin.splice(s.a, s.b - s.a + 1, ...s.from); });
  return { text: lines.join('\n') + '\n', origin };
}
/* Every block of every slides/*.visual.js: { byId, list, faults }. A block: { id, file, marker (its line), first (first line of its
   text), lines, own (its text), text (the picture: its own, or for "same as" the composed one), sameAs, base, usedBy, faults }. */
let VIDX = null;
function visualIndex(dir) {
  const ft = folderTexts(dir, /\.visual\.js$/i);
  if (VIDX && VIDX.key === ft.key) return VIDX;
  const byId = new Map(), list = [], faults = [];
  ft.names.forEach((n, k) => {
    const lines = ft.texts[k].split('\n').map(l => l.replace(/\r$/, '')), marks = [];
    lines.forEach((l, i) => {
      const m = MARKER.exec(l);
      if (m) marks.push({ id: m[1], i });
      else if (MARKER_LIKE.test(l)) faults.push(`${LAYOUT.slides}/${n}:${i + 1} "${l.trim()}" is not a marker line as written: a block starts at a line // ==== <id> ==== (at the start of the line, four = each side, one space round the id; the id in letters, digits, _ - and .)`);
    });
    const pre = lines.slice(0, marks.length ? marks[0].i : lines.length).findIndex(l => l.trim() && !l.trim().startsWith('//'));
    if (pre !== -1) faults.push(`${LAYOUT.slides}/${n}:${pre + 1} holds code ${marks.length ? 'above its first marker line' : 'and no marker line'}: a pictures file holds blocks, each starting at a line // ==== <id> ====; above the first one only comment lines and blank lines (a note about the file). ${marks.length ? 'Put a marker line above it, or delete it' : 'Put a marker line naming the block above each picture'}`);
    marks.forEach((mk, j) => {
      let a = mk.i + 1, b = j + 1 < marks.length ? marks[j + 1].i : lines.length;
      while (a < b && !lines[a].trim()) a++;
      while (b > a && !lines[b - 1].trim()) b--;
      const body = lines.slice(a, b), sa = body.length ? /^\/\/\s*same as:\s*(\S+)\s*$/.exec(body[0].trim()) : null;
      const blk = { id: mk.id, file: n, marker: mk.i + 1, first: a + 1, lines: body, own: body.length ? body.join('\n') + '\n' : '', text: null, sameAs: sa ? sa[1] : null, base: null, usedBy: [], faults: [] };
      if (!body.length) blk.faults.push(`${blockRef(blk)} is empty: put the picture's script under its marker line (${LAYOUT.slides}/${n}:${mk.i + 1}), or delete the marker`);
      const was = byId.get(mk.id);
      if (was) faults.push(`${LAYOUT.slides}/${n}:${mk.i + 1} the block id "${mk.id}" is also used at ${LAYOUT.slides}/${was.file}:${was.marker}: give each block its own id (a slide's first picture takes the slide's id, another <slide id>.<spot>)`);
      else byId.set(mk.id, blk);
      list.push(blk);
    });
  });
  list.forEach(b => {
    if (!b.sameAs) { b.text = b.own; return; }
    const o = byId.get(b.sameAs), R = blockRef(b);
    if (!o) { b.faults.push(`${R}: "same as: ${b.sameAs}" names no block: no ${LAYOUT.slides}/*.visual.js has a line // ==== ${b.sameAs} ====. Fix the id`); return; }
    if (o.file !== b.file) { b.faults.push(`${R}: "same as: ${b.sameAs}" names a block in ${LAYOUT.slides}/${o.file}; a block reuses only a block of its own file (${LAYOUT.slides}/${b.file}): move one of the two, or copy the picture into this block`); return; }
    if (o.sameAs) { b.faults.push(`${R}: "same as: ${b.sameAs}" names a block that is itself a "same as" (of ${o.sameAs}): name the block that holds the picture, // same as: ${o.sameAs}`); return; }
    if (o === b) { b.faults.push(`${R}: "same as" names the block itself: name another block of ${LAYOUT.slides}/${b.file}`); return; }
    const r = sameAsText(b, o);
    if (r.faults) { b.faults.push(...r.faults); return; }
    b.text = r.text; b.base = o; b.origin = r.origin; o.usedBy.push(b.id);
  });
  VIDX = { key: ft.key, byId, list, faults };
  return VIDX;
}
const blockOf = (dir, id) => visualIndex(dir).byId.get(id) || null;
/* A run check's "(line N)", N a line of the block's picture, said as the line in the pictures file; for a "same as" block, a line of
   the reused block is said as "(in <reused id>, line N of <file>)". One number for one error, whichever command says it. */
function fileLines(blk, msg) {
  return String(msg).replace(/\(line (\d+)\)/g, (all, n) => {
    const at = blk.origin ? blk.origin[+n - 1] : [blk, +n];
    if (!at) return all;
    const [b, k] = at, line = b.first + k - 1;
    return b === blk ? `(line ${line})` : `(in ${b.id}, line ${line} of ${LAYOUT.slides}/${b.file})`;
  });
}
/* Every slide of every slides/*.html: { list, byId, byKey, faults, earlier }. A slide: { id, file, start (its block: its note, else its
   <section>), secStart, end (after </section>), line, text (the whole file) }. earlier: the files that still name a picture file
   (data-visual-file), the form of one file per slide. */
let SIDX = null;
function slideIndex(dir) {
  const ft = folderTexts(dir, /\.html$/i);
  if (SIDX && SIDX.key === ft.key) return SIDX;
  const list = [], byId = new Map(), byKey = new Map(), faults = [], earlier = [];
  ft.names.forEach((n, k) => {
    const text = ft.texts[k], F = `${LAYOUT.slides}/${n}`;
    const ev = text.match(/\bdata-visual-file="([^"]+)"/);
    if (ev) earlier.push({ file: n, visual: unesc(ev[1]) });
    const re = /<!--[\s\S]*?(?:-->|$)|<section\b(?:[^>"']|"[^"]*"|'[^']*')*>|<\/section\s*>/gi;
    let depth = 0, pos = 0, note = null, blockStart = 0, secStart = 0, open = '', said = false, m;
    const gap = upTo => { const g = text.slice(pos, upTo); if (g.trim() && !said) { said = true; faults.push(`${F}:${lineAt(text, pos + g.search(/\S/))} holds something outside a slide: a words file holds <section> slides, and between them only comments and blank lines. A slide's styles go in ${LAYOUT.slides}/slides.css; move it inside a <section>, or delete it`); } return !g.trim(); };
    while ((m = re.exec(text))) {
      const t = m[0];
      if (depth === 0) {
        if (!gap(m.index)) note = null;
        if (t.startsWith('<!--')) { note = /^<!--\s*note:/.test(t) ? m.index : null; pos = m.index + t.length; continue; }   // a note belongs to the slide under it
        if (/^<\/section/i.test(t)) { faults.push(`${F}:${lineAt(text, m.index)} a </section> closes no slide: delete it`); pos = m.index + t.length; note = null; continue; }
        depth = 1; secStart = m.index; open = t; blockStart = note !== null ? note : m.index; note = null;
        continue;
      }
      if (t.startsWith('<!--')) continue;
      if (/^<section/i.test(t)) { depth++; continue; }
      if (--depth === 0) {
        const end = m.index + t.length, id = (open.match(/\bid="([^"]*)"/) || [])[1] || '';
        pos = end;
        const s = { id, file: n, start: blockStart, secStart, end, line: lineAt(text, blockStart), text };
        if (!id) { faults.push(`${F}:${lineAt(text, secStart)} a slide has no id: give its <section> one, id="<name>" (letters, digits, - and _), the name ${MAP_FILE} "slides" lists`); continue; }
        const was = byId.get(id);
        if (was) { faults.push(`${F}:${lineAt(text, secStart)} the slide id "${id}" is also used at ${LAYOUT.slides}/${was.file}:${lineAt(was.text, was.secStart)}: give each slide its own id`); continue; }
        byId.set(id, s); byKey.set(`${n}#${id}`, s); list.push(s);
      }
    }
    if (depth > 0) faults.push(`${F}:${lineAt(text, secStart)} a <section> has no </section>: close the slide`);
    else gap(text.length);
  });
  SIDX = { key: ft.key, list, byId, byKey, faults, earlier };
  return SIDX;
}
const slideKey = s => `${s.file}#${s.id}`;
const blank = t => t.replace(/[^\r\n]/g, ' ');
const slideBlock = s => s.text.slice(s.start, s.end);   // the slide's own bytes in its file: its note and its <section>
/* A slide's text as the checks read it: its file, everything outside its block blanked (same length, same lines). A key with no #
   (convert's per-file form) is the file itself. */
function slideText(dir, f) {
  if (!String(f).includes('#')) return fs.readFileSync(inDeck(dir, 'slides', f), 'utf8');
  const s = slideIndex(dir).byKey.get(f);
  if (!s) stop(`no slide ${LAYOUT.slides}/${f}: ${ME} list shows them`);
  return blank(s.text.slice(0, s.start)) + slideBlock(s) + blank(s.text.slice(s.end));
}
const blockVersion = (dir, f) => { const s = slideIndex(dir).byKey.get(f); return s ? fileVersion(slideBlock(s)) : null; };   // a save is refused when this slide's own block changed since the page loaded
/* The earlier form, one file per slide (a spot naming its picture file): build, check, list, show and dev stop here. */
function needGrouped(dir) {
  if (CONVERTING) return;
  const e = slideIndex(dir).earlier;
  if (!e.length) return;
  stop(`${dir} is in the earlier deck form, one file per slide: ${LAYOUT.slides}/${e[0].file} names its picture file (data-visual-file="${e[0].visual}")${e.length > 1 ? `, and ${e.length - 1} more slide file${e.length === 2 ? '' : 's'} do the same` : ''}. This tool reads grouped files: slides/<name>.html holds several <section> slides, slides/<name>.visual.js their pictures as blocks, each under a line // ==== <block id> ====, and a spot names its block: <div data-spot="chart" data-visual="<block id>"></div>. Regroup the deck by hand into that form; nothing was written`);
}
/* Faults of the grouped files (counted with the problems) and their warnings (GROUP_WARN: information, never counted). */
function groupProblems(dir, files) {
  GROUP_WARN.length = 0;
  const si = slideIndex(dir), vi = visualIndex(dir), out = [...si.faults, ...vi.faults];
  vi.list.forEach(b => out.push(...b.faults));
  const order = files.map(nameOf);
  [...new Set(si.list.map(s => s.file))].forEach(n => {
    const mine = si.list.filter(s => s.file === n && order.includes(s.id)).map(s => s.id), want = order.filter(id => mine.includes(id));
    if (mine.join('\n') !== want.join('\n')) GROUP_WARN.push(`${LAYOUT.slides}/${n}: its slides are not in the order ${MAP_FILE} "slides" shows them (here: ${mine.join(', ')}; the map: ${want.join(', ')}). The map sets the order; put them in the same order in the file`);
  });
  si.list.forEach(s => { const n = (slideBlock(s).match(/\n/g) || []).length + 1; if (n > 40) GROUP_WARN.push(`${LAYOUT.slides}/${slideKey(s)}: the slide's block is ${n} lines, over 40: layout and styles belong in ${LAYOUT.slides}/slides.css`); });
  return out;
}
/* Every slides/*.css, in name order: in the page once each (the skill teaches one, slides/slides.css). */
function slidesCss(dir) { const ft = folderTexts(dir, /\.css$/i); return ft.texts.map(t => t.trim()).filter(Boolean); }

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
const VISUAL_SPOT = /<div\b[^>]*\bdata-visual="([^"]+)"[^>]*>/g;   // a spot naming its picture's block
function namedVisuals(dir, f) {   // the block ids a slide's spots name (data-visual), in page order
  let t; try { t = slideText(dir, f); } catch (e) { return []; }
  return [...new Set([...t.matchAll(VISUAL_SPOT)].map(m => unesc(m[1])).filter(Boolean))];
}
function copyMaps(dir) {
  const map = readMap(dir);
  if (!map) return;
  const want = new Set();
  let files = []; try { files = slideFiles(dir); } catch (e) { return; }
  files.forEach(f => namedVisuals(dir, f).forEach(v => { const b = blockOf(dir, v); if (b && b.text) mapsOfText(b.text).forEach(x => want.add(x)); }));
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
/* Where one note's "commentary" string sits in the words file's text: { s, e } (from its opening quote to just past its closing
   one), or null. A small reader of the JSON that keeps each value's place, so a dev mode save replaces those characters only. */
function noteWordsAt(text, id) {
  let i = 0;
  const ws = () => { while (i < text.length && /[\s﻿]/.test(text[i])) i++; };
  const str = () => { const s = i++; while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1; i++; return { s, e: i }; };
  const val = () => {
    ws();
    const s = i, c = text[i];
    if (c === '{' || c === '[') {
      const obj = c === '{', kids = obj ? {} : [];
      i++; ws();
      while (i < text.length && text[i] !== (obj ? '}' : ']')) {
        if (obj) { const k = str(); ws(); i++; kids[JSON.parse(text.slice(k.s, k.e))] = val(); } else kids.push(val());
        ws(); if (text[i] === ',') { i++; ws(); }
      }
      i++;
      return { s, e: i, kids };
    }
    if (c === '"') return str();
    while (i < text.length && !/[\s,\]}]/.test(text[i])) i++;
    return { s, e: i };
  };
  try {
    const items = ((val().kids || {}).items || {}).kids;
    const it = Array.isArray(items) && items.find(x => x.kids && x.kids.id && text[x.kids.id.s] === '"' && JSON.parse(text.slice(x.kids.id.s, x.kids.id.e)) === id);
    const w = it && it.kids.commentary;
    return w && text[w.s] === '"' ? { s: w.s, e: w.e } : null;
  } catch (e) { return null; }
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
    const f = `${LAYOUT.slides}/${p.file}`;
    const srcs = [[f, slideText(dir, p.file), 0]].concat(namedVisuals(dir, p.file).map(id => blockOf(dir, id)).filter(b => b && b.text)
      .map(b => [blockRef(b), b.text, (b.base || b).first - 1]));   // a picture's note token: its block, at its line in the file
    srcs.forEach(([name, text, off]) => { for (const m of text.matchAll(NOTE_TOKEN)) {
      used.add(m[1]);
      if (notes.error || notes.map[m[1]]) continue;
      if (!notes.exists) { first.push(`${name}:${lineAt(text, m.index) + off} note: [[${m[1]}]]`); continue; }
      out.push(`${name}:${lineAt(text, m.index) + off} note: [[${m[1]}]] has no item in ${NOTES_FILE}`);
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
    ? `${MAP_FILE} lists fonts "${name}" but ${f} is not there. Copy a font set in: design-library/items/font-sets/<FS id>-<name>.css to ${name} (a set that is a folder: its fonts.css, with its licence (.txt) beside it in ${LAYOUT.support}/) (references/look-and-motion.md); or remove the line`
    : `${MAP_FILE} lists ${key} "${name}" but ${f} is not there. Copy a card frame in: design-library/items/card-frames/<CF id>-<name>.css to ${name} (references/look-and-motion.md); or remove the line`);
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
  (parts || []).forEach(p => { const id = (p.section.match(/<section\b[^>]*\bid="([^"]*)"/) || [])[1]; if (id) idOf[nameOf(p.file)] = id; });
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
  const names = files.map(nameOf), out = {};
  for (const [key, v] of Object.entries(raw)) {
    const at = key.indexOf('.'), slide = at === -1 ? key : key.slice(0, at), spot = at === -1 ? '' : key.slice(at + 1);
    if (!names.includes(slide)) stop(`${MAP_FILE}: "motion" names the slide "${slide}", which is not in the deck's slides. Fix the name, or delete the line`);
    const kind = typeof v === 'string' ? v : v && v.kind;
    if (typeof kind !== 'string' || !/^[a-z][a-z0-9-]*$/.test(kind)) stop(`${MAP_FILE}: the motion for "${key}" has no name (a string, or an object with "kind")`);
    if (!fs.existsSync(inDeck(dir, 'motion', `${kind}.js`))) { const lf = libFolderOf(dir, 'motion', kind); stop(`${MAP_FILE}: the motion "${kind}" (slide "${key}") has no file ${LAYOUT.motion}/${kind}.js in the deck. Copy it in: design-library/items/motion/${lf || `MO-..-${kind}.js`} to ${LAYOUT.motion}/${kind}.js (a motion's file takes the name after its id${lf ? '' : '; the library\'s support/index/motion.md lists them'}; references/look-and-motion.md)`); }
    const settings = typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'kind')) : {};
    (out[slide] = out[slide] || {})[spot] = { kind, settings };
  }
  return out;
}
/* A slide's text with data-motion (and data-motion-settings) on its visual boxes. */
function withMotions(mm, file, text) {
  const slide = nameOf(file), mine = mm[slide];
  if (!mine) return text;
  const used = new Set();
  let out = text;
  for (const m of [...text.matchAll(VISUAL_SPOT)].reverse()) {
    const spot = (m[0].match(/\bdata-spot="([^"]*)"/) || [])[1] || '', e = mine[spot] || mine[''];
    if (!e) continue;
    used.add(mine[spot] ? spot : '');
    const extra = ` data-motion="${e.kind}"${Object.keys(e.settings).length ? ` data-motion-settings='${JSON.stringify(e.settings).replace(/'/g, '&#39;')}'` : ''}`;
    out = out.slice(0, m.index + m[0].length - 1) + extra + '>' + out.slice(m.index + m[0].length);
  }
  const lost = Object.keys(mine).filter(k => !used.has(k));
  if (lost.length) stop(`${MAP_FILE}: "motion" line "${slide}${lost[0] ? '.' + lost[0] : ''}": the slide ${LAYOUT.slides}/${file} has no chart, table or figure ${lost[0] ? `spot "${lost[0]}"` : 'box'} to move`);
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
  const map = readMap(dir) || {}, names = files.map(nameOf);
  const fx = { deck: 'slide', slides: {}, builds: {}, files: [], mapped: FX_KEYS.some(k => map[k] !== undefined) };
  if (!fx.mapped) return fx;
  const effect = (name, where) => {
    if (typeof name !== 'string' || !/^[a-z][a-z0-9-]*$/.test(name)) stop(`${MAP_FILE}: ${where} has no effect name: write one of ${BUILT_IN_FX.join(', ')}, or the name of a file in ${LAYOUT.motion}/`);
    if (BUILT_IN_FX.includes(name)) return name;
    const f = fxFile(dir, name);
    if (!fs.existsSync(f)) { const lf = libFolderOf(dir, 'effects', name); stop(`${MAP_FILE}: ${where} asks for the effect "${name}", which is neither built in (${BUILT_IN_FX.join(', ')}) nor a file ${LAYOUT.motion}/${name}.css in the deck. Fix the name, or copy the file in from the design library: design-library/items/effects/${lf || `FX-..-${name}.css`} to ${LAYOUT.motion}/${name}.css (an effect's file takes the name after its id${lf ? '' : '; the library\'s support/index/effects.md lists them'}; references/look-and-motion.md)`); }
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
    if (Object.keys(fx.builds).length && !fs.existsSync(fxFile(dir, BUILD_FX))) stop(`${MAP_FILE}: "builds" needs the build effect "${BUILD_FX}", which is not a file ${LAYOUT.motion}/${BUILD_FX}.css in the deck. Copy it in from the design library: design-library/items/effects/${libFolderOf(dir, 'effects', BUILD_FX) || `FX-..-${BUILD_FX}.css`} to ${LAYOUT.motion}/${BUILD_FX}.css (references/look-and-motion.md); or delete the "builds" line`);
    if (Object.keys(fx.builds).length) fx.files.push(BUILD_FX);
  }
  return fx;
}
/* A slide's text with its effect on the <section> (data-transition) and its build on its parts: each element of a listed spot gets
   class="fragment custom", data-build and data-fragment-index (its place in the list). Dev mode (noBuilds): no builds, every part shown. */
function withFx(fx, file, text, noBuilds) {
  const slide = nameOf(file), t = fx.slides[slide], parts = noBuilds ? null : fx.builds[slide];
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
  const texts = files.map(f => slideText(dir, f));
  files.forEach((f, i) => { const s = splitSlide(texts[i], f).section; if (oldForm(s)) stop(`${LAYOUT.slides}/${f} is in an old form: ${staticSpots(s).length ? 'a static chart or typed table sits in a spot' : 'its chart, table or words\' data was copied into the slide'}. Convert the deck once: ${ME} convert`); });
  needNewForm(dir);
  const mm = motionMap(dir, files), fx = slideFx(dir, files, texts);
  const parts = files.map((f, i) => splitSlide(applyNotes(withVisuals(dir, withFx(fx, f, withMotions(mm, f, fillText(texts[i], { dev: !!(opt && opt.dev) }).text), !!(opt && opt.dev))), NOTES.map), f));   // placeholders filled from the slide's data; each visual's box with its script and rows; the map's effects
  const ownCss = slidesCss(dir);   // every slides/*.css, once each, after the slides' own <style> blocks
  const uniq = a => [...new Set(a)];
  const moving = parts.some(p => /data-trigger="manual"/.test(p.section));
  if (moving && !fs.existsSync(mo)) stop(`${mo} is missing and no design library was found to copy it from`);
  const pinned = pinnedScripts(dir) || [];   // any other script address stays out of the deck; checkStatic says so
  const loads = uniq(files.flatMap(f => namedVisuals(dir, f))
    .filter((x, i, a) => a.indexOf(x) === i).flatMap(x => (visualOf(dir, x) || { header: { loads: [] } }).header.loads));   // a freeform visual's drawing library (// loads:), for every visual a slide names
  const map = readMap(dir), themeFile = map && map.theme ? map.theme : null;
  if (themeFile && !fs.existsSync(path.join(dir, themeFile))) stop(`${MAP_FILE} names the theme file "${themeFile}" but ${path.join(dir, themeFile)} is not there. Copy a theme in: design-library/items/themes/<TH id>-<name>.css to ${themeFile} (a theme with its own font is a folder: its theme.css, and its theme-fonts.css and licence to ${LAYOUT.support}/; references/look-and-motion.md)`);
  const cf = cardFrames(dir, map, parts);
  const html = shell({
    title: titleOf(dir),
    theme: themeFile,
    fonts: themeFile && fs.existsSync(inDeck(dir, 'themeFonts')) ? LAYOUT.themeFonts : null,
    setFonts: fontsFile(dir, map),
    frameFiles: cf.files, frameScript: cf.script,
    fx, fxCss: fxCss(dir, fx),
    css: uniq(parts.flatMap(p => p.styles).concat(ownCss)).join('\n'),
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
  if (isStarter(dir)) stop(`${dir} is the starter deck itself, kept empty for copying. Copy the whole folder to decks/<name>/ with an ordinary folder copy, write "title" in its ${MAP_FILE}, then build the copy. Nothing was built`);
  refreshHost(dir);
  const { html, parts, files } = render(dir);
  // slide files and host copies checked out with CRLF come in beside LF text: one ending, unwritten when unchanged. An unchanged page
  // keeps its bytes and its saved time (a syncing folder sends nothing); when a file it is made from is newer than the last build, the
  // build's moment goes into the tool's own note instead (markBuilt), so screenshot.js knows the page is as new as its files (staleLine)
  if (!writeText(inDeck(dir, 'page'), html) && newestSource(dir, builtAt(dir))) markBuilt(dir);
  let problems = checkStatic(dir, parts);
  if (quiet) return problems;
  // the same list check counts: its commentary lines too, so build and check never disagree on what is to fix
  problems = problems.concat(commentaryProblems(dir, slideFiles(dir), findLibrary(dir, null, true) || toolsFolder(dir)));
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
  console.log(`\nNext: ${ME} check   then   ${SHOT}`);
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
    W.unfilled.forEach(r => { const m = r.exec(t); if (m && !(FILL_SPOT.test(spot) && new RegExp(`^(?:${FIG_SRC}|${PH_SRC})$`).test(m[0]))) hits.push([`unfilled "${m[0]}"`, m.index]); });   // a placeholder left in a words spot has its own line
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
    const text = slideText(dir, f), p = splitSlide(text, f);
    if (!p.section) return;
    let visual = null;
    const notes = [];
    walk(parse(p.section), n => {
      if (n.raw !== undefined) return false;
      const spot = attr(n, 'data-spot') || '', vf = attr(n, 'data-visual');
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
/* Warnings from the visuals' run checks (too many series or points): shown, never counted. */
const VIS_WARN = [];
const visWarnings = () => { const w = [...new Set(VIS_WARN)], g = [...new Set(GROUP_WARN)];
  return (w.length ? `\n${w.length} visual warning${w.length === 1 ? '' : 's'} (information, not counted above):\n${w.map(x => '  ' + x).join('\n')}` : '') +
    (g.length ? `\n${g.length} file warning${g.length === 1 ? '' : 's'} (information, not counted above):\n${g.map(x => '  ' + x).join('\n')}` : ''); };
function checkStatic(dir, parts) {
  VIS_WARN.length = 0;
  const out = [], ids = {}, libFolder = findLibrary(dir, null, true) || toolsFolder(dir), pinned = pinnedScripts(dir), named = new Set();
  const unlisted = unlistedSlides(dir), deckMap = readMap(dir) || {}, mapTitle = deckMap.title;
  unlisted.forEach(f => out.push(unlistedLine(f)));
  groupProblems(dir, parts.map(p => p.file)).forEach(x => out.push(x));
  if (typeof mapTitle === 'string' && mapTitle.length > 30) out.push(`${MAP_FILE}: the title is ${mapTitle.length} characters; the bottom bar takes 30 at most`);
  if (typeof mapTitle === 'string' && (!mapTitle.trim() || STARTER_TITLE.test(mapTitle))) out.push(`${MAP_FILE}: the deck has no title yet ("${mapTitle}"): write it in "title", 30 characters at most (it shows in the bottom bar)`);
  purposeProblems(deckMap).forEach(x => out.push(x));
  drawsWarnings(dir, deckMap).forEach(x => VIS_WARN.push(x));
  mapPieceProblems(dir, deckMap, parts).forEach(x => out.push(x));
  lookProblems(dir, deckMap).forEach(x => out.push(x));
  parts.forEach(p => {
    const f = `${LAYOUT.slides}/${p.file}`;
    if (p.bad) { out.push(`${f}: ${p.bad}`); return; }
    (p.srcs || []).filter(u => !pinned || !pinned.includes(u)).forEach(u => out.push(`${f}: <script src="${u}"> is not loaded: ${pinned
      ? 'a slide loads only the pinned drawing-library files listed in the design library\'s support/item.js LIBRARIES (a new library: add its row there)'
      : 'no design library was found to check it against the pinned files in its support/item.js LIBRARIES'}`));
    const text = slideText(dir, p.file);
    const id = nameOf(p.file);   // ids missing or used twice: groupProblems
    const noteLines = (slideNoteRange(text) || { lines: new Set() }).lines;   // a note is not slide words
    text.split('\n').forEach((l, i) => {
      if (noteLines.has(i + 1)) return;
      if (/WORD/.test(l)) out.push(`${f}:${i + 1} to reword: ${l.trim().slice(0, 110)}`);
      else if (/\bMANUAL:/.test(l)) out.push(`${f}:${i + 1} ${l.trim().replace(/^<!--\s*|\s*-->$/g, '').slice(0, 200)}`);
      else if (/\bdata-sample\b/.test(l)) out.push(`${f}:${i + 1} sample values from the library: put a visual in this part by hand (a library chart, table or hero card's .visual.js copied as a block // ==== <slide id> ==== into slides/<name>.visual.js and named in the spot, data-visual="<slide id>", its const file naming this deck's data; references/change-a-slide.md), then delete data-sample`);
      else if (SAMPLE.test(l) && !/application\/json|^\s*[{"]/.test(l)) out.push(`${f}:${i + 1} library sample text: ${l.trim().slice(0, 90)}`);
    });
    if (libFolder) sampleWording(libFolder, p.section, slideIdsOf(dir, text)).forEach(t => {
      const i = text.split('\n').findIndex(l => normText(l.replace(/<[^>]+>/g, ' ')).includes(t.slice(0, 40)));
      out.push(`${f}${i >= 0 ? ':' + (i + 1) : ''} still the library sample's wording: "${t.slice(0, 80)}${t.length > 80 ? '...' : ''}"`);
    });
    wordingProblems(f, text, p.section, libFolder).forEach(x => out.push(x));
    /* a slide with a visual or data for its words fills its figures from them: when they give no rows, they are what to fix */
    const from = /\bdata-visual="[^"]+"/.test(text) ? 'visual' : /<div\b[^>]*\bdata-words\b/.test(text) ? 'data for the words (<div data-words>)' : null;
    fillText(text).problems.forEach(q => out.push(`${f}:${q.line} figure: ${q.spot}: ${q.ph} left as written: ${from && /^the slide has no data/.test(q.why) ? `the slide's ${from} gives no rows yet, so there is nothing to fill it from: fix that first (its own line in this list)` : q.why}. ${ME} show ${id || p.file} lists the figures it can use`));
    /* each visual script the slide names: its sources, its header and the checks of running it on its rows */
    for (const m of text.matchAll(VISUAL_SPOT)) {
      const name = unesc(m[1]), item = (m[0].match(/\bdata-item="([^"]*)"/) || [])[1] || '', blk = blockOf(dir, name), v = visualOf(dir, name, item);
      named.add(name);
      if (blk && blk.faults.length) continue;   // a block that cannot be read: its own lines (groupProblems)
      if (!v) {
        const files = [...new Set(visualIndex(dir).list.map(b => b.file))], here = p.file.replace(/\.html#.*$/, '.visual.js');
        out.push(`${f}:${lineAt(text, m.index)} data-visual "${name}": no block // ==== ${name} ==== in ${files.length ? files.map(x => `${LAYOUT.slides}/${x}`).join(', ') : `${LAYOUT.slides}/ (no pictures file yet)`}. Copy the visual in as a block: a library chart, table or hero card (design-library/items/<type>/<id>-<name>.visual.js) or a text box (design-library/items/layout/<id>-<name>.visual.js), under a line // ==== ${name} ==== in ${LAYOUT.slides}/${here}; or fix the id in data-visual`);
        continue;
      }
      const R = blockRef(blk);
      [...new Set(v.problems.concat(v.checks))].forEach(c => (/^warning: /.test(c) ? VIS_WARN : out).push(`${R} check: ${fileLines(blk, c)}`));   // a warning (too many series or points) is information
      v.libOnly.forEach(b => out.push(`${blockLine(blk, b.from)} library-only block "${b.name}": ${LIB_ONLY[b.name]}. Delete ${b.from === b.to ? `that line` : `${b.to - b.from + 1} lines from there`} (export const ${b.name} ...)`));
      v.header.maps.filter(n => !fs.existsSync(inDeck(dir, 'maps', `${n}.js`))).forEach(n => out.push(`${R}: its "// maps:" line names the map "${n}", which is not in the deck: copy design-library/support/maps/${n}.js (and ${n}-LICENSE.txt) to ${LAYOUT.maps}/`));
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
  const offMap = new Set(unlisted.flatMap(f => namedVisuals(dir, f)));   // a slide not in the map: said once, as itself
  const usedIds = new Set([...named, ...offMap]);
  visualIndex(dir).list.filter(b => !usedIds.has(b.id) && !b.usedBy.some(x => usedIds.has(x)) && !b.faults.length)
    .forEach(b => out.push(`${blockRef(b)}: no slide names it (data-visual="${b.id}"): put it in a slide's spot, or delete the block (${LAYOUT.slides}/${b.file}:${b.marker})`));
  noteProblems(dir, parts, out);
  return out;
}
/* A "draws" or "filters" key in the map that names no slide (or no visual's spot): a warning each. */
function drawsWarnings(dir, map) {
  const out = [], names = new Set(), places = [...visualPlaces(dir).values()];
  try { slideFiles(dir).forEach(f => names.add(nameOf(f))); } catch (e) { return out; }
  Object.keys(drawsOf(map)).forEach(k => {
    const slide = names.has(k) ? k : k.replace(/\.[^.]*$/, '');
    if (!names.has(slide)) out.push(`${MAP_FILE}: "draws" "${k}" names no slide in "slides": correct it to a slide's name (or "<slide>.<spot>" for a slide's second visual), or delete the line`);
    else if (!places.some(pl => pl.slide === slide && (pl.key === k || (k === slide && pl.first)))) out.push(`${MAP_FILE}: "draws" "${k}": ${k === slide ? `the slide ${slide} has no visual (data-visual)` : `no visual sits in the spot "${k.slice(slide.length + 1)}" of the slide ${slide}`}, so nothing reads it: correct the key, or delete the line`);
  });
  Object.keys(filtersOf(map)).filter(k => k !== '*' && !names.has(k)).forEach(k => out.push(`${MAP_FILE}: "filters" "${k}" names no slide in "slides": correct it to a slide's name ("*" for every slide), or delete the line`));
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
const noPurpose = (dir, files) => { const p = purposeOf(readMap(dir)); return files.map(nameOf).filter(n => typeof p[n] !== 'string' || !p[n].trim()); };
/* Slides with no note at all: none in the slide file (<!-- note: ... --> before <section>) and none in any visual it names ("// note:"). */
function noNote(dir, files) {
  return files.filter(f => {
    let t; try { t = slideText(dir, f); } catch (e) { return false; }
    if (slideNoteRange(t)) return false;
    return !namedVisuals(dir, f).some(v => { const b = blockOf(dir, v); return !!(b && b.text && visualNote(b.text)); });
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
  parts.forEach(p => { ids[nameOf(p.file)] = (p.section.match(/<section\b[^>]*\bid="([^"]*)"/) || [])[1] || ''; });
  const cf = isObjMap(map.card_frames) ? map.card_frames : {};
  Object.keys(cf).filter(k => !names.includes(k) && !Object.values(ids).includes(k)).forEach(k => out.push(`${MAP_FILE}: "card_frames" names the slide "${k}", which the deck does not have (its slides: ${names.join(', ') || 'none'}). Fix the name, or delete the line`));
  parts.forEach(p => {
    const name = nameOf(p.file), id = ids[name], own = cf[name] !== undefined ? cf[name] : cf[id];
    if (own === 'standard') return;
    const file = typeof own === 'string' ? own : map.card_frame;
    if (typeof file !== 'string' || !fs.existsSync(path.join(dir, file))) return;
    const frame = frameName(path.join(dir, file));
    if (!frame) return;
    namedVisuals(dir, p.file).forEach(vn => {
      const v = visualOf(dir, vn);
      if (v && v.frames && !v.frames.includes(frame)) out.push(`${blockRef(v.block)}: its "// frames:" line says it suits ${v.frames.map(x => `"${x}"`).join(', ')}, not the card frame "${frame}" (${file}): add "card_frames": { "${name}": "standard" } to ${MAP_FILE} so this slide shows the standard card, or choose a frame it suits`);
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
/* The project folder a source is named from: two folders above a deck in decks/<d>/, else the deck's own folder. */
const projectRoot = dir => (path.basename(path.dirname(dir)).toLowerCase() === 'decks' ? path.dirname(path.dirname(dir)) : dir);
const CSV_ONLY = src => `${src}: a deck reads a .csv or .json table. Write it as CSV in the Python script that makes it (df.to_csv("${src.replace(/\.\w+$/, '.csv')}", index=False)) and name that file`;
const SOURCES = new Map(), VISUALS = new Map(), FIGS = new Map();
let PLACES = null;
function freshData() { SOURCES.clear(); VISUALS.clear(); FIGS.clear(); PLACES = null; }   // one read per source and per visual, each build
/* ---- what each slide reads: slides/page-map.json "draws" (the source of a slide's visual) and "filters" (a dashboard's choices) ---- */
const DRAWS_FORMS = '"data/<table>.csv", "reports/<report>::<topic>.<table>", "dashboard::<topic>.<table>" (add "::figures" for its figures as one row)';
const drawsOf = map => (isObjMap(map && map.draws) ? map.draws : {});
const filtersOf = map => (isObjMap(map && map.filters) ? map.filters : {});
/* The dashboard choices a slide reads a dashboard table under: the map's "filters" "*" line, the slide's own line laid over it. */
function slideFilters(map, slide) {
  const f = filtersOf(map), all = isObjMap(f['*']) ? f['*'] : {}, own = slide && isObjMap(f[slide]) ? f[slide] : {};
  const out = {};
  Object.entries({ ...all, ...own }).forEach(([k, v]) => { if (v !== null && v !== undefined && v !== '') out[k] = String(v); });
  return out;
}
/* Each visual file a slide in the map names, where it sits and what it reads: { slide, file, spot, key, src, filters }. The slide's
   first visual reads "draws" "<slide>" (or "<slide>.<spot>"), any other visual "<slide>.<spot>". */
function visualPlaces(dir) {
  if (PLACES && PLACES.dir === dir) return PLACES.map;
  const out = new Map(), map = readMap(dir) || {}, draws = drawsOf(map);
  let files = [];
  try { files = slideFiles(dir); } catch (e) { files = []; }
  files.forEach(f => {
    let text; try { text = slideText(dir, f); } catch (e) { return; }
    const slide = nameOf(f);
    [...text.matchAll(VISUAL_SPOT)].forEach((m, k) => {
      const name = unesc(m[1]), spot = attrOf(m[0], 'data-spot') || '', own = spot ? `${slide}.${spot}` : null;
      const key = own && typeof draws[own] === 'string' ? own : k === 0 ? slide : own || `${slide}.<spot>`;
      if (!out.has(name)) out.set(name, { slide, file: f, spot, first: k === 0, key, src: typeof draws[key] === 'string' && draws[key].trim() ? draws[key].trim() : null, filters: slideFilters(map, slide) });
    });
  });
  PLACES = { dir, map: out };
  return out;
}
/* A source as "draws", a *_file const or data-file names it: { kind: file | report | dashboard, folder, ref (<topic>.<table>),
   section, table, figures (true: its figures as one row) } or { error }. */
function sourceForm(dir, src) {
  const root = projectRoot(dir);
  if (typeof src !== 'string' || !src.trim()) return { error: 'no source named' };
  const parts = src.split('::').map(s => s.trim());
  if (parts.length === 1) return { kind: 'file', file: parts[0] };
  const folder = path.resolve(root, parts[0]), rest = parts.slice(1);
  const dash = parts[0] === 'dashboard' || fs.existsSync(path.join(folder, 'server.py'));
  if (rest[0] && rest[0].includes('.')) {
    if (rest.length > 2 || (rest[1] !== undefined && rest[1] !== 'figures')) return { error: `${src}: write ${dash ? '<dashboard>' : 'reports/<report>'}::<topic>.<table>, or ::<topic>.<table>::figures for its figures` };
    return { kind: dash ? 'dashboard' : 'report', folder, name: parts[0], ref: rest[0], figures: rest[1] === 'figures' };
  }
  if (dash) return { error: `${src}: a dashboard table is "${parts[0]}::<topic>.<table>" (its page-map.json "draws" names them)` };
  if (!rest[0]) return { error: `${src}: a report table is "reports/<report>::<topic>.<table>" (or the older "reports/<report>::<section>::<table>"), named from the project folder` };
  return { kind: 'report', folder, name: parts[0], section: rest[0], table: rest[1] || null, figures: rest[1] === 'metrics' };
}
const isTableSource = (dir, src) => { const f = sourceForm(dir, src); return f.kind === 'report' || f.kind === 'dashboard'; };
function sourceRows(dir, src, filters) {
  const key = `${dir}|${src}|${JSON.stringify(filters || {})}`;
  if (!SOURCES.has(key)) SOURCES.set(key, readSource(dir, src, filters));
  return SOURCES.get(key);
}
/* A source's rows: { rows } or { error }. A source the deck can never read (not .csv or .json, over 10,000 rows) stops: a visual
   reads a prepared, chart-ready table. filters: a dashboard's choices for the slide. */
function readSource(dir, src, filters) {
  const root = projectRoot(dir), I = tools(dir);
  if (typeof src !== 'string' || !src.trim()) return { error: `no source named: name it in ${MAP_FILE} "draws" (${DRAWS_FORMS})` };
  if (src === 'rows') return { error: `"rows" is what a visual reads; its source is named in ${MAP_FILE} "draws"` };
  if (src === 'sample') return { error: `const file is "sample", the library's own made-up rows: write const file = "rows"; and name this deck's data in ${MAP_FILE} "draws" (${DRAWS_FORMS})` };
  const form = sourceForm(dir, src);
  if (form.error) return { error: form.error };
  if (form.kind !== 'file') {
    const r = tableData(dir, src, form, filters, form.figures);
    if (r.error) return r;
    const rows = form.figures ? [r.figures] : r.rows;
    if (rows.length > I.ROW_LIMIT) stop(`${src} has ${rows.length.toLocaleString('en-US')} rows; a visual reads a prepared table: aggregate it in Python`);
    return { rows };
  }
  if (!/\.\w+$/.test(src)) return { error: `"${src}" is not a source a deck reads: ${DRAWS_FORMS}, named from the project folder` };
  if (!/\.(csv|json)$/i.test(src)) stop(CSV_ONLY(src));
  const file = path.resolve(root, src);
  if (!fs.existsSync(file)) return { error: `${src} not found (read from the project folder, ${root})` };
  let rows;
  try { rows = I.loadRows(file, src); } catch (e) { if (/ rows; /.test(e.message)) stop(e.message); return { error: `${src}: ${e.message}` }; }
  return { rows };
}
/* The named figures a source returns ({ figures } or { error }); a data file returns none ({ figures: null }). */
function sourceFigures(dir, src, filters) {
  const form = sourceForm(dir, src);
  if (form.error) return { error: form.error };
  if (form.kind === 'file') return { figures: null };
  const key = `${dir}|${src}|${JSON.stringify(filters || {})}`;
  if (!FIGS.has(key)) FIGS.set(key, tableData(dir, src, form, filters, true));
  const r = FIGS.get(key);
  return r.error ? r : { figures: r.figures };
}
/* The dashboard's filters (its page-map.json "filters"): { name: { slow } }, or null when it has none. */
function dashFilters(folder) {
  try { const m = JSON.parse(fs.readFileSync(path.join(folder, 'page-map.json'), 'utf8').replace(/^﻿/, '')); return Object.fromEntries((Array.isArray(m.filters) ? m.filters : []).filter(f => f && f.name).map(f => [f.name, { slow: !!f.slow }])); } catch (e) { return null; }
}
/* python run.py data ... --json in a report's or a dashboard's folder: { rows } or { figures } or { error } naming what was tried. */
function tableData(dir, src, form, filters, figures) {
  const rel0 = rel(projectRoot(dir), form.folder);
  if (!fs.existsSync(path.join(form.folder, 'run.py'))) return { error: `${src}: no ${form.kind} (run.py) in ${rel0}/` };
  let args;
  if (form.kind === 'dashboard') {
    const have = dashFilters(form.folder) || {}, extra = [];
    for (const [k, v] of Object.entries(filters || {})) {
      if (!have[k]) return { error: `${src}: ${MAP_FILE} "filters" names "${k}", which the dashboard ${rel0}/ does not have (its filters: ${Object.keys(have).join(', ') || 'none'})` };
      extra.push(have[k].slow ? '--set' : '--filter', `${k}=${v}`);
    }
    args = ['data', form.ref, ...(figures ? ['figures'] : []), ...extra];
  } else if (form.ref) args = ['data', form.ref, ...(figures ? ['figures'] : [])];
  else args = ['data', form.section, ...(figures ? ['metrics'] : form.table ? [form.table] : [])];
  const r = runPy(form.folder, [...args, '--json']);
  const tried = `python run.py ${args.join(' ')} --json, in ${rel0}/`;
  if (r.status || r.out === null || (figures ? !isObjMap(r.out) : !Array.isArray(r.out))) {
    /* an older copy of the tool, told apart by how it answers: a report's run.py from before data <topic>.<table> reads the name
       as a section ("no section named 'paid.by_type'", which the current tool never says of a <topic>.<table>); a dashboard's:
       its command list (python run.py help) has no "data <topic>.<table>" line, or tools/data.py is missing */
    const all = `${r.stdout || ''}\n${r.stderr || ''}`;
    const older = form.ref && (form.kind === 'report' ? all.includes(`no section named '${form.ref}'`)
      : !fs.existsSync(path.join(form.folder, 'tools', 'data.py')) || !/^\s*data <topic>\.<table>/m.test(runPy(form.folder, ['help']).stdout || ''));
    if (older) return { error: form.kind === 'report'
      ? `${src}: the report ${rel0}/ carries a copy of the report tool older than this deck needs (it does not know python run.py data <topic>.<table>). Copy run.py and pylib/ from the reports skill's starter-report/ over the ones in ${rel0}/, then build again`
      : `${src}: the dashboard ${rel0}/ carries a copy of the dashboard tool older than this deck needs (it does not know python run.py data <topic>.<table>). Copy run.py, pylib/ and tools/ from the dashboard skill's starter-plain/ over the ones in ${rel0}/, then build again` };
    const said =((r.stderr || '') + (r.stdout || '')).trim().split(/\r?\n/).filter(l => /STOP|Error|error|tables:|no |not /i.test(l)).slice(-2).join(' / ');
    if (!figures && form.section && !form.ref && /^s\d+_/.test(form.section)) {   // a section named by its full id in a report that takes its bare name
      const again = tableData(dir, src, { ...form, section: form.section.replace(/^s\d+_/, '') }, filters, figures);
      if (!again.error) return again;
    }
    return { error: `${src} could not be read: ${tried} said: ${said || 'no rows'}` };
  }
  if (figures) return { figures: r.out };
  return { rows: r.out.map(x => { const o = {}; Object.keys(x).forEach(k => { o[k] = x[k] === '' || x[k] === undefined ? null : x[k]; }); return o; }) };
}
function runPy(folder, cmd) {
  let r = spawnSync('python', ['run.py', ...cmd], { cwd: folder, encoding: 'utf8' });
  if (r.error) r = spawnSync('python3', ['run.py', ...cmd], { cwd: folder, encoding: 'utf8' });
  const s = r.stdout || '', at = Math.min(...['[', '{'].map(c => { const i = s.indexOf(c); return i === -1 ? 1e9 : i; }));
  try { r.out = at < 1e9 ? JSON.parse(s.slice(at)) : null; } catch (e) { r.out = null; }
  return r;
}
/* The file a person returns a table's figures from, as far as the deck can tell (for a fix line). */
function figureHome(dir, src) {
  const f = sourceForm(dir, src), r = rel(projectRoot(dir), f.folder || '.');
  if (f.ref) return `${r}/calculations/${f.ref.split('.')[0]}.py, the "figures" its table ${f.ref.split('.')[1]} returns`;
  if (f.section) return `the section ${f.section} in ${r}/ (its figures)`;
  return 'its table';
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
/* ---- the older form's number formats ($short, short, $0, 0, $, , , %, none; a decimal count after it): a visual's default for the
   older placeholders, read by convert to say what an older placeholder printed ---- */
const WHOLE = f => f === '$0' || f === '0';
const fmtBase = f => String(f).replace(/\.[0-3]$/, '');
const fmtValid = f => f === 'none' || /^none\.[0-3]$/.test(f) || !!FORMATS[fmtBase(f)];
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
/* A visual's number format as the words' placeholder format, the figure the words show without one. */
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
      const hd = I.CORE.header(v.text), body = v.text.split('\n').slice(hd.lines).join('\n');
      const own = s => { const t = String(s).replace(/\s+/g, ' ').trim(); if (t.length >= 4 && /[a-z]{2}/i.test(t) && /\s/.test(t)) out.add(t); };
      [/<h[1-4][^>]*>([^<$]*)/g, /class="cap"[^>]*>([^<$]*)/g, /\b(?:name|text):\s*"([^"]*)"/g].forEach(re => { for (const m of body.matchAll(re)) own(m[1]); });
      Object.values(hd.texts || {}).forEach(t => { if (typeof t === 'string') own(t); });   // its header's *_text words, on the same terms
      if (pc.kind === 'text' && v.own) I.CORE.stringsOf(body).forEach(x => x.text.replace(/<[^>]*>/g, '|').split('|').forEach(q => { const t = q.replace(/\s+/g, ' ').trim(); if (t.split(' ').length >= 3 && /[a-z]{2}/i.test(t)) out.add(t); }));
    });
    return [...out];
  } catch (e) { return []; }
}
/* Blocks a library visual file carries for the library's own page, never for a deck: a plain copy brings them, add leaves them out.
   checkStatic counts each one left in a deck's visual, saying what it is and which lines to delete. */
const LIB_ONLY = {
  sample: 'the library\'s made-up sample rows, not this deck\'s data',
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
  for (const m of text.matchAll(VISUAL_SPOT)) { const di = attrOf(m[0], 'data-item') || '', v = visualOf(dir, unesc(m[1]), di); ids.push((v && v.id) || di); }
  return [...new Set(ids.filter(x => /^[A-Z]{2}-\d{2,}$/.test(x || '')))];
}
/* A slide's visual script, slides/<name>: { name, text, header, files (rows by source), run, problems (sources), checks (static
   and run) }; null when the file is missing. Run in Node with the deck's theme. */
function visualOf(dir, name, itemId) {
  const blk = blockOf(dir, name), p = name;   // a block, found by its id across every slides/*.visual.js; run on its own, as a file of its own
  if (VISUALS.has(p)) return VISUALS.get(p);
  let v = null;
  if (blk && blk.text && !blk.faults.length) {
    const I = tools(dir), text = blk.text, header = I.CORE.header(text), files = {}, problems = [];
    const place = visualPlaces(dir).get(name) || null;
    header.files.forEach(src => {
      if (src === 'rows') {   // the rows the map's "draws" line names for the spot the visual sits in
        if (!place) return;   // a visual no slide names: checkStatic says so
        if (!place.src) { problems.push(`no rows: ${MAP_FILE} "draws" has no line for ${place.key}, so this visual has nothing to draw: add "${place.key}": "<source>" there (${DRAWS_FORMS})`); return; }
        const r = sourceRows(dir, place.src, isTableSource(dir, place.src) ? place.filters : null);
        if (r.error) problems.push(`${MAP_FILE} "draws" ${place.key}: ${r.error}`); else files.rows = r.rows;
        return;
      }
      const r = sourceRows(dir, src); if (r.error) problems.push(r.error); else files[src] = r.rows;
    });
    /* the library item: line 1 of the visual ("// CT-34 plain-bars, copied from the design library. ..."), else the box's data-item */
    const id = (String(header.from || '').match(/^[A-Z]{2}-\d{2,}$|^[A-Z]{2}-\d{2,}(?= )/) || [])[0] || (/^[A-Z]{2}-\d{2,}$/.test(itemId || '') ? itemId : null);
    const opts = { words: I.sampleWords(), samples: id ? sampleOf(findLibrary(dir, null, true) ? lib(dir) : I, id) : [] };   // the sample wording is the library's, read when it is found
    /* the checks read the script with its styles and its library-only blocks blanked (same lines): styles hold no figures, and a
       library-only block is named once, as itself (checkStatic) */
    const blocks = exportBlocks(text), lintText = blankBlocks(text, blocks.filter(b => b.name === 'css' || LIB_ONLY[b.name]));
    let run = null, checks;
    if (Array.isArray(files[header.file])) { run = I.CORE.run(lintText, files, deckTheme(dir), opts); checks = run.checks; }
    else checks = I.CORE.lint(lintText, files, opts);
    v = { name, text, header, files, run, problems, checks, id, libOnly: blocks.filter(b => LIB_ONLY[b.name]), frames: framesOf(text), place, src: header.file === 'rows' ? (place && place.src) || null : header.file, block: blk, ref: blockRef(blk) };
  }
  VISUALS.set(p, v);
  return v;
}
/* The box the runtime draws: the script and the rows of every source its header names. A
   table or hero card (the script returns HTML) has no chart class. */
const boxName = (dir, id) => { const b = blockOf(dir, id); return b ? `${b.file}#${id}` : id; };   // a picture as the page names it: results.visual.js#paid-by-month
function visualBox(dir, name, itemId) {
  const v = visualOf(dir, name, itemId);
  if (!v || v.header.file == null) return `\n<div data-visual data-visual-file="${escA(boxName(dir, name))}"></div>\n`;   // nothing to draw: checkStatic names the missing block, or the MANUAL line of a box given no data
  const kind = v.run && !v.run.error ? tools(dir).CORE.kindOf(v.run.out) : /^(TB|HC)-/.test(v.id || itemId || '') ? 'html' : 'option';
  const rows = {};
  v.header.files.forEach(f => { if (v.files[f]) rows[f] = v.files[f]; });
  return `\n<div${kind === 'html' ? '' : ' class="chart"'} data-visual data-visual-file="${escA(boxName(dir, name))}">\n<script type="text/x-visual">\n${v.text.replace(/\r\n/g, '\n').replace(/<\/script/gi, '<\\/script').replace(/\n?$/, '\n')}</script>\n` +
    `<script type="application/json" data-rows>${JSON.stringify(rows).replace(/</g, '\\u003c')}</script>\n</div>\n`;
}
/* A slide's text with each spot that names a visual (data-visual="<block id>") holding its box. In the page the spot names its
   picture as data-visual-file="<file>#<id>": the runtime draws every [data-visual] element, so the spot itself must not carry one. */
function withVisuals(dir, text) {
  let out = text;
  for (const m of [...text.matchAll(VISUAL_SPOT)].reverse()) {
    const end = elementEnd(out, m.index);
    if (end === -1) continue;
    const item = (m[0].match(/\bdata-item="([^"]*)"/) || [])[1] || '', id = unesc(m[1]);
    const open = m[0].replace(/\bdata-visual="[^"]*"/, `data-visual-file="${escA(boxName(dir, id))}"`);
    out = out.slice(0, m.index) + open + visualBox(dir, id, item) + out.slice(end - 6);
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
/* A placeholder in a slide's words is written the shared way, as a report's and a dashboard's words are: {name|format} or
   {name|format:arg}. The format list is the dashboard page's lib/format.js, copied byte for byte into this deck as support/tool/format.js
   (the one piece of code that decides how a figure reads in a sentence), then the library's number formats ($short, ",.2", ".1%").
   The name: a figure the slide's table returns (a report's or a dashboard's table: largest, share ...), else one the deck picks from
   the slide's first series: largest, smallest, latest, first (each with _label), row[West]; {column.largest} names another series.
   From a plain data file only (it returns no figures) the deck also works out total, average, count, change, change_pct,
   change_last, change_last_pct, diff[A,B], diff_pct[A,B]. Rows are named by their label in brackets ({row[West]}, a label holding a
   space, a comma or a bracket in double quotes). Only text spots (headline, title, text, bullets), figure spots and the footnote are
   filled. Other braces ({ x }, {}) are plain text. The older form ({largest:$short}) is converted once by deck.js convert. */
const FILL = (() => {   // the shared filler: lib/format.js of the dashboard starter, the same file here (keep it so)
  const src = fs.readFileSync(path.join(TOOL_DIR, 'format.js'), 'utf8').replace(/^export\s+(?=const\b|function\b)/gm, '');
  return new Function(`${src}\nreturn { FORMATS, parseRefs };`)();
})();
/* One figure in one format, as the dashboard page's formatOne: a format of format.js first, else a library number format. */
function formatOne(value, format, arg) {
  if (format in FILL.FORMATS) return FILL.FORMATS[format](value, arg);
  let C = null; try { C = DECK ? tools(DECK).CORE : null; } catch (e) { C = null; }
  if (C && C.specOk(format)) return C.format(value, format);
  throw new Error(`unknown format "${format}"`);
}
const LABEL_SRC = '(?:"[^"{}\\n]*"|[^\\s\\[\\]{},"]+)';
const NAME_SRC = `(?:[A-Za-z_][A-Za-z0-9_]*\\.)?[A-Za-z_][A-Za-z0-9_]*(?:\\[${LABEL_SRC}(?:\\s*,\\s*${LABEL_SRC})?\\])?`;
const FIG_SRC = `\\{\\s*(${NAME_SRC})\\s*\\|\\s*([^{}|]*?)\\s*\\}`;   // {name|format}, {name|format:arg}
/* the older form, which build stops on and convert rewrites: {metric}, {metric:format}, {column.metric:format}, {row[West]:...} */
const PH_SRC = `\\{(?:([A-Za-z_][A-Za-z0-9_]*)\\.)?([a-z][a-z0-9_]*)(?:\\[(${LABEL_SRC}(?:\\s*,\\s*${LABEL_SRC})?)\\])?(?::([^{}\\s]*))?\\}`;
const MARKUP = /(<!--[\s\S]*?(?:-->|$)|<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>|<(?:[^>"']|"[^"]*"|'[^']*')*>)/i;   // words are what lies between these
const FILL_SPOT = /^(headline|title|kicker|text(-\d+)?|bullets(-\d+)?|figure(-\d+)?|footnote)$/;   // the spots whose placeholders are filled
const PICKS = ['largest', 'largest_label', 'smallest', 'smallest_label', 'latest', 'latest_label', 'first', 'first_label', 'row'];   // pick a value: offered on any source
const WORKS = ['total', 'average', 'count', 'change', 'change_pct', 'change_last', 'change_last_pct', 'diff', 'diff_pct'];   // work one out: a plain data file only
const METRICS = [...PICKS, ...WORKS];
const ROW_METRICS = { row: 1, diff: 2, diff_pct: 2 };   // metrics that name rows, and how many
const labelArg = l => { const t = esc(String(l)); if (!t || /["{}\n]/.test(t)) return null; return /[\s\[\],]/.test(t) ? `"${t}"` : t; };
const labelArgs = s => [...String(s).matchAll(new RegExp(LABEL_SRC, 'g'))].map(m => unesc(m[0].replace(/^"|"$/g, '')).trim());
/* an older placeholder: one PH_SRC match that names a metric or carries a format ({x} with an unknown x is plain text, as before) */
const isOldPh = (metric, spec) => spec !== undefined || METRICS.includes(metric);
const oldPhs = t => [...String(t).matchAll(new RegExp(PH_SRC, 'g'))].filter(m => isOldPh(m[2], m[4]));
/* The slide's own data, in the order it sits in the file: for each visual, from its header and its rows, one series per numeric
   column const (in header order), labelled by its first text column const; then data for the words (<div data-words data-file
   data-columns>): one series per value column, a text one as text. key: how a placeholder names it. src: the source it was read
   from; table: that source is a report's or a dashboard's table. pct: the series' number format is a percent (its values are
   fractions, 0.052, as the shared percent formats read them; the older form read them as 5.2). */
function slideSeries(section) {
  const out = [], dir = DECK;
  if (!dir) return out;
  const keyOf = raw => { let k = String(raw).trim(); if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) k = k.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); return k && /^\d/.test(k) ? '_' + k : k; };
  const add = (raw, kind, fmt, item, pairs, words, src, pct) => {
    let k = keyOf(raw); if (!k || !pairs.length) return;
    const base = k; let i = 2;
    if (words && out.some(x => x.key === k)) k = `${base}_words`;   // the words' own copy of a column a visual on the slide also shows
    while (out.some(x => x.key === k)) k = `${base}_${i++}`;
    out.push({ key: k, col: String(raw), display: pretty(raw), kind, item, fmt: fmtValid(fmt) ? fmt : 'none', values: pairs.map(p => p[1]), labels: pairs.map(p => p[0]), words: !!words, src, table: !!src && isTableSource(dir, src), pct: !!pct });
  };
  const isText = (rows, c) => rows.some(r => r && typeof r[c] === 'string' && r[c] !== '');
  const isNum = (rows, c) => rows.some(r => r && typeof r[c] === 'number') && rows.every(r => !r || r[c] == null || typeof r[c] === 'number');
  const pairsOf = (rows, label, c) => rows.filter(r => r && typeof r[c] === 'number' && isFinite(r[c])).map(r => [label ? r[label] : null, r[c]]);
  walk(parse(section), n => {
    if (n.raw !== undefined) return false;
    const vf = attr(n, 'data-visual'), item = attr(n, 'data-item') || '';
    if (vf) {
      const v = visualOf(dir, unesc(vf), item), hd = v && v.header, rows = v && v.files[hd.file];
      if (!Array.isArray(rows)) return false;
      const cols = Object.keys(hd.columns).flatMap(k => [].concat(hd.columns[k] == null ? [] : hd.columns[k]).map(col => ({ slot: k, col }))).filter(x => typeof x.col === 'string');
      const label = (cols.find(x => isText(rows, x.col)) || {}).col, seen = new Set();
      cols.filter(x => !seen.has(x.col) && isNum(rows, x.col)).forEach(x => {
        seen.add(x.col);
        const spec = tools(dir).CORE.specFor(hd.formats[x.slot === 'value' ? 'format' : `${x.slot}_format`], x.col);   // a map: this column's spec
        add(x.col, 'data', wordsFormat(spec), item, pairsOf(rows, label, x.col), false, v.src, /%$/.test(String(spec || '')));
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
          add(c, 'data', g, item, pairsOf(rows, label, c), true, file, pct);
        } else if (isText(rows, c)) add(c, 'text', 'none', item, rows.filter(x => x && typeof x[c] === 'string' && x[c] !== '').map(x => [label ? x[label] : null, x[c]]), true, file, false);
      });
      return false;
    }
  });
  return out;
}
/* The slide's table figures: those its source returns by name ({ src, figures, error }). The source: the "draws" line of the slide's
   first visual, else the first data for its words. A data file returns none. */
function slideFigures(section) {
  const dir = DECK, out = { src: null, figures: null, error: null };
  if (!dir) return out;
  let src = null, filters = null;
  const vf = section.match(/<div\b[^>]*\bdata-visual="([^"]+)"[^>]*>/);
  if (vf) { const pl = visualPlaces(dir).get(unesc(vf[1])); const v = visualOf(dir, unesc(vf[1])); src = v && v.src; if (pl && v && v.header.file === 'rows') filters = pl.filters; }
  if (!src) { const w = section.match(/<div\b[^>]*\bdata-words\b[^>]*>/); if (w) src = attrOf(w[0], 'data-file'); }
  if (!src) return out;
  out.src = src;
  const r = sourceFigures(dir, src, isTableSource(dir, src) ? filters : null);
  if (r.error) out.error = r.error; else out.figures = r.figures;
  return out;
}
/* the words' default format for a column: guessed from its name and values, decimals kept in view (the older form's default) */
const wordsGuess = (c, rows) => { const g = guessFormat(c, rows); return WHOLE(g) && rows.some(r => r && typeof r[c] === 'number' && !Number.isInteger(r[c])) ? (g === '$0' ? '$,' : ',') : g; };
/* The metrics of one series, in the order of its data (first row to last): the ones that cannot be worked out are left out. kind:
   value, pct (a fraction), count or label. work: worked out by the deck (only from a plain data file). */
function seriesMetrics(s) {
  const v = s.values, l = s.labels, n = v.length, out = [];
  if (!n) return out;
  const lab = i => (l && l[i] !== undefined && l[i] !== null && String(l[i]) !== '' ? String(l[i]) : null);
  let hi = 0, lo = 0; v.forEach((x, i) => { if (x > v[hi]) hi = i; if (x < v[lo]) lo = i; });
  const sum = v.reduce((a, b) => a + b, 0), frac = (a, b) => (b ? (a - b) / Math.abs(b) : null);
  const put = (name, value, kind, at) => { if (value !== null && value !== undefined) out.push({ name, value, kind, at, work: WORKS.includes(name) }); };
  if (s.kind === 'text') { put('first', v[0], 'label', 0); put('latest', v[n - 1], 'label', n - 1); put('count', n, 'count'); return out; }   // a text column: its words, by place or by row
  put('largest', v[hi], 'value', hi); put('largest_label', lab(hi), 'label'); put('smallest', v[lo], 'value', lo); put('smallest_label', lab(lo), 'label');
  put('latest', v[n - 1], 'value', n - 1); put('latest_label', lab(n - 1), 'label'); put('first', v[0], 'value', 0); put('first_label', lab(0), 'label');
  put('total', sum, 'value'); put('average', sum / n, 'value');
  if (n > 1) { put('change', v[n - 1] - v[0], 'value'); put('change_pct', frac(v[n - 1], v[0]), 'pct'); put('change_last', v[n - 1] - v[n - 2], 'value'); put('change_last_pct', frac(v[n - 1], v[n - 2]), 'pct'); }
  put('count', n, 'count');
  return out;
}
/* row[A], diff[A,B] (A minus B) and diff_pct[A,B] (A against B, a fraction) of one series: a metric like seriesMetrics', or { why }. */
function rowMetric(s, metric, args) {
  const want = labelArgs(args || ''), need = ROW_METRICS[metric];
  const eg = metric === 'row' ? '{row[West]|...}' : `{${metric}[West,East]|...}`;
  if (want.length !== need) return { why: `"${metric}" takes ${need === 1 ? 'one row label' : 'two row labels'} in brackets: ${eg}; a label with a space in double quotes` };
  const labs = s.labels.map(l => (l === null || l === undefined ? null : String(l).trim()));
  if (!labs.some(l => l)) return { why: `${s.key} has no row labels, so a row cannot be named` };
  const at = want.map(w => labs.indexOf(w));
  const gone = want.filter((w, i) => at[i] === -1);
  if (gone.length) return { why: `no row ${gone.map(g => `"${g}"`).join(' or ')} in ${s.key} (its rows: ${labs.filter(Boolean).slice(0, 12).join(', ')}${labs.length > 12 ? ' ...' : ''})` };
  if (metric === 'row') return { name: metric, value: s.values[at[0]], kind: s.kind === 'text' ? 'label' : 'value', at: at[0] };
  if (s.kind === 'text') return { why: `"${metric}" needs numbers: ${s.key} is text` };
  const [x, y] = at.map(i => s.values[i]);
  if (metric === 'diff') return { name: metric, value: x - y, kind: 'value', work: true };
  return y ? { name: metric, value: (x - y) / Math.abs(y), kind: 'pct', work: true } : { why: `"diff_pct" of ${s.key} is against "${want[1]}", which is 0` };
}
const splitName = name => { const m = String(name).match(/^(?:([A-Za-z_][A-Za-z0-9_]*)\.)?([A-Za-z_][A-Za-z0-9_]*)(?:\[(.*)\])?$/); return m ? { col: m[1], metric: m[2], args: m[3] } : null; };
/* What a slide's words can use: ctx = { series, figs: { src, figures, error } }. The value of one name: { value, kind, from: 'table'
   or 'deck' } or { why }. A figure the table returns wins over one of the same name the deck would pick. */
function figureValue(ctx, name) {
  const { series, figs } = ctx, p = splitName(name);
  const offered = () => { const o = offeredNames(ctx), f = o.table.join(', '), d = o.deck.join(', ');
    return [figs.figures ? `the table ${figs.src} returns ${f || 'no figures'}` : '', d ? `the deck can pick${figs.figures ? '' : ' or work out'} from ${figs.figures ? 'its' : "the slide's"} rows ${d}` : ''].filter(Boolean).join('; ') || 'the slide offers none'; };
  if (!p) return { why: `"${name}" is not a figure name` };
  if (!p.col && p.args === undefined && figs.figures && Object.prototype.hasOwnProperty.call(figs.figures, name)) return { value: figs.figures[name], kind: typeof figs.figures[name] === 'number' ? 'value' : 'label', from: 'table' };
  if (!METRICS.includes(p.metric)) {
    if (figs.error) return { why: `no figure "${name}": the slide's table could not be read (${figs.error})` };
    return { why: `no figure "${name}": ${offered()}` };
  }
  if (!series.length && !figs.figures) return { why: `the slide has no data (a visual, or data for its words) to fill it from. To give its words data, write one hidden line in the slide, before </section>: <div data-words data-file="data/<table>.csv" hidden></div>` };
  const s = p.col ? series.find(x => x.key === p.col) : series[0];
  if (!s) return { why: p.col ? `no series "${p.col}" on this slide (its series: ${series.map(x => x.key).join(', ') || 'none'})` : `no figure "${name}": ${offered()}` };
  if (p.args !== undefined && !ROW_METRICS[p.metric]) return { why: `"${p.metric}" takes no row label in brackets (only row, diff and diff_pct do)` };
  if (WORKS.includes(p.metric) && s.table) return { why: refusedLine(name, s.src) };
  const m = ROW_METRICS[p.metric] ? rowMetric(s, p.metric, p.args) : seriesMetrics(s).find(x => x.name === p.metric);
  if (!m) return { why: `"${p.metric}" cannot be worked out for ${s.key} (${s.values.length} point${s.values.length === 1 ? '' : 's'}${/_label$/.test(p.metric) ? ', or no labels' : ''})` };
  if (m.why) return m;
  return { value: m.value, kind: m.kind, from: 'deck' };
}
const refusedLine = (name, src) => `the table ${src} does not return "${name}", and the deck works one out only from a plain data file (a total or average of a rate, worked out from the table's rows, is wrong where the table's own figure is right): return "${name}" from the table (${figureHome(DECK, src)}), then this placeholder reads it`;
/* every name the slide's words can use: { table: the names its table returns, deck: the names the deck picks (or, from a plain data
   file, works out) from the rows, row[...] aside } */
function offeredNames(ctx) {
  const table = Object.keys(ctx.figs.figures || {}), deck = [];
  ctx.series.forEach((s, k) => seriesMetrics(s).filter(m => !(m.work && s.table)).forEach(m => { const n = (k ? `${s.key}.` : '') + m.name; if (!table.includes(n) && !deck.includes(n)) deck.push(n); }));
  if (ctx.series.some(s => s.labels.some(l => l != null && l !== ''))) deck.push('row[<label>]');
  return { table, deck };
}
/* The format show and the typed-figure hint suggest for new words, from the formats the instruction pages name: $brief for money, pct
   (pct:0) for a share, int for a count, month for a month label, name for any other label; signed for a change in percent (a fraction).
   Never the formats kept only so converted decks read as they did ($abbr, abbr, $amount, percent, abs-). */
function newFormat(name, m, s) {
  const v = m.value, bare = String(name).replace(/^.*\./, '').replace(/\[.*$/, '');
  if (m.kind === 'label' || typeof v !== 'number') return /^\d{4}-\d{2}/.test(String(v)) ? 'month' : 'name';
  if (m.kind === 'pct') return 'signed';
  if ((s && s.pct) || (v >= 0 && v <= 1 && /share|rate|pct/i.test(bare))) return 'pct:0';
  if (m.kind === 'count' || (Number.isInteger(v) && /count|groups|rows|lines|members|claims|months|^n_|_n$|number/i.test(bare))) return 'int';
  return '$brief';
}
/* One placeholder: { text } or { why }. */
function resolveFigure(ctx, name, format) {
  const r = figureValue(ctx, name);
  if (r.why) return r;
  if (!format) return { why: `no format: write {${name}|<format>} (deck.js show <slide> lists one for each figure)` };
  const [fmt, arg] = format.split(':').map(x => x.trim());
  try { return { text: formatOne(r.value, fmt, arg || undefined), from: r.from }; } catch (e) { return { why: `format "${format}": ${e.message}` }; }
}
/* A slide file with its placeholders filled (dev: each filled figure wrapped in a span that names the placeholder, for the dev page).
   figs: every filled placeholder; problems: every one left as written. A file with no placeholder in a text spot comes back unchanged. */
function fillText(text, opt) {
  const res = { text, figs: [], problems: [] };
  const spots = outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name) && /\{/.test(text.slice(s.innerStart, s.innerEnd))));
  if (!spots.length) return res;
  const a = text.indexOf('<section'), b = text.lastIndexOf('</section>');
  let ctx = null;
  const edits = [];
  spots.forEach(s => {
    const inner = text.slice(s.innerStart, s.innerEnd);
    let pos = 0, changed = false;
    const out = inner.split(MARKUP).map(part => {
      const at = pos; pos += part.length;
      if (part.startsWith('<')) return part;
      return part.replace(new RegExp(FIG_SRC, 'g'), (all, name, format, off) => {
        ctx = ctx || { series: slideSeries(text.slice(a, b + 10)), figs: slideFigures(text.slice(a, b + 10)) };
        const r = resolveFigure(ctx, name, format), line = lineAt(text, s.innerStart + at + off);
        if (r.why) { res.problems.push({ spot: s.name, ph: all, why: r.why, line }); return all; }
        changed = true;
        const body = all.slice(1, -1);
        res.figs.push({ spot: s.name, ph: all, metric: name, fmt: format, value: r.text, from: r.from, line });
        return opt && opt.dev ? `<span data-calc="${escA(body)}" data-calc-metric="${escA(`${name}${r.from === 'table' ? ', from the table' : ''}`)}" data-calc-fmt="${escA(format)}">${esc(r.text)}</span>` : esc(r.text);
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
const fillParts = (text, fn) => outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name))).forEach(s => { let pos = 0; text.slice(s.innerStart, s.innerEnd).split(MARKUP).forEach(p => { const at = pos; pos += p.length; if (!p.startsWith('<')) fn(p, s, s.innerStart + at); }); });
const hasFigures = text => { let y = false; fillParts(text, p => { if (new RegExp(FIG_SRC).test(p)) y = true; }); return y; };

/* ---- the older form ({x:format} placeholders, visuals naming their own source): build stops, convert rewrites ---- */
/* What puts a deck in the older form, one line each: a visual naming its own source (const file other than "rows"), a slide holding
   {x:format} placeholders. None for a deck in the current form. */
function olderForm(dir) {
  const out = [];
  let files; try { files = slideFiles(dir); } catch (e) { return out; }
  files.forEach(f => {
    const text = slideText(dir, f);
    for (const m of text.matchAll(VISUAL_SPOT)) {
      const b = blockOf(dir, unesc(m[1]));
      if (!b || !b.text || b.faults.length) continue;
      let file; try { file = tools(dir).CORE.header(b.text).consts.file; } catch (e) { continue; }   // a block that cannot be read is named by the check
      if (typeof file === 'string' && file !== 'rows' && file !== 'sample') out.push(`${blockRef(b)} names its own source (const file = "${file}")`);
    }
    const old = oldPlaceholders(text);
    if (old.length) out.push(`${LAYOUT.slides}/${f} holds ${old.length === 1 ? 'a placeholder' : `${old.length} placeholders`} written the older way (${old.slice(0, 2).map(x => x.ph).join(', ')}${old.length > 2 ? ' ...' : ''})`);
  });
  return [...new Set(out)];
}
const OLDER_LINE = (dir, lines) => `${dir} is in the older deck form: ${lines.slice(0, 3).join('; ')}${lines.length > 3 ? `; and ${lines.length - 3} more` : ''}. A visual now reads const file = "rows" and ${MAP_FILE} "draws" names its source; a figure is written {name|format}. Convert the deck once (it does both and keeps every tick): ${ME} convert. Nothing was built`;
function needNewForm(dir) { const o = olderForm(dir); if (o.length) stop(OLDER_LINE(dir, o)); }
/* The older placeholders in a slide's filled spots: [{ ph, col, metric, args, spec, at (index in the file) }]. */
function oldPlaceholders(text) {
  const out = [];
  fillParts(text, (p, s, at) => { for (const m of p.matchAll(new RegExp(PH_SRC, 'g'))) if (isOldPh(m[2], m[4])) out.push({ ph: m[0], col: m[1], metric: m[2], args: m[3], spec: m[4], at: at + m.index, spot: s.name }); });
  return out;
}
/* The older number formats: an optional sign part (+ shows the sign, abs drops it), a number format, a decimal count (.0 to .3). */
const FORMAT_RE = /^(\+|abs)?(\$short|short|\$0|0|\$,|,|%|none)?(?:\.([0-3]))?$/;
function parseFormat(spec, dflt) {
  const m = spec === '' ? null : String(spec).match(FORMAT_RE);
  if (!m) return null;
  const dec = m[3] === undefined ? undefined : Number(m[3]);
  let base = m[2] || (dec !== undefined ? fmtBase(dflt || 'none') : dflt) || 'none';
  if (dec !== undefined) base = { '$0': '$,', '0': ',', none: ',' }[base] || base;
  return { sign: m[1] || '', base, dec };
}
/* The closed table: each older format and its new spelling, which prints exactly the same text. Where an existing format prints the
   same character for character, that is the spelling: "," for "," and none, ",.0" for 0, "$," for $0, ",.N" and "$,.N" for a
   decimal count, each with + in front when the older one had it. The rest: $short $abbr, short abbr, $, $amount, % percent, and
   anything with abs in front: abs-$abbr, abs-abbr, abs-$amount, abs-amount, abs-percent (:N for a decimal count, :0 for whole). */
const NEW_FAMILY = { '$short': '$abbr', short: 'abbr', '$0': '$amount', '0': 'amount', '$,': '$amount', ',': 'amount', none: 'amount', '%': 'percent' };
function newNumberFormat(f) {   // f: parseFormat's { sign, base, dec }
  const dec = f.dec !== undefined ? f.dec : /^\$?0$/.test(f.base) ? 0 : undefined, plus = f.sign === '+' ? '+' : '';
  if (f.sign !== 'abs') {
    if (f.base === '$0') return `${plus}$,`;
    if (f.base === '0') return `${plus},.0`;
    if ((f.base === ',' || f.base === 'none') && dec === undefined) return `${plus},`;
    if ((f.base === ',' || f.base === '$,' || f.base === 'none') && dec !== undefined) return `${plus}${f.base === '$,' ? '$' : ''},.${dec}`;
  }
  return `${f.sign === '+' ? '+' : f.sign === 'abs' ? 'abs-' : ''}${NEW_FAMILY[f.base]}${dec !== undefined ? ':' + dec : ''}`;
}
const NEW_LABEL = { '': 'name', month: 'month', month_long: 'month_long', year: 'year' };
/* One older placeholder's new spelling: { text: "{name|format}" } or { why } (outside the closed table: convert stops). series: the
   slide's series as the older form read them. */
function newSpelling(series, ph) {
  const s = ph.col ? series.find(x => x.key === ph.col) : series[0];
  const name = `${ph.col ? ph.col + '.' : ''}${ph.metric}${ph.args !== undefined ? `[${ph.args}]` : ''}`;
  if (!s) return { why: `${ph.ph}: the slide gives no ${ph.col ? `series "${ph.col}"` : 'data'} to say what it printed; fix the slide's data, then convert again` };
  const label = /_label$/.test(ph.metric) || (s.kind === 'text' && ['first', 'latest', 'row'].includes(ph.metric));
  if (label) {
    const f = NEW_LABEL[ph.spec === undefined ? '' : ph.spec];
    return f ? { text: `{${name}|${f}}`, name, format: f } : { why: `${ph.ph}: "${ph.spec}" is not a format a label took (none, month, month_long, year)` };
  }
  const kind = ph.metric === 'count' ? 'count' : /_pct$/.test(ph.metric) ? 'pct' : 'value';
  const dflt = kind === 'pct' ? '%' : kind === 'count' ? '0' : s.fmt;
  if (ph.spec !== undefined && !parseFormat(ph.spec, dflt)) return { why: `${ph.ph}: "${ph.spec}" is not one of the older formats ($short short $0 0 $, "," % none, + or abs before, .1 .2 .3 after)` };
  const f = parseFormat(ph.spec !== undefined ? ph.spec : dflt, dflt) || parseFormat(fmtBase(String(dflt || 'none'))) || { sign: '', base: 'none' };
  const scaled = kind === 'pct' || (kind === 'value' && s.pct);   // the older form read this figure in percent (5.2, not 0.052)
  if ((f.base === '%') !== scaled) return { why: `${ph.ph}: ${f.base === '%' ? 'a % on a figure the data does not hold as a percent' : 'a figure the older form read in percent (5.2 for 5.2%), printed without %'}; no new format prints the same text: rewrite it by hand` };
  const format = newNumberFormat(f);
  return { text: `{${name}|${format}}`, name, format };
}

/* ---------------------------------------------------------------- typed figures the slide's data holds (a warning) */
/* Every figure a slide offers to its words, with the name that writes it: the table's named figures first, then the deck's picks
   (latest, first, largest, smallest), each row by its label, then (a plain data file only) the figures it works out and, for 8 rows
   or fewer, the differences between two rows. In the order a warning prefers them. */
function figureCandidates(ctx) {
  const tiers = [[], [], [], [], []];
  Object.entries(ctx.figs.figures || {}).forEach(([n, v]) => { if (typeof v === 'number') tiers[0].push({ s: null, ph: n, m: { name: n, value: v, kind: 'value' } }); });
  ctx.series.forEach((s, k) => {
    if (s.kind === 'text') return;
    const pre = k ? `${s.key}.` : '';
    const order = ['latest', 'first', 'largest', 'smallest'];   // position before size: a comparison's rows keep their place when the data moves
    seriesMetrics(s).filter(m => m.kind !== 'label' && m.kind !== 'count' && !(m.work && s.table)).sort((x, y) => (order.indexOf(x.name) + 1 || 9) - (order.indexOf(y.name) + 1 || 9))
      .forEach(m => { if (!(pre === '' && ctx.figs.figures && m.name in ctx.figs.figures)) tiers[order.includes(m.name) ? 1 : 3].push({ s, ph: pre + m.name, m }); });
    const labs = s.labels.map(l => (l === null || l === undefined ? null : String(l).trim()));
    const named = labs.map((l, i) => (l && labs.indexOf(l) === i ? labelArg(l) : null));
    named.forEach((a, i) => { if (a) tiers[2].push({ s, ph: `${pre}row[${a}]`, m: { name: 'row', value: s.values[i], kind: 'value', at: i } }); });
    if (s.table || s.values.length > 8) return;
    named.forEach((a, i) => named.forEach((b, j) => {
      if (!a || !b || i === j) return;
      const x = s.values[i], y = s.values[j];
      tiers[4].push({ s, ph: `${pre}diff[${a},${b}]`, m: { name: 'diff', value: x - y, kind: 'value' } });
      if (y) tiers[4].push({ s, ph: `${pre}diff_pct[${a},${b}]`, m: { name: 'diff_pct', value: (x - y) / Math.abs(y), kind: 'pct' } });
    }));
  });
  return tiers.flat();
}
const TYPED_RE = /(?<![\w.$−-])([+\-−])?(\$)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(K|M|B|bn|k|m)\b)?(%)?/g;
const UNIT = { k: 'K', K: 'K', m: 'M', M: 'M', B: 'B', bn: 'B' };
const shownKey = t => String(t).replace(/\s+/g, '').replace(/−/g, '-');
/* The format that makes a candidate print exactly as typed (t: the typed text, with its sign); null when none does. */
function formatFor(c, t, sign) {
  /* the formats the instruction pages name (newFormat's first), then the shared list's sign and decimal forms of them */
  const first = newFormat(c.ph, c.m, c.s).split(':'), share = c.m.kind === 'pct' || (c.s && c.s.pct) || first[0] === 'pct';
  const tries = [[first[0], first[1]]];
  (share ? [['pct', '0'], ['pct', undefined], ['pct', '2'], ['signed', '0'], ['signed', undefined]] : [['$brief'], ['compact'], ['+$brief'], ['int'], ['brief'], ['+brief'], ['money'], ['pct', '0'], ['pct', undefined]]).forEach(x => tries.push(x));
  if (sign === '-' || (!sign && c.m.value < 0)) tries.splice(0, tries.length, ...tries.filter(([f]) => !/^(pct|pts)$/.test(f) || !sign));   // pct drops the sign: only for a figure typed without one
  for (const [fmt, dec] of tries) {
    if (!fmt) continue;
    try { if (shownKey(formatOne(c.m.value, fmt, dec === undefined ? undefined : String(dec))) === t) return fmt + (dec === undefined ? '' : ':' + dec); } catch (e) { /* not this one */ }
  }
  return null;
}
/* For each slide: every number typed into its filled spots (headline, title, text, bullets, figure) that a placeholder would print
   exactly as typed, from that slide's own data. Left alone: years, whole numbers under 100 with no $, % or unit, a number joined to a
   word (12-month, 3rd), figures in a spot that holds a copied item, and any figure the slide's data does not hold. Never a problem. */
function typedFromData(dir, files) {
  const out = [];
  files.forEach(f => {
    const text = slideText(dir, f);
    const a = text.indexOf('<section'), b = text.lastIndexOf('</section>');
    if (a === -1 || b === -1) return;
    const sec = text.slice(a, b + 10), ctx = { series: slideSeries(sec), figs: slideFigures(sec) };
    if (!ctx.series.length && !ctx.figs.figures) return;
    let cands = null;
    outerSpots(spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name))).forEach(s => {
      const inner = text.slice(s.innerStart, s.innerEnd);
      if (/\bdata-(item|slot|rows)\b/.test(inner)) return;   // a copied item's figures are filled from data already
      let pos = 0;
      inner.split(MARKUP).forEach(part => {
        const at = pos; pos += part.length;
        if (part.startsWith('<')) return;
        const words = part.replace(new RegExp(FIG_SRC, 'g'), x => ' '.repeat(x.length));   // a placeholder is not typed
        for (const m of words.matchAll(TYPED_RE)) {
          const end = m.index + m[0].length, next = words.slice(end, end + 2);
          if (/^[A-Za-z]|^-[A-Za-z]/.test(next)) continue;   // 12-month, 3rd
          const whole = m[3].replace(/,/g, '');
          if (!m[2] && !m[4] && !m[5] && !m[6] && (Number(whole) < 100 || /^(19|20)\d\d$/.test(whole))) continue;   // years, small counts
          const sign = m[1] ? (m[1] === '+' ? '+' : '-') : '';
          const typed = shownKey(`${sign}${m[2] || ''}${m[3]}${m[4] || ''}${m[5] ? UNIT[m[5]] : ''}${m[6] || ''}`);
          cands = cands || figureCandidates(ctx);
          for (const c of cands) {
            const spec = formatFor(c, typed, sign);
            if (spec === null) continue;
            out.push(`${LAYOUT.slides}/${f}:${lineAt(text, s.innerStart + at + m.index)} typed figure: ${s.name}: "${m[0].trim()}" is in the slide's data: write {${c.ph}|${spec}}`);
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
    const text = slideText(dir, f);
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
    const text = slideText(dir, f);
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
  if (nn.length) out += `\n${nn.length} slide${nn.length === 1 ? '' : 's'} with no note (a warning, not counted above: two or three sentences saying what the piece is, as "// note: ..." lines under line 1 of its visual, or <!-- note: ... --> on the first line of a slide with no visual):\n${nn.map(f => `  ${LAYOUT.slides}/${f}${namedVisuals(dir, f).length ? ` (and ${namedVisuals(dir, f).map(v => (blockOf(dir, v) ? blockRef(blockOf(dir, v)) : v)).join(', ')})` : ''}`).join('\n')}`;
  return out;
}

/* ---------------------------------------------------------------- library items, read only by convert (an old slide re-made from its library item) */
/* A slide, layout, text box or theme is a piece in the library (item.js pieceOf); a chart, table, hero card or animation is an item (item.js get). */
function getItemOr(I, id) {
  const pc = I.pieceOf(id);
  if (pc) return { h: pc.h, piece: pc };
  try { return I.get(id); } catch (e) { return null; }
}
const spotNames = html => [...new Set([...String(html).matchAll(/\bdata-spot="([^"]+)"/g)].map(m => m[1]))];
/* What a deck copies from an item: for a piece, its files (slide.html or layout.html, its css, one script per box, or the
   text box's script without its sample rows); for a chart, table, hero card or animation, item.js copyOf. */
const textOfPiece = p => { const v = p.visuals.find(x => x.spot === 'text'); return v ? v.text : (p.has('text.visual.js') ? p.read('text.visual.js') : ''); };
function copyOfItem(I, it) {
  if (!it.piece) return I.copyOf(it);
  const p = it.piece, h = p.h, read = n => (p.has(n) ? p.read(n) : '');
  const out = { id: h.id, type: h.type, name: h.name, purpose: h.purpose, data: I.parseNote(h.data) || [], dataLine: h.data || '', recipe: h.recipe || '',
    css: read('slide.css') || read('layout.css') || read('text.css'), js: '', piece: p };
  if (p.kind === 'text') {
    out.script = textOfPiece(p);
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
    } else if (/_text$/.test(name)) {
      continue;   // words shown on the picture, never a column: the item's own words stay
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
/* A visual script for an item, filled: a chart, table, hero card or animation through item.js scriptOf, a text box through fillScript. */
function scriptFor(I, it, o) {
  try { return it.piece ? fillScript(I, textOfPiece(it.piece), o) : I.scriptOf(it, o); } catch (e) { stop(e.message); }
}
const FILE_CONST = /^([ \t]*const\s+file\s*=\s*)("(?:[^"\\]|\\.)*"|null)[ \t]*;?[^\n]*$/m;
const NO_DATA = 'MANUAL: file: write "rows" here and name its source in slides/page-map.json "draws" (a "data/<table>.csv", "reports/<report>::<topic>.<table>" or "dashboard::<topic>.<table>"), then the columns below; then delete this comment';
/* A box of a library slide given no data: the box's own script, file null with a MANUAL line. */
function unpointed(I, vis) {
  const t = String(vis.script || '').replace(/\r\n/g, '\n');
  return FILE_CONST.test(t) ? t.replace(FILE_CONST, `$1null;   // ${NO_DATA}`) : `const file = null;   // ${NO_DATA}\n${t}`;
}

/* The figures a slide's words can use, one line each: its name, its value now, the placeholder that writes it (and, for a negative
   figure, the one that drops the sign). The table's named figures first (marked "from the table"), then each series' picks and, from
   a plain data file, what the deck works out; then each row by its label, then the differences between two rows (a plain data file:
   always for 5 rows or fewer, for any number with diffs). rowsMax: rows listed before "... and N more". */
function figureLines(ctx, opt) {
  opt = opt || {};
  const out = [], series = ctx.series, figs = ctx.figs;
  const table = rows => { if (!rows.length) return; const w = Math.max(...rows.map(r => r[0].length)), w2 = Math.max(...rows.map(r => r[1].length)), w3 = Math.max(...rows.map(r => r[2].length)); rows.forEach(r => out.push(`  ${r[0].padEnd(w)}  ${r[1].padEnd(w2)}  ${r[3] ? r[2].padEnd(w3) + '   ' + r[3] : r[2]}`)); };
  const line = (name, s, m) => {   // [name, value now, placeholder, more]
    const f = newFormat(name, m, s), r = resolveFigure(ctx, name, f);
    if (r.why) return null;
    if (m.kind === 'label') { const mo = /^\d{4}-\d{2}/.test(String(m.value)); return [name, String(r.text), `{${name}|${f}}`, mo ? `as a month: ${formatOne(m.value, 'month_long')}  {${name}|month_long}  (or |year)` : '']; }
    return [name, String(r.text), `{${name}|${f}}`, f === '$brief' ? `or ${formatOne(m.value, 'compact')}  {${name}|compact}` : ''];
  };
  if (figs.error) out.push('', `The slide's table could not be read: ${figs.error}`);
  if (figs.figures) {
    out.push('', `From the table (${figs.src}): the figures it returns, by name; each wins over a figure of the same name the deck would pick`);
    const like = n => (series[0] && !series[0].table ? null : series[0]) && (PICKS.includes(n) || WORKS.includes(n) || /^(total|sum|largest|smallest|latest|first)/.test(n)) ? series[0] : null;   // largest, total ...: in the series' own format
    table(Object.entries(figs.figures).map(([n, v]) => line(n, typeof v === 'number' ? like(n) : null, { name: n, value: v, kind: typeof v === 'number' ? 'value' : 'label' })).filter(Boolean));
  }
  series.forEach((s, k) => {
    const what = [s.words ? 'data for the words' : 'visual', s.kind === 'text' ? 'text' : '', s.table ? `rows of ${s.src}` : s.src ? `from ${s.src}` : ''].filter(Boolean).join(', ');
    const naming = s.key !== s.col ? `; the column "${s.col}" is named ${s.key}` : '';
    out.push('', `Series ${k + 1}: ${s.key}  (${what}, ${s.values.length} point${s.values.length === 1 ? '' : 's'}${naming}${k ? `; write it as {${s.key}.<figure>|<format>}` : '; the first series needs no prefix'})`);
    const pre = k ? `${s.key}.` : '';
    table(seriesMetrics(s).filter(m => !(m.work && s.table) && !(!k && figs.figures && m.name in figs.figures)).map(m => line(pre + m.name, s, m)).filter(Boolean));
    if (s.table) out.push(`  total, average, count, change and diff are not worked out from a table's rows: the table returns its own figures (above), or add one to it (${figureHome(DECK, s.src)}).`);
    const labs = s.labels.map(l => (l === null || l === undefined ? null : String(l).trim()));
    const named = labs.map((l, i) => (l && labs.indexOf(l) === i ? labelArg(l) : null)).filter(Boolean);
    if (!named.length) { out.push('  No row labels: row and diff are not offered.'); return; }
    const max = opt.rowsMax || 40;
    out.push('  Rows, by label:');
    table(named.slice(0, max).map(l => { const m = rowMetric(s, 'row', l); return m.why ? null : line(`${pre}row[${l}]`, s, m); }).filter(Boolean));
    if (named.length > max) out.push(`  ... and ${named.length - max} more rows (${opt.show || `${ME} show <slide>`} lists them all).`);
    if (s.table || s.kind === 'text' || named.length < 2) return;
    if (named.length > 5 && !opt.diffs) { out.push(`  Differences between two rows: {${pre}diff[A,B]|...} (A minus B) and {${pre}diff_pct[A,B]|percent:1} (A against B), with two labels above; ${opt.show || `${ME} show <slide>`} --diffs lists them all.`); return; }
    out.push('  Differences (the first row minus the second; swap the labels for the other way round), then the same in %:');
    const pairs = [], rows = [];
    named.forEach((x, i) => named.forEach((y, j) => { if (i < j) pairs.push([x, y]); }));
    pairs.slice(0, 300).forEach(([x, y]) => {
      const dm = rowMetric(s, 'diff', `${x},${y}`), pm = rowMetric(s, 'diff_pct', `${x},${y}`);
      const d = dm.why ? null : line(`${pre}diff[${x},${y}]`, s, dm), p = pm.why ? null : line(`${pre}diff_pct[${x},${y}]`, s, pm);
      if (d) rows.push([d[0], d[1], d[2], [p ? `${p[1]}  ${p[2]}` : '', d[3]].filter(Boolean).join('   ')]);
    });
    table(rows);
    if (pairs.length > 300) out.push(`  ... and ${pairs.length - 300} more pairs.`);
  });
  return out;
}
const FIGURE_HELP = [
  'Write a placeholder in a headline, bullet, text, figure spot or footnote: {name|format}, the way a report\'s and a dashboard\'s words are written. `build` fills it; the slide file keeps it. Paste them as listed below.',
  'A figure the slide\'s table returns (a report\'s or a dashboard\'s table) is used by its name, the same name the report\'s or dashboard\'s own words use. The deck also picks largest, smallest, latest, first (each with _label) and row[West] from the slide\'s first series; another series by its column: {paid_amount.largest|$abbr}.',
  'From a plain data file only (it returns no figures), the deck also works out total, average, count, change, change_pct, change_last, change_last_pct, diff[West,East] and diff_pct[West,East]. On a table, return such a figure from the table instead.',
  '"first" and "latest" follow the order of the rows (first row to last), not a sort by date.',
  'Formats, after the bar: $abbr $7.5M, abbr 7.5M, $amount $1,209.46, percent 12.3% (a fraction, 0.123); the library\'s number formats "," 1,209.46, ",.0" 1,209, "$," $1,209, ",.2" and "$,.2" (two decimals always); and every format a report\'s and a dashboard\'s words take ($brief, pct, money, int, name ...). :N after $abbr, abbr, $amount or percent gives exactly N decimals (percent:1 12.0%). Before a format: + shows the sign (+$abbr, +$,), abs- drops it (abs-$abbr, abs-amount, abs-percent prints -0.01 as 1%; for "down 1%").',
  'A label or text figure takes name (as written), month (2026-03 as Mar 2026), month_long (March 2026) or year (2026).',
];
/* deck.js show <slide>: every figure the slide's words can use, with its value now and the placeholder that writes it. */
function showFigures(a) {
  const dir = deckOf(a.pos[0]);
  needNewForm(dir);
  const files = slideFiles(dir), i = findSlide(dir, files, a.pos[1]), f = files[i];
  const text = slideText(dir, f), sec = splitSlide(text, f).section, ctx = { series: slideSeries(sec), figs: slideFigures(sec) };
  const out = [`${slideLabel(i, readSlide(dir, f).id, f)} (${LAYOUT.slides}/${f}): figures its words can use`];
  if (!ctx.series.length && !ctx.figs.figures) out.push(`No data in this slide (no visual with a "draws" line, no data for its words)${ctx.figs.error ? `: ${ctx.figs.error}` : ''}: a placeholder in its words is left as written. To give its words data, write one hidden line in ${LAYOUT.slides}/${f}, before </section>: <div data-words data-file="data/<table>.csv" hidden></div>.`);
  else out.push(...FIGURE_HELP, ...figureLines(ctx, { diffs: !!a.opt.diffs, show: `${ME} show ${a.pos[1]}` }));
  console.log(out.join('\n'));
}

const isObjMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
/* The library's file (or folder) of an item by its name, in one type folder ("effects", "motion" ...): "MO-01-draw-in.js", or null. */
function libFolderOf(dir, typeDir, name) {
  try {
    const l = findLibrary(dir, null, true), d = l && path.join(l, 'items', typeDir);
    if (!d || !fs.existsSync(d)) return null;
    return fs.readdirSync(d).find(x => /^[A-Z]{2}-\d{2,}-/.test(x) && x.replace(/^[A-Z]{2}-\d{2,}-/, '').replace(/(\.visual)?\.(js|css)$/, '') === name) || null;
  } catch (e) { return null; }
}

/* ---------------------------------------------------------------- convert */
/* deck.js convert: every chart, table, hero card or animation whose data was copied into its slide (data-source, chart JSON
   with "col", data-cols) becomes a visual script, re-added from the library by its id with the columns and format the slide
   recorded. The old block goes to <name>.visual.old.txt beside it, which no build reads. One with no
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
  const keep = new Set([LAYOUT.page, LAYOUT.slides, LAYOUT.support].map(x => x.split('/')[0]).concat(['rerun-steps.md']));   // a deck's rerun steps stay at its top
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
/* ---- convert, the older form: each visual's source into the map's "draws", each {x:format} as {x|format}, each tick kept ---- */
/* dev-client.js fpOf: the fingerprint a tick is kept under (the sentence's words, a figure counting as its placeholder) */
function fpOf(s) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57, c; for (let i = 0; i < s.length; i++) { c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return ('00000000' + (h2 >>> 0).toString(16)).slice(-8) + ('00000000' + (h1 >>> 0).toString(16)).slice(-8); }
/* Every stretch of a slide's words that the dev page can take as one sentence (between sentence ends, note tokens and the block's
   edges), as its words read with each figure as its placeholder: { old, start, end } in the file. A block: a bullet, or a whole spot. */
function sentenceStretches(text) {
  const out = [];
  spotsOf(text).filter(s => s.innerStart !== undefined && FILL_SPOT.test(s.name)).forEach(s => {
    const blocks = s.items && s.items.length ? s.items.map(i => [i.innerStart, i.innerEnd]) : [[s.innerStart, s.innerEnd]];
    blocks.forEach(([a, b]) => {
      const html = text.slice(a, b), plain = unesc(html.replace(/<[^>]*>/g, ''));
      if (!/\{/.test(plain)) return;
      const cuts = new Set([0, plain.length]);
      for (const m of plain.matchAll(/[.!?]["')\]”’]*\s+/g)) { cuts.add(m.index + m[0].replace(/\s+$/, '').length); cuts.add(m.index + m[0].length); }
      for (const m of plain.matchAll(/\[\[[A-Za-z][\w-]*\]\]/g)) { cuts.add(m.index); cuts.add(m.index + m[0].length); }
      const at = [...cuts].sort((x, y) => x - y);
      at.forEach((i, x) => at.slice(x + 1).forEach(j => out.push(plain.slice(i, j))));
    });
  });
  return out;
}
/* The conversion of a deck in the older form: { draws, visuals: [{ path, text }], slides: [{ path, text }], checked, did, hand }, or
   { why } (an older placeholder outside the closed table: nothing is changed). Reads, writes nothing. */
function planFigures(dir) {
  const map = readMap(dir) || {}, draws = { ...drawsOf(map) }, files = slideFiles(dir), C = tools(dir).CORE;
  const plan = { draws, visuals: [], slides: [], checked: null, did: [], hand: [], ticks: [] };
  const own = /^([ \t]*const\s+file\s*=\s*)"(?:[^"\\]|\\.)*"/m;
  /* 1. each visual's source into "draws" */
  files.forEach(f => {
    const text = fs.readFileSync(inDeck(dir, 'slides', f), 'utf8'), slide = f.replace(/\.html$/, '');
    [...text.matchAll(/<div\b[^>]*\bdata-visual-file="([^"]+)"[^>]*>/g)].forEach((m, k) => {
      const name = unesc(m[1]), p = inDeck(dir, 'slides', name);
      if (!fs.existsSync(p)) return;
      const vt = fs.readFileSync(p, 'utf8'), file = C.header(vt).consts.file;
      if (typeof file !== 'string' || file === 'rows' || file === 'sample') return;
      const spot = attrOf(m[0], 'data-spot') || `visual-${k + 1}`, key = k === 0 ? slide : `${slide}.${spot}`;
      if (draws[key] !== undefined && draws[key] !== file) { plan.why = `${MAP_FILE} "draws" ${key} already names "${draws[key]}", but ${LAYOUT.slides}/${name} names "${file}": keep one (delete the other), then convert again`; return; }
      draws[key] = file;
      plan.visuals.push({ path: p, text: vt.replace(own, '$1"rows"') });
      plan.did.push(`  ${key}: ${file}  (${LAYOUT.slides}/${name} now reads const file = "rows")`);
    });
  });
  if (plan.why) return plan;
  /* 2. each older placeholder in its new spelling, from the closed table; a figure the deck worked out on a table: by hand */
  const checked = readChecked(dir), moved = {};
  let ticked = 0;
  files.forEach(f => {
    const p = inDeck(dir, 'slides', f), text = fs.readFileSync(p, 'utf8'), olds = oldPlaceholders(text);
    if (!olds.length) return;
    const a = text.indexOf('<section'), b = text.lastIndexOf('</section>'), sec = text.slice(a, b + 10);
    const series = slideSeries(sec), figs = { src: null, figures: null };
    const vf = sec.match(/<div\b[^>]*\bdata-visual-file="([^"]+)"[^>]*>/), first = vf && visualOf(dir, unesc(vf[1]));
    const src = (first && first.src) || attrOf((sec.match(/<div\b[^>]*\bdata-words\b[^>]*>/) || [''])[0], 'data-file');
    if (src && isTableSource(dir, src)) { const r = sourceFigures(dir, src, null); figs.src = src; figs.figures = r.figures || null; if (r.error) figs.error = r.error; }
    let out = text;
    const swaps = {};
    for (const ph of olds.slice().reverse()) {
      const n = newSpelling(series, ph);
      if (n.why) { plan.why = `${LAYOUT.slides}/${f}:${lineAt(text, ph.at)} ${n.why}`; return; }
      swaps[ph.ph] = n.text;
      out = out.slice(0, ph.at) + n.text + out.slice(ph.at + ph.ph.length);
      plan.did.unshift(`  ${LAYOUT.slides}/${f}:${lineAt(text, ph.at)} ${ph.ph} -> ${n.text}`);
      const s = ph.col ? series.find(x => x.key === ph.col) : series[0];
      if (WORKS.includes(ph.metric) && s && s.table && !(figs.figures && !ph.col && ph.args === undefined && ph.metric in figs.figures))
        plan.hand.push(`  ${LAYOUT.slides}/${f}:${lineAt(text, ph.at)} ${n.text}: ${refusedLine(n.name, s.src)}`);
    }
    plan.slides.push({ path: p, text: out });
    /* the ticks: a ticked sentence holding a rewritten placeholder is ticked under its new words */
    const have = new Set(checked[f] || []);
    if (!have.size) return;
    sentenceStretches(text).forEach(raw => {
      const words = raw.replace(/\s+/g, ' ').trim(), fp = fpOf(words);
      if (!have.has(fp) || moved[`${f}|${fp}`]) return;
      let nw = words;
      Object.entries(swaps).forEach(([o, nn]) => { nw = nw.split(o).join(nn); });
      if (nw === words) return;
      moved[`${f}|${fp}`] = fpOf(nw);
      ticked++;
    });
  });
  if (plan.why) return plan;
  if (Object.keys(moved).length) {
    const j = (() => { try { return JSON.parse(fs.readFileSync(CHECKED_FILE(dir), 'utf8')); } catch (e) { return {}; } })();
    Object.entries(moved).forEach(([k, nfp]) => {
      const [f, fp] = k.split('|'), e = j[f], list = Array.isArray(e) ? e : e && Array.isArray(e.checked) ? e.checked : null;
      if (list) { const i = list.indexOf(fp); if (i !== -1) list[i] = nfp; }
    });
    plan.checked = j;
  }
  plan.ticks.push(`${ticked} ticked sentence${ticked === 1 ? '' : 's'} with a rewritten figure, ticked under the new words; every other tick is unchanged`);
  return plan;
}
/* Write a plan: the map's "draws", the visuals, the slides, the ticks. Returns the lines to print. */
function convertFigures(dir) {
  if (!olderForm(dir).length) return null;
  freshData();
  DECK = dir;
  const plan = planFigures(dir);
  if (plan.why) stop(`convert changed nothing in the slides: ${plan.why}`);
  const map = readMap(dir) || {};
  if (JSON.stringify(drawsOf(map)) !== JSON.stringify(plan.draws) || !isObjMap(map.draws)) {
    const out = {};   // "draws" after "slides" (and "purpose" when it is there)
    Object.keys(map).forEach(k => { out[k] = map[k]; if (k === 'slides') out.draws = plan.draws; });
    if (!out.draws) out.draws = plan.draws;
    writeMap(dir, out);
  }
  plan.visuals.forEach(v => writeText(v.path, v.text));
  plan.slides.forEach(s => writeText(s.path, s.text));
  if (plan.checked) writeText(CHECKED_FILE(dir), JSON.stringify(plan.checked, null, 2) + '\n');
  freshData();
  const vis = plan.did.filter(l => /now reads const file/.test(l)), phs = plan.did.filter(l => !/now reads const file/.test(l));
  return [
    vis.length ? `Moved ${vis.length} visual source${vis.length === 1 ? '' : 's'} into ${MAP_FILE} "draws":\n${vis.join('\n')}` : '',
    phs.length ? `Rewrote ${phs.length} placeholder${phs.length === 1 ? '' : 's'} as {name|format} (the same text on the page):\n${phs.join('\n')}` : '',
    `Ticks: ${plan.ticks.join('; ')}.`,
    `Left to do by hand: ${plan.hand.length ? `\n${plan.hand.join('\n')}` : 'nothing.'}`,
  ].filter(Boolean);
}
function cmdConvert(a) {
  CONVERTING = true;   // convert reads and writes the per-file form it knows; regrouping into grouped files is by hand
  const dir = deckOf(a.pos[0], true);
  slideFiles(dir, true);   // stops for a deck with no slides/ folder
  const moved = relayout(dir);
  if (earlierLayout(dir)) { moved.forEach(l => console.log(l)); stop(`${dir} is still partly in the earlier layout: see the lines above, then run ${ME} convert again`); }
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
      const still = STATIC_TAG(m[1], m[0]);   // a static chart or typed table in a spot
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
  const figs = convertFigures(dir);   // then the older figures: each visual's source into "draws", each {x:format} as {x|format}
  if (!n && !layout.length && !figs) { console.log(`Nothing to convert, nothing changed: ${dir} is already in the current form (${LAYOUT.page}, ${LAYOUT.slides}/, ${LAYOUT.support}/, its ${MAP_FILE} with each visual's source in "draws", every figure written {name|format}), and no slide holds copied data, a static chart or a typed table.`); return; }
  layout.forEach(l => console.log(l));
  if (n) {
    console.log(`Converted ${n} slide${n === 1 ? '' : 's'}:\n${said.map(s => '  ' + s).join('\n')}`);
    console.log('\nEach old block is kept beside its visual as .visual.old.txt: redo any hand edits from it in the new script, then delete it.\n');
  }
  if (figs) console.log(figs.join('\n') + '\n');
  console.log(`The deck is now in the form of one file per slide, which build no longer reads. Regroup it by hand into grouped files (slides/<name>.html holding several <section> slides, slides/<name>.visual.js their pictures as blocks under lines // ==== <block id> ====, each spot naming its block with data-visual="<block id>"), then: ${ME} build`);
}
/* The old form, which build stops on and convert turns into visual scripts: data copied into a slide (data-source, data-cols,
   chart JSON with "col"), and data for the words still naming its columns in data-cols (now data-columns). */
const OLD_TAG = tag => /\bdata-source="/.test(tag) || /\bdata-cols="/.test(tag);
/* A library slide from before visual boxes: a static chart (data-echart) or a typed table (a <table> as a table or chart spot). */
const STATIC_TAG = (tag, open) => (tag === 'div' && /\bdata-echart\b/.test(open)) || (tag === 'table' && /\bdata-spot="(table|chart)[^"]*"/.test(open));
const staticSpots = t => [...String(t).matchAll(/<(div|table)\b[^>]*>/g)].filter(m => STATIC_TAG(m[1], m[0])).map(m => attrOf(m[0], 'data-spot') || 'chart');
const oldForm = t => /\bdata-(source|shape|calc|manual|typed)="/.test(t) || [...t.matchAll(/<div\b[^>]*>/g)].some(m => OLD_TAG(m[0])) || /<script type="application\/json"[^>]*>[^<]*"col"\s*:/.test(t) || staticSpots(t).length > 0;
/* A static chart or typed table in a slide's spot: the library slide's current box for that spot (its id and script), with file null
   and a MANUAL line. No such box in the library: a stub with a MANUAL line. The old block goes to .old.txt. */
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
      const inner = text.slice(s.innerStart, s.innerEnd), vf = m[0].match(/\bdata-visual="([^"]*)"/), vb = vf && DECK ? blockOf(DECK, unesc(vf[1])) : null;
      if (vf) { s.kind = 'visual'; s.block = unesc(vf[1]); s.reason = `a visual: its words and figures are in ${vb ? blockRef(vb) : `the block ${unesc(vf[1])}`}; edit them there`; }   // a text box in a text spot (14.1)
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
  (orig.match(new RegExp(FIG_SRC, 'g')) || []).forEach(t => { have[t] = (have[t] || 0) + 1; });
  return (saved.match(new RegExp(FIG_SRC, 'g')) || []).every(t => have[t]-- > 0);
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
  for (const m of text.matchAll(VISUAL_SPOT)) { const v = visualOf(dir, unesc(m[1])); if (v) out.push(...v.header.files.map(x => (x === 'rows' ? v.src : x)).filter(Boolean)); }
  for (const m of text.matchAll(/<div\b[^>]*\bdata-words\b[^>]*>/g)) { const file = attrOf(m[0], 'data-file'); if (file) out.push(file); }
  return [...new Set(out)];
}
/* A date and time in this machine's local time: YYYY-MM-DD HH:MM. */
const localStamp = d => { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
/* A slide's visuals for dev mode: per visual file, the source it reads, its columns and its format (from its header). */
function visualsMeta(dir, text) {
  const out = {};
  for (const m of text.matchAll(VISUAL_SPOT)) {
    const name = unesc(m[1]), v = visualOf(dir, name);
    if (!v) continue;
    const hd = v.header;
    const source = hd.file === 'rows' ? (v.place ? `${v.src || 'no source yet'} (${MAP_FILE} "draws" ${v.place.key})` : 'rows') : hd.file || '';
    out[boxName(dir, name)] = { source, format: hd.formats.format || '', from: hd.from || '', ref: v.ref, sameAs: v.block.sameAs && v.block.base ? v.block.base.id : null,
      columns: Object.entries(hd.columns).filter(([, x]) => x != null && !(Array.isArray(x) && !x.length)).map(([k, x]) => `${k} ${[].concat(x).join(', ')}`).join('; '), checks: v.problems.concat(v.checks) };
  }
  return out;
}
/* The source card: the hover line (Data) and the Details a pinned card opens to. */
function slideCard(dir, proj, f, text, built) {
  const details = [];
  details.push(['File', `${LAYOUT.slides}/${f}`]);
  let from = (text.match(/data-from="([^"]*)"/) || [])[1];
  if (!from) { try { from = slideIdsOf(dir, text).join(' '); } catch (e) { from = ''; } }   // a slide copied by hand: the ids of its pictures' blocks (their line 1)
  if (from) details.push(['Library item', from]);
  const root = projectRoot(dir), srcs = sourcesOf(dir, text);
  const data = !srcs.length ? 'no data' : srcs.map(s => {   // a file: its name and local last-changed date; a report table: the report, section and table (no date: the tool has no real one for it)
    const parts = s.split('::').map(x => x.trim()), p = path.resolve(root, parts[0]), name = path.basename(parts[0].replace(/[\\/]+$/, ''));
    const form = sourceForm(dir, s);
    if (form.ref) return `${form.kind} ${name}, table ${form.ref}${form.figures ? ' (its figures)' : ''}${fs.existsSync(p) ? '' : ' (not found)'}`;
    if (parts.length > 1) return `report ${name}${parts[1] ? `, section ${parts[1].replace(/^s\d+_/, '')}` : ''}${parts[2] ? `, table ${parts[2]}` : ''}${fs.existsSync(p) ? '' : ' (not found)'}`;
    return `${name} (${fs.existsSync(p) ? localStamp(fs.statSync(p).mtime).slice(0, 10) : 'not found'})`;
  }).join('; ');
  Object.entries(visualsMeta(dir, text)).forEach(([name, v]) => details.push(['Visual', `${v.ref}: ${v.sameAs ? `same as ${v.sameAs}, ` : ''}${v.from ? v.from + ', ' : ''}reads ${v.source}; ${v.columns}${v.format ? `; format ${v.format}` : ''}${v.checks.length ? `; ${v.checks.length} check${v.checks.length === 1 ? '' : 's'}: ${v.checks.join(' | ')}` : ''}`]));
  const filled = /\{/.test(text) ? fillText(text).text : text;   // a footnote's placeholders as the slide shows them
  const fs1 = spotsOf(filled).find(s => s.name === 'footnote' && s.innerStart !== undefined), foot = fs1 && filled.slice(fs1.innerStart, fs1.innerEnd);
  if (foot && foot.replace(/<[^>]+>/g, '').trim()) details.push(['Source line', normText(foot.replace(/<[^>]+>/g, ' '))]);
  const figs = fillText(text).figs;   // calculated figures in the words
  if (figs.length) details.push(['Figures', figs.map(g => `${g.spot} ${g.ph}: ${g.from === 'table' ? 'the table\'s figure' : 'figure'} ${g.metric}, format ${g.fmt}, now ${g.value}`).join('; ')]);
  details.push(['Built', built]);
  return { data, details };
}
const DEV_CLIENT = path.join(TOOL_DIR, 'dev-client.js');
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
/* Ticks are kept per slide id. An entry under an earlier slide file's name (<name>.html, from the form of one file per slide) is read
   for the slide of that name. checkedOf: one slide's fingerprints in the file's object `have`. */
const checkedOf = (have, id) => [...new Set([].concat(checkedEntry(have[id]) || [], checkedEntry(have[`${id}.html`]) || []))];
function readChecked(dir, files) {
  try {
    const j = JSON.parse(fs.readFileSync(CHECKED_FILE(dir), 'utf8')), out = {};
    if (!j || typeof j !== 'object' || Array.isArray(j)) return {};
    for (const f of files) { const e = checkedOf(j, nameOf(f)); if (e.length) out[f] = e; }   // the page names a slide by its key (results.html#paid-by-month)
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
  const inSlides = x => path.relative(proj || path.dirname(dir), inDeck(dir, 'slides', x)).split(path.sep).join('/');   // a file in slides/, from the project folder
  const slides = files.map((f, i) => {
    const text = slideText(dir, f), id = readSlide(dir, f).id;
    const spots = spotsOf(text).map(s => { const b = s.block ? blockOf(dir, s.block) : null; return { name: s.name, nth: s.nth, kind: s.kind, editable: s.editable, reason: s.reason, ...(b ? { file: `${inSlides(b.file)}#${b.id}` } : {}) }; });   // a visual's part names its block
    const refs = namedVisuals(dir, f).map(v => blockOf(dir, v)).filter(Boolean).map(b => blockRef(b));
    return { id, file: f, version: blockVersion(dir, f), label: slideLabel(i, id, f), deck: path.basename(dir), path: inSlides(f), card: slideCard(dir, proj, f, text, built),
      spots,
      visuals: visualsMeta(dir, text),   // per picture (results.visual.js#id): the source and format its header names
      reads: [...visualPlaces(dir).values()].filter(pl => pl.file === f).map(pl => `${MAP_FILE} "draws" ${pl.key}: ${pl.src || 'no line yet'}`).join('; '),   // the slide's source, for the copied reference line
      warnings: problems.filter(p => p.startsWith(`${LAYOUT.slides}/${f}:`) || p.startsWith(`${LAYOUT.slides}/${f} `) || refs.some(r => p.startsWith(`${r} `) || p.startsWith(`${r}:`))) };
  });
  const meta = JSON.stringify({ slides, server: !!opt.server, checked: readChecked(dir, files), notes: Object.fromEntries(NOTES.list.map(n => [n.id, n.source || ''])) }).replace(/</g, '\\u003c');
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
            const body = JSON.parse(raw), files = slideFiles(dir), prune = !!(body && body.prune === true);   // body.file: the slide's key (results.html#paid-by-month)
            if (!body || !files.includes(body.file) || (!prune && (typeof body.fp !== 'string' || !FP_RE.test(body.fp)))) return send(res, 400, JSON.stringify({ error: 'no such slide or mark' }), 'application/json');
            let have = {};
            if (fs.existsSync(CHECKED_FILE(dir))) {
              try { have = JSON.parse(fs.readFileSync(CHECKED_FILE(dir), 'utf8')); } catch (e) { have = null; }
              if (!have || typeof have !== 'object' || Array.isArray(have)) return send(res, 409, JSON.stringify({ error: `${CHECKED_NAME(dir)} in the deck folder is not valid: fix it or delete it, then reload` }), 'application/json');
            }
            const out = {}, keyOf = {};
            for (const f of files) {   // kept per slide id; a slide that no longer exists is dropped, an entry under its earlier file name moves to its id
              const id = nameOf(f);
              let u = new Set(checkedOf(have, id));
              if (f === body.file) {
                if (!prune) { if (body.on) u.add(body.fp); else u.delete(body.fp); }   // a tick
                if (body.version === blockVersion(dir, f) && Array.isArray(body.live)) { const live = new Set(body.live); u = new Set([...u].filter(x => live.has(x))); }
              }
              if (!u.size) continue;
              out[id] = { checked: [...u].slice(0, 2000).sort() }; keyOf[id] = f;
            }
            writeText(CHECKED_FILE(dir), JSON.stringify(out, null, 2) + '\n');
            send(res, 200, JSON.stringify({ ok: true, checked: Object.fromEntries(Object.entries(out).map(([id, v]) => [keyOf[id], v.checked])) }), 'application/json');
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
            // only this note's words are replaced, where they sit in the file: every other byte (line endings, spacing, the last line) stays
            const text = fs.readFileSync(nf, 'utf8'), at = noteWordsAt(text, body.id);
            if (!at) return send(res, 400, JSON.stringify({ error: `no "commentary" words for ${body.id} found in ${NOTES_FILE}: nothing was saved` }), 'application/json');
            if (JSON.parse(text.slice(at.s, at.e)) !== words) fs.writeFileSync(nf, text.slice(0, at.s) + JSON.stringify(words) + text.slice(at.e));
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
            // refused only when this slide's own block changed on disk since the page loaded; another slide of the same file may have
            if (body.version !== blockVersion(dir, f)) return send(res, 409, JSON.stringify({ error: `${LAYOUT.slides}/${f} changed since this page loaded: reload the page and make the change again` }), 'application/json');
            const s = slideIndex(dir).byKey.get(f), file = inDeck(dir, 'slides', s.file), real = s.text, seen = slideText(dir, f);
            const r = applyEdit(seen, body);
            if (r.error) return send(res, 400, JSON.stringify({ error: r.error }), 'application/json');
            // the edit lies inside the slide's block: carry only the changed stretch into the file; every other byte stays
            let a = 0, z = 0;
            while (a < seen.length && a < r.text.length && seen[a] === r.text[a]) a++;
            while (z < seen.length - a && z < r.text.length - a && seen[seen.length - 1 - z] === r.text[r.text.length - 1 - z]) z++;
            if (r.text !== seen && (a < s.start || seen.length - z > s.end)) return send(res, 400, JSON.stringify({ error: 'that edit reaches outside the slide: nothing was saved' }), 'application/json');
            fs.writeFileSync(file, real.slice(0, a) + r.text.slice(a, r.text.length - z) + real.slice(real.length - z));
            const problems = build(dir, true), refs = namedVisuals(dir, f).map(v => blockOf(dir, v)).filter(Boolean).map(b => blockRef(b));
            send(res, 200, JSON.stringify({ ok: true, warnings: problems.filter(p => p.startsWith(`${LAYOUT.slides}/${f}:`) || p.startsWith(`${LAYOUT.slides}/${f} `) || refs.some(x => p.startsWith(`${x} `) || p.startsWith(`${x}:`))) }), 'application/json');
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
  const places = [...visualPlaces(dir).values()];
  files.forEach((f, i) => {
    const t = slideText(dir, f);
    const h = (t.match(/data-spot="headline"[^>]*>([\s\S]*?)<\/(h[12]|blockquote|p)>/) || t.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/) || [])[1] || '(no headline)';
    let from = (t.match(/data-from="([^"]*)"/) || [])[1];
    if (!from) { try { from = slideIdsOf(dir, t).join(' '); } catch (e) { from = ''; } }   // a slide copied by hand: its ids from line 1 and its visuals
    const where = chartPlace(t);
    const flags = [/WORD/.test(t) ? 'to word' : '', /data-sample/.test(t) ? 'sample values' : '', /data-visual=|data-words/.test(t) ? 'has data' : '', /MANUAL:/.test(t) ? 'MANUAL line' : '',hasFigures(t) ? 'figures from data' : '', where ? `chart ${where}` : ''].filter(Boolean);
    const pu = purpose[nameOf(f)];
    /* where its words and pictures are (file#id), the table each picture reads, and the "same as" lines */
    const pics = namedVisuals(dir, f).map(id => {
      const b = blockOf(dir, id), pl = places.find(x => x.slide === nameOf(f) && blockOf(dir, id) && x === visualPlaces(dir).get(id));
      if (!b) return `    picture: ${id} (no such block)`;
      const same = b.sameAs ? ` (same picture as ${b.sameAs})` : '', also = b.usedBy.length ? ` (also drawn by ${b.usedBy.join(', ')})` : '';
      return `    picture: ${blockRef(b)}${same}${also}\n    table: ${pl && pl.src ? pl.src : `none yet (${MAP_FILE} "draws" ${pl ? pl.key : nameOf(f)})`}`;
    });
    console.log(`${String(i + 1).padStart(2)}  ${slideLabel(i, readSlide(dir, f).id, f)}${from ? `  [${from}]` : ''}${flags.length ? `  (${flags.join(', ')})` : ''}\n    ${h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)}\n    words: ${LAYOUT.slides}/${f}${pics.length ? '\n' + pics.join('\n') : ''}\n    purpose: ${typeof pu === 'string' && pu.trim() ? pu.trim() : `none yet (add it in ${MAP_FILE} "purpose")`}`);
  });
  const un = unlistedSlides(dir), pp = purposeProblems(lm).concat(groupProblems(dir, files));
  if (GROUP_WARN.length) console.log(`\n${GROUP_WARN.map(w => `warning: ${w}`).join('\n')}`);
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
  if (files.length) {   // a picture's "(line N)" as the page says it, said as the line in the pictures file (fileLines), as build says it
    const blkOf = name => (/\.visual\.js#[\w.-]+$/.test(name || '') ? blockOf(dir, name.replace(/^.*#/, '')) : null);
    // the page's copy of a picture starts with a line break, so its line N is the picture's line N - 1
    const said = (blk, msg) => (blk ? fileLines(blk, String(msg).replace(/\(line (\d+)\)/g, (a, n) => `(line ${n - 1})`)) : msg);
    all.forEach(x => {
      if (x.space || typeof x.msg !== 'string') return;
      if (x.page) { x.msg = said(blkOf(x.page), x.msg); return; }
      const pm = /^(\S+\.visual\.js#[\w.-]+): /.exec(x.msg);
      if (pm) x.msg = pm[0] + said(blkOf(pm[1]), x.msg.slice(pm[0].length));
    });
  }
  const fileOf = id => { const f = files.find(x => nameOf(x) === id); return f ? `${LAYOUT.slides}/${f}` : `slide ${id}`; };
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
  console.log(`\nLook at it: ${SHOT}`);
  if (found.length || staticCount) process.exitCode = 1;   // findings: not a clean pass
}

/* ---------------------------------------------------------------- main */
/* Commands the by-hand route replaced: typed by habit, each stops with one line naming the page with the steps; nothing is written. */
const REMOVED = {
  new: ['copy the skill\'s starter-deck/ folder whole to decks/<name>/, then write "title" in its slides/page-map.json', 'add-a-slide.md'],
  add: ['copy the library piece\'s files into slides/ and list the slide in slides/page-map.json', 'add-a-slide.md'],
  animate: ['copy the animated chart\'s .visual.js into slides/ as any chart', 'add-a-slide.md'],
  own: ['paste support/tool/plain-slide.html among the slides of a slides/<name>.html and write its visual as a block of slides/<name>.visual.js yourself', 'add-a-slide.md'],
  show: ['a library item\'s parts are in its own files and in the library\'s support/index/ pages', 'add-a-slide.md'],
  swap: ['copy the new piece\'s .visual.js over the slide\'s block, keeping its marker line and shared columns', 'change-a-slide.md'],
  place: ['edit data-place and grid-template-columns on the slide\'s <div data-place>', 'change-a-slide.md'],
  data: ['write one hidden line before </section>: <div data-words data-file="data/<table>.csv" hidden></div>', 'deck-basics.md'],
  motion: ['copy the motion\'s file (design-library/items/motion/MO-..-<name>.js) to support/motion/<name>.js and add its "motion" line to slides/page-map.json', 'look-and-motion.md'],
  effect: ['copy the effect\'s file (design-library/items/effects/FX-..-<name>.css) to support/motion/<name>.css and add its "transition", "transitions" or "builds" line to slides/page-map.json', 'look-and-motion.md'],
  theme: ['copy the theme\'s file (design-library/items/themes/TH-..-<name>.css) to support/theme.css, or a font theme\'s theme.css, theme-fonts.css and licence to support/', 'look-and-motion.md'],
  fonts: ['copy the font set\'s file (design-library/items/font-sets/FS-..-<name>.css; a folder set: its fonts.css and licence) to support/fonts.css and add "fonts": "support/fonts.css" to slides/page-map.json', 'look-and-motion.md'],
  'card-frame': ['copy the card frame\'s file (design-library/items/card-frames/CF-..-<name>.css) to support/card-frame.css and add "card_frame": "support/card-frame.css" to slides/page-map.json', 'look-and-motion.md'],
  'update-library': ['delete the deck\'s support/engine/ folder, then build', 'look-and-motion.md'],
};
const removedLine = cmd => `deck.js ${cmd}${cmd === 'show' ? ' <library id>' : ''} was removed: ${REMOVED[cmd][0]}. The steps: references/${REMOVED[cmd][1]}. Nothing was written`;
/* Every command works on the deck this file sits in (HERE). A first word naming that folder or its presentation.html, as the earlier
   form typed it (node deck.js build decks/<name>), is taken and dropped; one naming another deck stops: that deck has its own copy. */
const samePath = (x, y) => (process.platform === 'win32' ? path.resolve(x).toLowerCase() === path.resolve(y).toLowerCase() : path.resolve(x) === path.resolve(y));
function ownDeck(a) {
  const p = a.pos[0];
  if (p !== undefined) {
    const r = path.resolve(p);
    if (samePath(r, HERE) || (/\.html?$/i.test(r) && samePath(path.dirname(r), HERE))) a.pos.shift();
    else if (fs.existsSync(r) && fs.statSync(r).isDirectory() && (fs.existsSync(inDeck(r, 'slides')) || fs.existsSync(inDeck(r, 'page'))))
      stop(`${p} is another deck: this deck.js works on its own folder, ${HERE}. Run the one in that deck's folder (from that folder: node deck.js ...); a deck without one gets it by copying deck.js, screenshot.js and support/tool/ from the presentation skill's starter-deck/ into it`);
  }
  a.pos.unshift(HERE);
  return a;
}
function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const libraryShow = cmd === 'show' && rest.some(x => /^[A-Z]{2}-\d{2,}$/.test(x));   // show <slide> stays; show <library id> is gone
  if (Object.prototype.hasOwnProperty.call(REMOVED, cmd) && (cmd !== 'show' || libraryShow)) stop(removedLine(cmd));
  const a = ownDeck(parseArgs(rest));
  LIB_GIVEN = a.opt.library || null;
  const run = {
    show: x => { if (x.pos.length !== 2) stop(`${ME} show <slide>: the figures a slide's words can follow`); showFigures(x); },
    list: cmdList, dev: cmdDev, check: cmdCheck, convert: cmdConvert,
    refill: () => stop(`refill is gone: nothing in a slide holds data now. Rerun the script that writes the data, then ${ME} build (references/refresh-the-data.md)`),
    build: x => {
      const d = deckOf(x.pos[0]), p = inDeck(d, 'page');
      if (x.opt.title) stop(`build --title is gone: the title is "title" in ${inDeck(d, 'map')}. Edit it there (30 characters at most), then ${ME} build. Nothing was built`);
      if (build(d).length) process.exitCode = 1;   // something listed to fix: not a clean build, as check (the page is still written)
    } }[cmd];
  if (!run) { console.log(fs.readFileSync(__filename, 'utf8').match(/\/\*\*([\s\S]*?)\*\//)[1].replace(/^ \* ?/gm, '').trim()); process.exit(cmd ? 1 : 0); }
  if (LIB_GIVEN && cmd !== 'convert' && !earlierLayout(a.pos[0])) recordLibrary(a.pos[0], LIB_GIVEN);
  run(a);
  if (LIB_GIVEN && cmd === 'convert') recordLibrary(a.pos[0], LIB_GIVEN);   // convert: once the map is in its place
}
/* ---------------------------------------------------------------- is the built page older than what it is made from? */
/* Every file presentation.html is made from: slides/ (words, pictures, styles, the map, the commentary; not shell.json or the
   dev ticks), support/ (look, motion, maps, the shared files; not support/tool/, the tool's own copy), and each source the map's
   "draws" names: a data file; for a report's or dashboard's table, its calculations/<topic>.py and the data it reads: a report's
   input files as its own tool lists them (reportInputs), a dashboard's data/app.duckdb and saved copies. { files, unknown }:
   unknown, one { name, why } per report whose input files could not be told. */
function pageSources(dir) {
  const out = [], all = d => { try { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) all(p); else if (e.isFile()) out.push(p); }); } catch (e) { /* not there */ } };
  all(inDeck(dir, 'slides'));
  all(inDeck(dir, 'support'));
  const skip = new Set([inDeck(dir, 'page'), path.join(dir, ...LAYOUT.notesDir.split('/'), 'shell.json')].map(p => path.resolve(p)));
  const tool = path.resolve(TOOL_DIR) + path.sep;
  const files = out.filter(p => !skip.has(path.resolve(p)) && !path.resolve(p).startsWith(tool) && !/^dev-checked(\..*)?\.json$/.test(path.basename(p)));
  let map = null;
  try { map = readMap(dir); } catch (e) { map = null; }
  const root = projectRoot(dir), unknown = [], asked = new Map();
  Object.values(drawsOf(map)).filter(s => typeof s === 'string' && s.trim()).forEach(src => {
    const f = sourceForm(dir, src);
    if (f.kind === 'file') { files.push(path.resolve(root, f.file)); return; }
    if (!f.folder) return;
    const topic = f.ref ? f.ref.split('.')[0] : null;
    if (topic) files.push(path.join(f.folder, 'calculations', `${topic}.py`));
    if (f.kind === 'dashboard') {
      files.push(path.join(f.folder, 'data', 'app.duckdb'));
      try { fs.readdirSync(path.join(f.folder, 'data', 'copies')).forEach(c => files.push(path.join(f.folder, 'data', 'copies', c, 'app.duckdb'))); } catch (e) { /* one copy */ }
    } else {
      if (!asked.has(f.folder)) asked.set(f.folder, reportInputs(dir, f.folder));
      const r = asked.get(f.folder);
      if (r.files) files.push(...r.files);
      else if (!unknown.some(u => u.folder === f.folder)) unknown.push({ folder: f.folder, name: rel(root, f.folder), why: r.why });
    }
  });
  return { files: [...new Set(files.map(p => path.resolve(p)))].filter(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }), unknown };
}
/* The input files a report reads, as its own tool says: python run.py inputs --json in its folder (the files load.py TABLES names,
   its settings filled in, as the load reads them). Never guessed from load.py's text: { files } or { why } in plain words. */
function reportInputs(dir, folder) {
  const where = rel(projectRoot(dir), folder);
  if (!fs.existsSync(path.join(folder, 'run.py'))) return { why: `no run.py in ${where}/` };
  const r = runPy(folder, ['inputs', '--json']);
  if (!r.status && r.out && Array.isArray(r.out.inputs)) return { files: r.out.inputs.map(x => (x && typeof x === 'object' ? x.file : x)).filter(x => typeof x === 'string') };
  if (r.error) return { why: `Python could not be started (${r.error.message})` };
  const said = `${r.stdout || ''}\n${r.stderr || ''}`.split(/\r?\n/).map(l => l.trim()).filter(l => /^STOP:/.test(l)).pop();
  if (said && /no section named|not a section|inputs/i.test(said) && !/load\.py/.test(said)) return { why: `its copy of the report tool is older than this deck needs (python run.py inputs, which lists them, is not in it): copy run.py and pylib/ from the reports skill's starter-report/ over the ones in ${where}/` };
  return { why: `python run.py inputs --json, in ${where}/, said: ${said || 'no list'}` };
}
/* When the page was last built: its saved time, or later, the moment in the tool's note (LAYOUT.built) when a build since left the
   page untouched. The note counts only while it names the page as it is now (its fingerprint), so a page replaced or edited by other
   means falls back to its own saved time, as does a deck built before the note existed. null: no page. */
const pagePrint = bytes => require('crypto').createHash('sha256').update(bytes).digest('hex').slice(0, 32);
function builtAt(dir) {
  let page, t;
  try { page = fs.readFileSync(inDeck(dir, 'page')); t = fs.statSync(inDeck(dir, 'page')).mtimeMs; } catch (e) { return null; }
  try {
    const n = JSON.parse(fs.readFileSync(inDeck(dir, 'built'), 'utf8')), at = Date.parse(n.built);
    if (n.page === pagePrint(page) && at > t) t = at;
  } catch (e) { /* no note, or not readable: the page's own time */ }
  return t;
}
/* A build that left the page untouched: its moment, with the page's fingerprint, in the tool's note. */
function markBuilt(dir) {
  try {
    const page = fs.readFileSync(inDeck(dir, 'page'));
    fs.mkdirSync(path.dirname(inDeck(dir, 'built')), { recursive: true });
    fs.writeFileSync(inDeck(dir, 'built'), JSON.stringify({ about: 'deck.js writes this: when presentation.html was last built, for the "page is older than" warning. Never edit; deleting it is harmless', built: new Date().toISOString(), page: pagePrint(page) }, null, 2) + '\n');
  } catch (e) { /* read-only: the warning stays */ }
}
/* The newest file the page is made from that changed after the moment `since`: [time, file], or null; with the reports whose
   input files could not be told (unknown). */
function newestSource(dir, since, src) {
  if (since === null || since === undefined) return null;
  let newest = null;
  (src || pageSources(dir)).files.forEach(p => { let t; try { t = fs.statSync(p).mtimeMs; } catch (e) { return; } if (t > since && (!newest || t > newest[0])) newest = [t, p]; });
  return newest;
}
/* '' when presentation.html is as new as every file it is made from; else one plain line naming the newest file changed since
   the last build (builtAt), and the fix; and one line per report whose input files could not be told. Warnings only: screenshot.js
   still takes its pictures. */
function staleLine(dir) {
  const built = builtAt(dir);
  if (built === null) return '';
  const src = pageSources(dir), out = [];
  const newest = newestSource(dir, built, src);
  if (newest) out.push(`warning: the page is older than ${path.relative(dir, newest[1]).split(path.sep).join('/')}: build first (${ME} build); what follows is the page as last built`);
  src.unknown.forEach(u => out.push(`warning: could not tell which files ${u.name} reads, so a change to them is not seen here: ${u.why}`));
  return out.join('\n');
}
module.exports = { resolveDeck, devPage, writeText, CHECKER, spaceWarnings, SPACE, staleLine };
if (require.main === module) main();
