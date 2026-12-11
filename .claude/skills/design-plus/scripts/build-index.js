#!/usr/bin/env node

/**
 * Checks every item, writes the library's gallery.html (every item's picture inside it), support/index.md, support/index/<type>.md and
 * support/host.css, and refreshes the skills' starter copies of library files. No dependencies.
 * Usage: node build-index.js [--library <folder>] [--skip MH,SH] [--no-gallery] [--only ID,ID] [--next-id [<type|prefix>]]
 *   (default library: design-library beside the .claude folder this skill sits in;
 *   exits 1 when anything fails; --only: the checks for those items alone, nothing written;
 *   --next-id: prints the next free id of every type (or of one: chart, CT, slide group FR ...), nothing written;
 *   --skip: items with those id prefixes keep their shared blocks as they are, and their problems are listed without failing the build;
 *   --no-gallery: everything but gallery.html;
 *   (--sync is still accepted and changes nothing.))
 * Items go into the library by hand: a file copy, then edits (the design-librarian agent). This build is the safety net: it names
 * every missed hand step in plain words with what to do, and fails an item that is too large, holds more rows than its kind
 * allows, holds real-looking data or a project word (support/project-words.txt), holds a data file, or bundles shared code.
 * Starters: the skills' starter folders hold copies of library files (a theme, a font set, tool/host-runtime.js); each run copies the library's file over a copy that differs and prints one line per file it changed (STARTERS).
 *   The dashboard starter's tool/items.css and tool/controls.css are written from the .jsx items' own css (export const css).
 *   The report starter's tool/ and shared top-level files are then copied from the dashboard starter's (one tool, two starters);
 *   the deck starter's shared tool files likewise (DECK_SHARED: the files a deck uses unchanged).
 * Hero cards, tables, text boxes, controls and slides are one <id>-<name>.jsx each (reactProblems); charts and animations one .visual.js.
 * Folder and one-file pieces (themes, font sets, card frames, the shell, navs, mastheads, motions, slide effects) are checked by
 * pieceProblems (references/add-an-item.md). No preview is written anywhere: gallery.html holds every item's page. The build writes in
 * support/: tokens.css (the default theme's tokens), kit.css (the kit styles), deck.css (the deck styles), item-engine.js (the shared
 * engine); an item's page loads those, never embeds them. The guard (one id, one file) fails a second file with an item's id, a folder
 * item where a section takes one file, and anything at the library's top level but items/, support/ and gallery.html.
 * Slot names are checked too: a slot named after a field (product, region, month ...: FIELD_WORDS below) fails; name it for its role.
 * gallery.html is written by build-gallery.js. Each index line carries the drawing library the item uses, detected
 * from the item (support/item.js, LIBRARIES): `- id | type | name | purpose | library: ECharts [| data: ...]`.
 *
 * Shared blocks, rewritten from one source each: the tokens (from the default theme item, or a
 * theme item's own tokens), the deck stylesheet in slides (support/deck.css, its own
 * master), the kit and chart styles and the item engine (from build-parts.js and host-runtime.js).
 *
 * Fails on: a missing or duplicate id or name, an id in the wrong scheme or a retired one, a missing
 * purpose, anything loaded from outside the file except the ECharts CDN, and a colour or font
 * written outside the tokens (exceptions: `transparent`, `currentColor`, `font: inherit`).
 * Charts, tables, hero cards and animated charts are visual scripts: item.js visualProblems
 * checks the block, the header against the data note, the function, a run on the sample and the printed size; one with no
 * visual script fails. A slide fails without its spots (every chart and piece of text marked data-spot).
 * Every type (ruleProblems): data shown only by a box (a script and its sample rows), every box passing
 * the visual checks 2 to 4; no [data-echart] or [data-draw]; text boxes one box with no figure-n, {...} or WORD:;
 * slide chart or table spots are boxes naming a library visual item, no typed figure in a table cell (words in text,
 * bullets, figure and headline spots are sample wording, figures included); mastheads typed text in every spot, the period a box
 * and any other box naming a library visual item; the shell its spots; navs window.__tabs, item:layout and item:tab; controls their settings read from script[data-settings]. Items saved by the librarian (all but the closed list
 * support/original-samples.txt) also fail on a date, on more than 6 sample rows, on a sample value that looks real (more than 4
 * significant digits) and on any word of support/project-words.txt.
 * A visual drawing with another library (D3 ...) loads it from the pinned urls in support/item.js LIBRARIES (the only other
 * outside files allowed).
 * Every item, in its own styles (style-checks.js): text under 11px that is not an uppercase label, a body line height under
 * 1.25, transition: all, a bouncy easing (a cubic-bezier value outside 0 to 1, a named back, elastic, bounce or spring); and the
 * shared text-wrapping lines (WRAP_CSS in build-parts.js) must be in host.css and in every kit-css and chart-css block.
 * Not checked for colours: the tokens block, a theme's JSON block,
 * an embedded SOURCE block (older saved items had one) and HTML comments. No other exceptions.
 */

const fs = require('fs');
const path = require('path');
const S = require('./build-parts.js');   // finds the library (--library, or design-library beside .claude); the engine, kit styles and preview page
const I = S.I;                          // <library>/support/item.js
const { styleProblems } = require('./style-checks.js');

/* Run as a script: sync, check every item, write the indexes (main, below). Required as a module (support/item.js check):
   itemProblems(it, ctx) gives one item's problems and writes nothing; context(items) is the ctx for checking others against those. */
/* --skip MH,SH (id prefixes, from the file name): items another session is still writing. Their shared blocks are left
   alone (no write races) and their problems are listed without failing the build. */
const si = process.argv.indexOf('--skip'), skip = si !== -1 ? String(process.argv[si + 1] || '').split(',').filter(Boolean) : [];
const skips = file => skip.some(x => path.basename(file).startsWith(x + '-'));

/* ---------- the next free id: one past the highest the library has ever had with that prefix (present, retired or seen) ---------- */
function nextId(prefix) {
  const seen = path.join(S.LISTS, 'ids-seen.txt');
  const ids = I.visualItems().concat(I.pieces(true), I.jsxItems()).map(i => i.h.id).concat(I.retiredIds(), fs.existsSync(seen) ? fs.readFileSync(seen, 'utf8').split('\n').filter(l => !l.startsWith('#')).map(l => l.trim()) : []);
  const used = ids.filter(id => id && new RegExp(`^${prefix}-\\d{2,}$`).test(id)).map(id => Number(id.split('-')[1]));
  return `${prefix}-${String((used.length ? Math.max(...used) : 0) + 1).padStart(2, '0')}`;
}

/* ---------- what a hand save can leave behind, and the limits every item meets ---------- */
/* Size per type: the item's .visual.js, or its folder's files but preview.html; just above the largest item of each type in
   December 2026 (chart CT-27 14.2 KB, table TB-02 7.5, hero card HC-11 6.3, animation AN-04 7.1, theme TH-05 95.2 with its
   embedded font, shell SH-01 9.2, masthead MH-01 8.8, control CL-06 13.2, nav NV-02 8.1, motion MO-04 3.4, effect FX-02 1.2,
   slide CH-06 6.1, text box LY-12 3.9, font set FS-05 162.2 with its fonts, card frame CF-07 2.4). */
const SIZE_KB = { chart: 16, table: 8, 'hero card': 7, animation: 8, theme: 100, shell: 10, masthead: 10, control: 15, nav: 9, motion: 4, effect: 2, slide: 7, layout: 5, 'font-set': 170, 'card-frame': 3 };
const LARGEST_KB = { chart: 14.2, table: 7.5, 'hero card': 6.3, animation: 7.1, theme: 95.2, shell: 9.2, masthead: 8.8, control: 13.2, nav: 8.1, motion: 3.4, effect: 1.2, slide: 6.1, layout: 3.9, 'font-set': 162.2, 'card-frame': 2.4 };
/* Sample rows per source: a saved item 4 to 6 made-up rows (at most 6); the hand-made originals at most the most any of
   them held in December 2026 (CT-28 100, TB-02 24, HC-15 12, AN-04 12, BK-02 14, MH-01 6, LY-12 6). */
const SAVED_ROWS = 6;
const ORIGINAL_ROWS = { chart: 100, table: 24, 'hero card': 12, animation: 12, slide: 14, masthead: 6, layout: 6 };
const kindWord = t => (t === 'layout' ? 'text box' : t === 'font-set' ? 'font set' : t === 'card-frame' ? 'card frame' : t);
const tooBig = (t, bytes) => (SIZE_KB[t] && bytes > SIZE_KB[t] * 1024 ? `it is ${(bytes / 1024).toFixed(1)} KB; a ${kindWord(t)} is at most ${SIZE_KB[t]} KB (the largest today is ${LARGEST_KB[t]} KB): keep only the drawing and its made-up sample rows; real rows, data files and shared code never go in` : null);
const tooManyRows = (t, n, original, where) => {
  const cap = original ? ORIGINAL_ROWS[t] || SAVED_ROWS : SAVED_ROWS;
  return n > cap ? `${where}${n} sample rows; ${original ? `a ${kindWord(t)} holds at most ${cap}` : 'a saved item holds 4 to 6 made-up rows'}: cut the rows to ${original ? cap : 6} at most${original ? '' : ' and make them up (Group A, Group B ...; round values)'}` : null;
};
/* the shared drawing code a page loads once, never copied into an item */
const BUNDLED = [[/window\.ItemHost\s*=|ItemEngineInside|host-runtime\.js: the design library's one shared runtime/, 'the shared runtime (support/host-runtime.js)'],
  [/host\.css: the styles a page needs/, 'the shared page styles (support/host.css)'], [/host-motion\.js: plays copied design-library animations/, 'the old shared motion code (host-motion.js)'],
  [/Licensed to the Apache Software Foundation/, 'the ECharts library'], [/https:\/\/d3js\.org v\d/, 'the D3 library'], [/Chart\.js v\d/, 'the Chart.js library'], [/plotly\.js v\d/i, 'the Plotly library']];
const bundled = text => BUNDLED.filter(([re]) => re.test(text)).map(([, what]) => what);
/* a number with more than 4 significant digits (48213, 1843217.42) is not a made-up sample value */
function realLooking(n) {
  if (typeof n !== 'number' || !isFinite(n) || n === 0) return false;
  let s = Math.abs(n).toPrecision(15).replace(/e.*$/, '');
  s = s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
  const int = !s.includes('.'), digits = s.replace('.', '').replace(/^0+/, '');
  return (int ? digits.replace(/0+$/, '') : digits).length > 4;
}
/* the words of support/project-words.txt in a text: words a project uses that a library item never shows */
const projectWordsIn = text => { const ws = new Set(String(text).toLowerCase().match(/[a-z]+/g) || []); return PROJECT_WORDS.filter(w => ws.has(w)); };

/* ---------- check ---------- */
const retired = I.retiredIds();   // <library>/support/retired-ids.txt
const list = f => (fs.existsSync(path.join(S.LISTS, f)) ? fs.readFileSync(path.join(S.LISTS, f), 'utf8').split('\n').filter(l => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean) : []);
/* original-samples.txt is closed: the hand-made items the library started with, exempt from the saved-item rules (dates, 4 to
   6 rows, real-looking values, project words). An id added to it later gains nothing and fails the build (CLOSED_ORIGINALS). */
const CLOSED_ORIGINALS = ('BD-01 BD-02 BD-03 BD-04 BD-05 BD-06 BD-07 BD-08 BK-01 BK-02 CH-01 CH-02 CH-03 CH-04 CH-05 CH-06 CH-07 CP-01 CP-02 CP-03 CP-04 CP-05 CP-06 CP-07 CP-08 ' +
  'CT-02 CT-04 CT-06 CT-07 CT-08 CT-10 CT-11 DE-01 DE-02 DE-03 DE-04 DE-05 DE-06 DE-07 EX-01 EX-02 FR-01 FR-02 FR-03 FR-04 FR-05 LV-01 LV-02 LV-03 LV-04 LV-05 LV-06 ' +
  'TH-01 TH-02 TH-03 UN-01 UN-02 HC-01 TB-01 TH-04 TH-05 TH-06 TH-07 TB-02 TB-03 TB-04 TB-05 TB-06 TB-07 HC-02 HC-03 HC-04 HC-05 HC-06 HC-07 HC-08 HC-09 HC-10 HC-11 HC-12 HC-13 HC-14 ' +
  'AN-03 AN-04 AN-05 AN-07 AN-08 AN-10 CT-12 CT-13 CT-14 CT-15 CT-16 CT-17 CT-18 CT-19 CT-20 CT-21 CT-22 CT-23 CT-24 CT-27 CT-28 TB-08 CT-29 CT-30 CT-31 CT-32 CT-33 CT-34 CT-35 CT-36 CT-37 TB-09 HC-15 ' +
  'MH-01 MH-02 MH-03 MH-04 SH-01 CL-01 CL-02 CL-03 CL-04 CL-05 CL-06 CL-07 CL-08 CL-09 CT-38 CT-39 CT-40 LY-10 LY-11 LY-12 LY-13 LY-14 LY-15 CT-41 CL-10 FX-01 FX-02').split(' ');
const listedOriginals = list('original-samples.txt');
const originals = listedOriginals.filter(id => CLOSED_ORIGINALS.includes(id));
const PROJECT_WORDS = list('project-words.txt').map(w => w.toLowerCase());
const NAMED = /(?:color|background|fill|stroke|border[a-z-]*)\s*["']?\s*:\s*["']?(white|black|red|green|blue|gr[ae]y|navy|orange|teal|silver|yellow|purple)\b/i;
/* ---------- slot names: the role a column plays, never a field ----------
   A slot is named for its part in the visual (label, group, second-group, period, category, series, value ...), so no item
   looks as if it needs one particular column. A slot name that is one of these field words, or has one as a hyphen-separated
   part (plurals too: "this-year", "products"), fails the build. */
const FIELD_WORDS = ['product', 'region', 'state', 'country', 'county', 'city', 'zip', 'postcode', 'location', 'site', 'store', 'branch',
  'market', 'channel', 'customer', 'client', 'account', 'vendor', 'supplier', 'provider', 'claimant', 'patient', 'member', 'employee',
  'employer', 'department', 'team', 'division', 'network', 'carrier', 'payer', 'diagnosis', 'drug',
  'month', 'quarter', 'year', 'week', 'day', 'date', 'fiscal'];
/* DOMAIN_SLOTS: names kept although they hold a field word, because the visual is about that concept itself (an actuarial
   item's members and member months), or because the word is used in another sense (trend-state: over or under). Add a name
   here only when the owner agrees the slot is the domain idea the visual shows; a grouping, category or period slot is renamed
   for its role instead. */
const DOMAIN_SLOTS = ['members', 'member-months', 'member-share', 'ytd-members', 'trend-state'];
function fieldWord(name) {
  if (DOMAIN_SLOTS.includes(name)) return null;
  const parts = [name, ...name.split(/[-_]/)];
  return parts.map(p => FIELD_WORDS.find(w => p === w || p === w + 's')).find(Boolean) || null;
}
/* ---------- the visual-script rule for every type ----------
   Data is shown only by a box (a script and its sample rows); the old fill marks never come back. Each message names the fix. */
const TEXT_BOXES = ['LY-10', 'LY-11', 'LY-12', 'LY-13', 'LY-14'], TEXT_ITEMS = TEXT_BOXES.concat('LY-15');
const FIG = /[$€£]\s?\d|\d(\.\d+)?\s?%|\b\d{1,3}(,\d{3})+\b|(?<![\w.,-])\d{2,}(\.\d+)?(?![\w.%,])/g;   // as host-runtime.js typedFigure
function typedFigure(t) { FIG.lastIndex = 0; let m; while ((m = FIG.exec(t))) { if (/^\d{4}$/.test(m[0]) && +m[0] >= 1900 && +m[0] <= 2099) continue; return m[0]; } return null; }
const PLACEHOLDER = /\{[A-Za-z_][\w.]*(?:[:|][^{}\s<]*)?\}/;
let LIBMAP = null;
const libItem = id => (LIBMAP || (LIBMAP = Object.fromEntries(I.items().map(i => [i.h.id, i]))))[id] || null;
const hasEls = n => (n.children || []).some(c => typeof c === 'object' && !c.comment);
function ruleProblems(it, block, boxes, visual, ownJs) {
  const out = [], h = it.h, tree = I.parse(block);
  const plain = block.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '');
  // any type: data only from a script
  if (/\bdata-echart\b/.test(plain)) out.push('a static chart ([data-echart]) shows data without a script: make it a box holding a library visual item\'s script and sample rows (data-item, script type="text/x-visual", script data-rows)');
  if (/\bdata-draw\b/.test(plain)) out.push('an old freeform box ([data-draw]): make it a box whose script returns a draw function');
  // text boxes: one standard box; figures in its script, never marks
  if (TEXT_BOXES.includes(h.id) && !visual) out.push('a text box is exactly one standard box: <div data-visual> holding its script (the sentences, figures from h.format) and a one-row sample');
  if (TEXT_ITEMS.includes(h.id)) {
    if (/class="[^"]*\bfigure-\d/.test(plain)) out.push('a figure-n span: write the figure in the box\'s script, h.format(h.first(rows, figure), format)');
    const ph = plain.match(PLACEHOLDER);
    if (ph) out.push(`placeholder "${ph[0]}": a figure is a figure const in the box's script`);
    if (/WORD:/.test(block)) out.push('a WORD: marker: the script\'s sentences are the sample wording; delete the marker');
  }
  /* slides and layouts: every chart or table spot is a box naming a library visual item; no typed figures in table cells.
     Words in text, bullets, figure, headline and kicker spots are sample wording the author overwrites, figures included. */
  if (h.type === 'slide' || h.type === 'layout') {
    I.walk(tree, n => {
      if (n.tag !== '#root' && I.attr(n, 'data-visual') !== null) return false;
      const spot = I.attr(n, 'data-spot');
      if (spot && /^(chart|table)(-\d+)?$/.test(spot)) { out.push(`spot "${spot}" is not a box: make it <div data-spot="${spot}" data-item="<visual id>" data-visual> holding that item's script and sample rows`); return false; }
      if (n.tag === 'td') {
        const f = typedFigure(I.textOf(n));
        if (f) out.push(`typed figure "${f}" in a table cell: a table is a TB item's box, its figures from rows`);
      }
    });
    boxes.forEach(b => {
      if (!b.ownSpot || !/^(chart|table)(-\d+)?$/.test(b.ownSpot)) return;
      const x = b.id !== h.id && libItem(b.id);
      if (!x || !I.isVisual(I.blockOf(x.text))) out.push(`the box in spot "${b.ownSpot}" names data-item="${b.id}", not a library chart, table or hero card: name the visual item whose script it holds, or make one first`);
    });
  }
  /* mastheads: typed text in every spot; the period is a box (data-item the masthead's id); any other box (a lead card, a trend
     chart) is a standard box naming a library chart, table or hero card */
  if (h.type === 'masthead') {
    I.walk(tree, n => {
      const s = I.attr(n, 'data-spot');
      if (s === null || n.tag === '#root') return;
      if (I.attr(n, 'data-visual') === null && !hasEls(n) && !I.textOf(n).trim()) out.push(`spot "${s}" is empty: type its sample text`);
      return false;
    });
    const ph = plain.match(PLACEHOLDER);
    if (ph) out.push(`placeholder "${ph[0]}": type the sample text; the period is the box`);
    boxes.filter(b => b.spot !== 'period').forEach(b => {
      const x = b.id !== h.id && libItem(b.id);
      if (!x || !I.isVisual(I.blockOf(x.text))) out.push(`the box ${b.spot ? `in spot "${b.spot}"` : 'outside the period spot'} names data-item="${b.id}": a masthead's other boxes name the library chart, table or hero card whose script they hold`);
      if (!b.ownSpot) out.push(`a box with data-item="${b.id}" has no data-spot of its own: give it one (figure, chart ...) so a tool can fill it with --spot`);
    });
    if (/data-spot="period"/.test(block) && !boxes.some(b => b.spot === 'period')) out.push('the period spot is typed text: make it the box (data-item="<this id>", a script reading one row, its one-row sample)');
  }
  return [...new Set(out)];
}
/* ctx: the ids and names already seen ({ seen: { id: rel }, names: { name: rel } }), filled as items are checked */
const WARNINGS = [];
function context(items = []) { const ctx = { seen: {}, names: {} }; items.forEach(i => { if (i.h.id) ctx.seen[i.h.id] = i.folderRel || i.rel; if (i.h.name) ctx.names[`${i.h.type}:${i.h.name}`] = i.folderRel || i.rel; }); return ctx; }
function itemProblems(it, ctx = context()) {
  const out = [], say = (x, msg) => out.push(`${x.rel}: ${msg}`), seen = ctx.seen, names = ctx.names;
  const h = it.h;
  if (!h.id) { const t = h.type || Object.keys(S.TYPES).find(k => S.TYPES[k] === it.rel.split('/')[1]) || 'chart'; say(it, `line 1 does not name the item: make it "// <id> <name>, copied from the design library. Edit freely." (the next free id: ${S.PREFIX[t] ? nextId(S.PREFIX[t]) : `build-index.js --next-id ${t}`}; the name: a few neutral words joined by hyphens, as the file name says after the id)`); return out; }
  const src = it.src !== undefined;
  if (src) {   // what a hand copy can carry in: its size, shared code, too many or real-looking rows
    const big = tooBig(h.type, Buffer.byteLength(it.src));
    if (big) say(it, big);
    bundled(it.src).forEach(w => say(it, `it holds ${w}: a library item never carries the shared drawing code (a page loads it once); delete it from the file`));
  }
  if (it.bad) say(it, `the file does not run as a module: ${it.bad}`);
  if (it.src !== undefined) {   // a .visual.js: complete as it sits, so a plain file copy is recognised and draws (line 1, loads:, maps:)
    const first = it.src.split('\n')[0];
    if (first !== `// ${h.id} ${h.name}, copied from the design library. Edit freely.`) say(it, `line 1 is not "// ${h.id} ${h.name}, copied from the design library. Edit freely." (the form every tool reads in a copy)`);
    const need = I.scriptsOf(it), maps = I.mapsOfScript(it.script), has = it.loads || [], hasMaps = it.maps || [];
    if (need.join(' ') !== has.join(' ')) say(it, need.length ? `its top comments need "// loads: ${need.join(' ')}" (the library files it draws with), once` : `"// loads:" names ${has.join(' ')}, which it does not draw with: delete the line`);
    if (maps.join(' ') !== hasMaps.join(' ')) say(it, maps.length ? `its top comments need "// maps: ${maps.join(' ')}" (the maps it draws), once` : `"// maps:" names ${hasMaps.join(' ')}, which it does not draw: delete the line`);
  }
  if (!/^[A-Z]{2}-\d{2,}$/.test(h.id)) say(it, `id "${h.id}" is not two letters, a hyphen and two digits`);
  if (seen[h.id]) say(it, `id ${h.id} is used twice, here and by ${seen[h.id]}: give the item you saved last the next free id, ${nextId(h.id.split('-')[0])}, in its line 1 and its file name`);
  seen[h.id] = it.rel;
  if (retired.includes(h.id)) say(it, `id ${h.id} is retired (support/retired-ids.txt) and ids are never reused: give this item the next free id, ${nextId(h.id.split('-')[0])}, in its line 1 and its file name`);
  if (!S.TYPES[h.type]) say(it, `type "${h.type}" is not one of ${Object.keys(S.TYPES).join(', ')}`);
  else if (it.rel.split('/')[1] !== S.TYPES[h.type]) say(it, `a ${h.type} belongs in items/${S.TYPES[h.type]}/`);
  const prefix = h.id.split('-')[0];
  if (h.type === 'slide' ? !S.GROUPS.includes(prefix) : S.PREFIX[h.type] !== prefix) say(it, `id prefix ${prefix} does not fit type ${h.type}`);
  const want = `${h.id}-${h.name}${src ? '.visual.js' : '.html'}`;
  if (h.name && path.basename(it.file) !== want) say(it, `the file is named ${path.basename(it.file)} but its line 1 says "${h.id} ${h.name}": rename the file ${want}, or change line 1 to match the file`);
  if (!h.name) say(it, 'no name');
  else if (names[`${h.type}:${h.name}`]) say(it, `name "${h.name}" also used by ${names[`${h.type}:${h.name}`]}`);   // unique within a type
  names[`${h.type}:${h.name}`] = it.rel;
  if (!h.purpose || /^WRITE/i.test(h.purpose)) say(it, src ? 'no purpose: add line 2, "// Use for <what it shows and when to use it>." (neutral words, no project words)' : 'no purpose sentence');
  else if (!/^Use for( |$)/.test(h.purpose)) say(it, 'the purpose must start with "Use for"');
  if (src && /^(chart|table|hero card|animation)$/.test(h.type) && !h.data) say(it, 'no data note: add "// data: <slot> (<text|number>, <one|one or more|optional>); ..." under the purpose line, one slot for each column const it reads (label, value ...)');
  if (h.type === 'slide' && !new RegExp(`<section id="${h.name}" data-component="${h.id}"`).test(it.text)) say(it, 'the slide\'s section needs id="<name>" data-component="<id>"');
  // what a project copies: data note and slots (charts, tables, hero cards), a bare chart block, slide spots (references/use-an-item.md)
  const block = I.blockOf(it.text);
  /* a visual item (a visual script in its block, references/writing-a-picture.md): its own checks replace the slot, chart-block and
     draw checks; a library it draws with (D3 ...) is loaded from the pinned urls, like a freeform chart's */
  const visual = I.isVisual(block);
  if (visual) {
    I.visualProblems(it, { basis: /^(chart|table|hero card|animation)$/.test(h.type) }).filter(p => !(src && /^no data note/.test(p))).forEach(p => say(it, p));   // a text box needs no basis line
    const v = I.visualParts(block), hd = I.CORE.header(v.script);
    Object.values(hd.columns).flatMap(c => [].concat(c == null ? [] : c)).forEach(c => { const w = fieldWord(String(c).toLowerCase()); if (w) say(it, `sample column ${c} is named after a field ("${w}"); name it for its role (group, measure_a, period ...)`); });
    const orig = originals.includes(h.id), sets = Object.entries(v.rows || {}).filter(([, rs]) => Array.isArray(rs));
    if (!sets.some(([, rs]) => rs.length)) say(it, 'no sample rows: add 4 to 6 made-up rows as export const sample = [ {...}, ... ], with the role-named columns its consts name (group, measure_a ...)');
    sets.forEach(([k, rs]) => { const m = tooManyRows(h.type, rs.length, orig, sets.length > 1 ? `sample "${k}": ` : ''); if (m) say(it, m); });
    const real = orig ? [] : sets.flatMap(([, rs]) => rs.flatMap(r => Object.entries(r || {}).filter(([, x]) => realLooking(x))));
    if (real.length) say(it, `${real.length} sample value${real.length > 1 ? 's look' : ' looks'} like real data (${real[0][1]} in column ${real[0][0]}): sample values are made up and round (60, 45, 80, 412000 ...); replace the rows`);
  } else if (/^(chart|table|hero card|animation)$/.test(h.type)) say(it, 'no visual script in its block: every chart, table, hero card and animation holds one');
  const free = visual && h.type === 'chart' && I.scriptsOf(it).length > 0;   // a visual drawing with another library (D3 ...)
  const ownJs = (it.text.match(/<script id="item-js">([\s\S]*?)<\/script>/) || [])[1] || '';
  /* The rule, every type: you paste one thing, its top says where its data comes from, you edit it there.
     Every box an item holds (a slide's chart, a masthead's period) passes the visual checks 2 to 4 on its sample. */
  const boxes = visual ? [] : I.boxesOf(block, h.id).boxes;
  boxes.forEach((b, k) => {
    const where = `the box ${b.spot ? `in spot "${b.spot}"` : k + 1}`, src = b.id === h.id ? it : libItem(b.id);
    if (!src) return say(it, `${where}: data-item="${b.id}" is not a library item; name the visual item whose script it holds`);
    const xs = b.kids.filter(x => x.tag === 'script' && I.attr(x, 'type') === 'text/x-visual'), rs = b.kids.filter(x => x.tag === 'script' && I.attr(x, 'data-rows') !== null);
    if (xs.length !== 1 || rs.length !== 1 || b.kids.length !== 2) say(it, `${where} holds exactly one <script type="text/x-visual"> and one <script type="application/json" data-rows>`);
    I.boxProblems(b.script, b.rows, b.rowsError, src.h.data).problems.forEach(p => say(it, `${where}: ${p}`));
    Object.values(I.CORE.header(b.script).columns).flatMap(c => [].concat(c == null ? [] : c)).forEach(c => { const w = fieldWord(String(c).toLowerCase()); if (w) say(it, `${where}: sample column ${c} is named after a field ("${w}"); name it for its role (group, measure_a, period ...)`); });
  });
  if (h.type !== 'theme') ruleProblems(it, block, boxes, visual, ownJs).forEach(p => say(it, p));
  if (h.type === 'chart' && visual) {
    // the library it draws with is loaded, from its pinned urls (support/item.js LIBRARIES)
    const srcs = [...it.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*"([^"]*)"/g)].map(m => m[1]);
    const own = [block, ownJs].join('\n');
    I.LIBRARIES.filter(l => l.urls && (l.uses || []).some(r => r.test(own))).forEach(l => {
      const lack = l.urls.filter(u => !srcs.includes(u));
      if (lack.length) say(it, `draws with ${l.name} but does not load it: add ${lack.map(u => `<script src="${u}"></script>`).join(' ')} in the head`);
    });
  }
  if (h.type === 'slide') I.slideProblems(block).forEach(p => say(it, p));
  if (h.recipe !== undefined && !h.data) say(it, 'a recipe without a data note');
  // text that reads and motion that does not bounce (style-checks.js): small mixed-case text, tight body lines, transition: all, overshoot easings
  styleProblems(it.text, block).forEach(p => say(it, p));
  // the shared text-wrapping lines (headings balanced, paragraphs pretty) in every shared block that carries them
  const wrapMissing = ['kit-css', 'chart-css'].filter(b => { const m = it.text.match(new RegExp(`<style id="${b}">([\\s\\S]*?)</style>`)); return m && !S.WRAP_CSS.split('\n').every(l => m[1].includes(l)); });
  if (wrapMissing.length) say(it, `its ${wrapMissing.join(' and ')} block lacks the text-wrapping lines (text-wrap: balance on headings, pretty on paragraphs); rebuild without --skip for it`);
  (I.parseNote(h.data) || []).filter(s => s.name).forEach(s => {
    const w = fieldWord(s.name);
    if (w) say(it, `slot ${s.name} is named after a field ("${w}"); name it for the role the column plays (label, group, second-group, period, category, series ...) and say in the recipe what it needs`);
  });
  // an embedded font: only in a theme item, only @font-face rules with woff2 data: URIs, its licence file named and present.
  // That block is the one place a data: URI and a font name are allowed; it is checked here, then left out of the checks below.
  let text = it.text;
  const fb = text.match(/<style id="theme-fonts">([\s\S]*?)<\/style>/);
  if (fb) {
    if (h.type !== 'theme') say(it, 'an embedded font (style#theme-fonts) belongs only in a theme item');
    const face = /@font-face\s*\{\s*font-family:\s*"[^"]+";(?:\s*[a-z-]+:\s*[^;{}()]+;)*\s*src:\s*url\(data:font\/woff2;base64,[A-Za-z0-9+/]+=*\)\s*format\("woff2"\);(?:\s*[a-z-]+:\s*[^;{}()]+;)*\s*\}/g;
    if (fb[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(face, '').trim()) say(it, 'style#theme-fonts may hold only @font-face rules with woff2 data: URIs');
    const lic = (fb[1].match(/themes\/([\w.-]+\.txt)/) || [])[1];
    if (!lic || !fs.existsSync(path.join(S.LIB, 'items', 'themes', lic))) say(it, 'an embedded font needs its licence file named in its block (themes/<file>.txt) and present in items/themes/');
    text = text.replace(fb[0], '');
  }
  // nothing from outside the file but ECharts (and, in a freeform chart, the pinned library files in support/item.js LIBRARIES)
  const refs = [...text.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"|(?<![A-Za-z])url\(([^)]*)\)|@import|<link\b/g)];   // url( in CSS, not createObjectURL(
  refs.forEach(m => {
    const v = m[1] || m[2] || m[0];
    if (v === S.ECHARTS || /^#/.test(v)) return;
    // a map the library ships (support/maps/<name>.js), loaded by an engine chart that draws it ("map": "<name>")
    const mp = m[1] && v.match(/^\.\.\/support\/maps\/([\w-]+)\.js$/);
    // the maps it draws: "map": "<name>" in an old chart's JSON, or map: "<name>" (any quoting) in a visual script
    const drawn = visual ? I.mapsOfScript(I.visualParts(block).script) : I.mapsOf(block);
    if (mp && !free && h.type === 'chart') { if (!drawn.includes(mp[1])) say(it, `loads "${v}" but its chart draws no map "${mp[1]}", or support/maps/${mp[1]}.js is missing`); return; }
    if (free && h.type === 'chart') { if (!(m[1] && I.LIBRARY_URLS.includes(v))) say(it, `loads "${v}" from outside the item; a freeform chart loads only the ECharts CDN and the pinned library files listed in support/item.js LIBRARIES (a new library: add its row there)`); }
    else say(it, `loads "${v}" from outside the item; only the ECharts CDN is allowed`);
  });
  // colours and fonts only through tokens
  const body = text
    .replace(/<style id="tokens">[\s\S]*?<\/style>/, '')
    .replace(/<script type="application\/json" id="theme">[\s\S]*?<\/script>/, '')
    .replace(/<!-- SOURCE[\s\S]*?<!-- SOURCE END -->/, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const hex = body.match(/(?<![&\w])#[0-9a-fA-F]{3,8}\b/);   // not an HTML entity such as &#9650;
  if (hex) say(it, `hard-coded colour ${hex[0]}; use a token such as var(--blue)`);
  if (/\b(?:rgba?|hsla?)\(/.test(body)) say(it, 'hard-coded rgb()/hsl() colour; use a token');
  const named = body.match(NAMED);
  if (named) say(it, `hard-coded colour "${named[1]}"; use a token`);
  const font = body.match(/font-family\s*:\s*([^;}"]*)/i) || body.match(/"fontFamily"\s*:\s*"([^"]*)"/);
  if (font && !/var\(--/.test(font[1])) say(it, `hard-coded font "${font[1].trim()}"; use var(--body-font) or var(--heading-font)`);
  /* a draw function's `font: {...}` is code (its fonts: drawScriptProblems), and so is a visual script's text (its fonts:
     visualProblems, which allows only h.theme fonts) */
  let cssOnly = free ? body.replace(/<script id="item-js">[\s\S]*?<\/script>/, '') : body;
  if (visual) cssOnly = cssOnly.replace(/<script type="text\/x-visual">[\s\S]*?<\/script>/g, '');
  const short = [...cssOnly.matchAll(/[{;\s]font\s*:\s*([^;}]*)/g)].find(m => !/var\(--[a-z-]*font\)/.test(m[1]) && m[1].trim() !== 'inherit');   // font: inherit is allowed
  if (short) say(it, `font shorthand without a font token: "${short[1].trim()}"`);

  // Saved items (not the hand-made originals): no dates, at most 6 points, no project word
  if (originals.includes(h.id)) return out;
  if (src) { const pw = projectWordsIn(it.src); if (pw.length) say(it, `holds ${pw.map(w => `"${w}"`).join(', ')}: ${pw.length > 1 ? 'words' : 'a word'} a project uses, never shown by a library item (support/project-words.txt): rewrite its name, purpose, comments, strings and sample rows in neutral words (Group A, Measure A, a step, a period)`); }
  let all = text.replace(/<style id="(tokens|deck-css|kit-css)">[\s\S]*?<\/style>/g, '').replace(/<script id="item-engine">[\s\S]*?<\/script>/, '').replace(S.ECHARTS, '');
  if (free) I.LIBRARY_URLS.concat('http://www.w3.org/2000/svg').forEach(u => { all = all.split(u).join(''); });   // a pinned version number or the SVG namespace is not a date
  const date = all.match(/\b(?:19|20)\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+'?\d{2}\b/i);
  if (date) say(it, `date "${date[0]}": a saved item carries no dates; use plain month names or "Group A"`);
  for (const m of it.text.matchAll(/<script type="application\/json">([\s\S]*?)<\/script>/g)) {
    let o; try { o = JSON.parse(m[1]); } catch (e) { say(it, 'chart JSON does not parse'); continue; }
    const cats = [].concat(o.xAxis || [], o.yAxis || []).filter(a => a && Array.isArray(a.data)).map(a => a.data.length);
    const pts = [].concat(o.series || []).filter(s => s.type !== 'heatmap').map(s => (s.data || []).length);
    const most = Math.max(0, ...cats, ...pts);
    if (most > 6) say(it, `${most} points; sample data is 4 to 6 points`);
  }
  return out;
}

/* ---------- folder items: themes, shells, mastheads, controls, slides, layouts, text boxes (references/add-an-item.md) ----------
   Each message names the fix. Written for item.js check as well (support/item.js calls pieceProblems). */
const NEED = { theme: ['theme.css'], 'font-set': ['fonts.css'], 'card-frame': ['frame.css'], shell: ['frame.html', 'frame.css'], masthead: ['masthead.html', 'masthead.css'], control: ['control.js'], nav: ['nav.js'], motion: ['motion.js'], effect: ['effect.css'],
  slide: ['slide.html'], layout: ['layout.html', 'layout.css'], text: ['text.visual.js'] };
const HTML_OF = { shell: 'frame.html', masthead: 'masthead.html', control: "control.js's html", nav: "nav.js's html", slide: 'slide.html', layout: 'layout.html' };
const NEEDED_PLACES = { shell: ['masthead', 'controls', 'nav', 'sections', 'footer'], masthead: ['title'], control: ['name', 'label'] };
const stripComments = t => String(t || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');
const kitLines = () => S.KIT_CSS.split('\n').map(l => l.trim()).filter(l => l.length >= 60);
const EMPTY_EL = n => !(n.children || []).some(c => (typeof c === 'string' ? c.trim() : true));
function pieceProblems(p, ctx = context()) {
  const out = [], h = p.h, say = m => out.push(`${p.folderRel}: ${m}`), kind = p.kind, seen = ctx.seen, names = ctx.names;
  const dataLine = h.data || '';
  // ---- the header (item.md)
  if (!h.id) { say('item.md has no id'); return out; }
  if (!/^[A-Z]{2}-\d{2,}$/.test(h.id)) say(`id "${h.id}" is not two letters, a hyphen and two digits`);
  if (seen[h.id]) say(`id ${h.id} is used twice, here and by ${seen[h.id]}: give the item you saved last the next free id, ${nextId(h.id.split('-')[0])}, in item.md, the folder name and line 1 of each file`);
  seen[h.id] = p.folderRel;
  if (retired.includes(h.id)) say(`id ${h.id} is retired (support/retired-ids.txt) and ids are never reused: give this item the next free id, ${nextId(h.id.split('-')[0])}, in item.md, the folder name and line 1 of each file`);
  if (!S.TYPES[h.type] || !I.PIECE_TYPES.includes(h.type)) say(`type "${h.type}" is not one of ${I.PIECE_TYPES.join(', ')}`);
  else if (p.typeDir !== S.TYPES[h.type]) say(`a ${h.type} belongs in items/${S.TYPES[h.type]}/`);
  const prefix = h.id.split('-')[0];
  if (h.type === 'slide' ? !S.GROUPS.includes(prefix) : S.PREFIX[h.type] !== prefix) say(`id prefix ${prefix} does not fit type ${h.type}`);
  if (h.name && p.folder !== `${h.id}-${h.name}`) say(p.single ? `the file is named ${p.folder}${p.ext} but its line 1 says "${h.id} ${h.name}": rename the file ${h.id}-${h.name}${p.ext}, or change line 1 to match the file` : `the folder is named ${p.folder} but its item.md says id ${h.id}, name ${h.name}: rename the folder ${h.id}-${h.name}, or change item.md to match the folder`);
  if (!h.name) say('item.md has no name: add "name: <a few neutral words joined by hyphens>", as the folder name says after the id');
  else if (names[`${h.type}:${h.name}`]) say(`name "${h.name}" also used by ${names[`${h.type}:${h.name}`]}`);   // unique within a type
  names[`${h.type}:${h.name}`] = p.folderRel;
  // ---- what a hand copy can carry in: its size, data files, shared code, too many or real-looking rows, project words
  const orig = originals.includes(h.id), mine = p.names.filter(f => f !== 'preview.html');
  const big = tooBig(h.type, mine.reduce((n, f) => n + fs.statSync(p.pathOf(f)).size, 0));
  if (big) say(big);
  mine.forEach(f => {
    const full = p.pathOf(f);
    if (fs.statSync(full).isDirectory()) return say(`${f}/ is a folder inside the item: an item is flat (item.md, its .html, .css and .js files, sample.json); delete it`);
    const licence = /\.txt$/.test(f) && /^(theme|font-set)$/.test(h.type);
    if (!/^(item\.md|sample\.json)$/.test(f) && !/\.(html|css|js)$/.test(f) && !licence) say(`${f} is a data or other file: an item holds only item.md, its .html, .css and .js files and its made-up sample rows in sample.json (a theme or font set also its licence .txt); delete it`);
    else if (!licence && f !== 'item.md') bundled(fs.readFileSync(full, 'utf8')).forEach(w => say(`${f} holds ${w}: a library item never carries the shared drawing code (a page loads it once); delete it`));
  });
  Object.entries(((p.sample || {}).rows) || {}).forEach(([spot, set]) => Object.entries(set || {}).forEach(([k, rs]) => {
    const m = Array.isArray(rs) && tooManyRows(h.type, rs.length, orig, `the ${spot} sample${k !== 'sample' ? ` "${k}"` : ''}: `);
    if (m) say(m);
  }));
  if (!orig) {
    const real = Object.values(((p.sample || {}).rows) || {}).flatMap(set => Object.values(set || {})).filter(Array.isArray).flatMap(rs => rs.flatMap(r => Object.entries(r || {}).filter(([, x]) => realLooking(x))));
    if (real.length) say(`its sample rows: ${real.length} sample value${real.length > 1 ? 's look' : ' looks'} like real data (${real[0][1]} in column ${real[0][0]}): sample values are made up and round (60, 45, 80, 412000 ...); replace the rows`);
    const pw = [...new Set(mine.filter(f => !/\.txt$/.test(f) && !fs.statSync(p.pathOf(f)).isDirectory()).flatMap(f => projectWordsIn(f + ' ' + fs.readFileSync(p.pathOf(f), 'utf8'))).concat(projectWordsIn(p.folder)))];
    if (pw.length) say(`holds ${pw.map(w => `"${w}"`).join(', ')}: ${pw.length > 1 ? 'words' : 'a word'} a project uses, never shown by a library item (support/project-words.txt): rewrite its name, purpose, text and sample in neutral words (a step, Group A, Measure A, a period)`);
  }
  if (!h.purpose || /^WRITE/i.test(h.purpose)) say('item.md has no purpose: add "purpose: Use for <what it shows and when to use it>." (neutral words, no project words)');
  else if (!/^Use for( |$)/.test(h.purpose)) say('the purpose must start with "Use for"');
  if (h.recipe !== undefined && !h.data) say('a recipe without a data note');
  if (kind === 'nav') { if (h.sits !== 'top' && h.sits !== 'side') say('a nav needs "sits: top" (tabs across the top) or "sits: side" (a rail down the side) in item.md'); }
  else if (h.sits !== undefined && h.sits !== 'top') say('sits: top is the only value');
  if (h.fonts !== undefined) {   // a theme's paired font set: an id of a font-set item
    if (kind !== 'theme') say('fonts: belongs on a theme only');
    else if (!fs.existsSync(path.join(S.LIB, 'items', 'font-sets')) || !fs.readdirSync(path.join(S.LIB, 'items', 'font-sets')).some(d => d.startsWith(h.fonts + '-'))) say(`fonts: ${h.fonts} is not a font-set item id`);
  }
  // ---- the files its type needs, and line 1 of each
  (NEED[kind] || []).forEach(f => { if (!p.has(f)) say(`${f} is missing`); });
  p.places.filter(x => x.bad).forEach(x => say(`places: "${x.bad}" is not "<name> (optional, box)"`));
  /* sample words for {{places}} (a masthead, the shell): sample.json; a control, nav or motion: its "sample:" top line; a box: its own rows */
  if (!p.single && p.places.some(x => x.name && !x.box) && kind !== 'control' && !p.has('sample.json')) say('sample.json is missing (the sample words for its places)');
  if (p.single && ['control', 'nav', 'motion'].includes(kind) && !p.sample) say('no "sample: {json}" top line: the preview\'s sample settings, as one line of JSON under the other top lines');
  if (p.sampleError) say(`${p.single ? 'its sample: line' : 'sample.json'} does not parse (${p.sampleError})`);
  if (Object.values((p.sample || {}).rows || {}).length && fs.existsSync(path.join(p.dir, 'sample.json')) && !p.single && /"rows"\s*:/.test(p.read('sample.json') || '')) say('sample.json holds rows: a box\'s sample rows sit in its own .visual.js (export const sample = [ ... ]); a slide\'s preview rows under "spots"');
  p.visuals.filter(v => v.rowsError).forEach(v => say(`${v.file}: its export const sample does not run (${v.rowsError})`));
  const lineOne = { html: f => `<!-- ${h.id} ${h.name}, copied from the design library. Edit freely. -->`, css: f => `/* ${h.id} ${h.name}, copied from the design library. Edit freely. */`, js: f => `// ${h.id} ${h.name}, copied from the design library. Edit freely.` };
  p.names.forEach(f => {
    const ext = (f.match(/\.(html|css|js)$/) || [])[1];
    if (!ext || f === 'preview.html') return;
    const first = (p.read(f) || '').split('\n')[0].trim();
    if (/\.visual\.js$/.test(f)) { if (!/^\/\/ [A-Z]{2}-\d{2,} \S+, copied from the design library\. Edit freely\.$/.test(first)) say(`line 1 of ${f} is not "// <id> <name>, copied from the design library. Edit freely."`); return; }
    if (first !== lineOne[ext]()) say(`line 1 of ${f} is not "${lineOne[ext]().replace(/^(<!-- |\/\* |\/\/ )|( -->| \*\/)$/g, '')}" as a comment`);
  });
  // ---- no shared engine, tokens or kit styles in any file (preview.html loads them from support/)
  const kit = kitLines();
  p.names.filter(f => /\.(html|css|js)$/.test(f) && f !== 'preview.html' && f !== 'theme.css' && f !== 'theme-fonts.css' && f !== 'fonts.css').forEach(f => {
    const t = p.read(f);
    if (/id="item-engine"|ItemEngineInside|<style id="tokens"|<style id="kit-css"|--[a-z-]+\s*:\s*#[0-9a-fA-F]{3,8}\s*;/.test(t) || kit.some(l => t.includes(l))) say(`the shared engine, tokens or kit styles are in ${f}; delete them (preview.html loads them from support/)`);
  });
  // ---- a control or nav is one file: top comments, export const html = `...`;, export const css = `...`;, then its behaviour
  if (p.oneFile && p.has(p.oneFile)) {
    const f = p.oneFile;
    if (p.part('html') === null) say(`${f} has no export const html = \`...\`; (the markup of one instance)`);
    if (p.part('css') === null) say(`${f} has no export const css = \`...\`; (its styles)`);
    if (/^\s*export/m.test(p.part('js') || '')) say(`${f}: only html and css are exported; the behaviour below them is plain script`);
    [['html', p.part('html')], ['css', p.part('css')]].forEach(([k, t]) => { if (['`', String.fromCharCode(92), '${'].some(c => String(t || '').includes(c))) say(`${f}'s ${k} holds a backtick, a backslash or \${: it is plain quoted text`); });
  }
  // ---- places: the files and item.md say the same list
  const htmlName = HTML_OF[kind], html = p.oneFile ? p.part('html') || '' : htmlName ? p.read(htmlName) || '' : '';
  const inFiles = I.placesIn(html), listed = p.places.filter(x => x.name).map(x => x.name);
  inFiles.filter(n => !listed.includes(n)).forEach(n => say(`place {{${n}}} is not listed in item.md`));
  listed.filter(n => !inFiles.includes(n)).forEach(n => say(`place ${n} is listed but in no file`));
  (NEEDED_PLACES[kind] || []).filter(n => !inFiles.includes(n)).forEach(n => say(`no {{${n}}} place in ${htmlName}`));
  // a figure in a {{place}}: a figure shows only through a box
  Object.entries(((p.sample || {}).places) || {}).forEach(([k, v]) => {
    const f = typedFigure(String(v).replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' '));
    if (f) say(`a figure in a {{place}}: {{${k}}} holds "${f}" in sample.json; show it through a box`);
  });
  Object.keys(((p.sample || {}).places) || {}).filter(k => !listed.includes(k)).forEach(k => say(`sample.json has a place "${k}" that item.md does not list`));
  listed.filter(n => kind !== 'control' && !p.places.find(x => x.name === n).box && !(n in ((p.sample || {}).places || {}))).forEach(n => say(`sample.json has no sample for place ${n}`));
  // ---- boxes: one <spot>.visual.js each, with sample rows; the places, spots and item.md agree
  const libBoxes = {};
  (h.boxes || '').split(';').map(s => s.trim()).filter(Boolean).forEach(s => { const m = s.match(/^([\w-]+)=([A-Z]{2}-\d{2,})$/); if (m) libBoxes[m[1]] = m[2]; else say(`boxes: "${s}" is not "<spot>=<library id>"`); });
  p.visuals.forEach(v => {
    const where = v.named ? `the box in spot "${v.spot}" (${v.id})` : `the box in spot "${v.spot}" (${v.file})`;
    const rows = (((p.sample || {}).rows) || {})[v.spot];
    if (!rows || !Object.values(rows).some(r => Array.isArray(r) && r.length)) say(v.named ? `spot ${v.spot}: no preview rows (sample.json "spots": { "${v.spot}": { "sample": [ ... ] } }) and ${v.id} has none of its own` : `${v.file} has no sample rows: add export const sample = [ {...}, ... ] to it`);
    let src = null;
    if (v.own) src = { h };
    else if (v.id) { try { src = I.get(v.id); } catch (e) { src = I.jsxOf(v.id); }   /* a .jsx hero card or table: the box holds its own copy of the script */
      if (!src || !(src.react || I.isVisual(I.blockOf(src.text)))) { say(`${where} names ${v.id}, not a library chart, table or hero card: name the visual item whose script it holds, or make one first`); src = null; } }
    if (!v.id) src = null;
    if (src) {
      if (v.own && !dataLine) say(`${v.file}: no data note in item.md ("data: figure (number, figure)")`);
      const b = I.boxProblems(v.text, rows || {}, null, src.h.data);
      b.problems.forEach(m => say(`${where}: ${m}`));
      Object.values(I.CORE.header(v.text).columns).flatMap(c => [].concat(c == null ? [] : c)).forEach(c => { const w = fieldWord(String(c).toLowerCase()); if (w) say(`${where}: sample column ${c} is named after a field ("${w}"); name it for its role (group, measure_a, period ...)`); });
    }
    // the box's place or spot
    if (kind === 'masthead' || kind === 'layout') {
      if (!listed.includes(v.spot)) say(`${v.file} has no {{${v.spot}}} place in ${htmlName}`);
      else if (!p.places.find(x => x.name === v.spot).box) say(`place ${v.spot} has ${v.file}: mark it (box) in item.md`);
      if (!v.own && libBoxes[v.spot] !== v.id) say(`item.md boxes: ${v.spot}=${v.id} is not listed (boxes: ${h.boxes || 'none'})`);
    }
  });
  p.places.filter(x => x.box).forEach(x => { if (!p.visuals.some(v => v.spot === x.name)) say(`${x.name === 'period' ? '{{period}} is a box: ' : `place ${x.name} is a box: `}add ${x.name}.visual.js`); });
  if (kind === 'masthead' && inFiles.includes('period') && !p.visuals.some(v => v.spot === 'period')) say('the period place is typed text: {{period}} is a box (period.visual.js, the masthead\'s own script)');
  Object.keys(libBoxes).forEach(s => { if (!p.visuals.some(v => v.spot === s)) say(`item.md boxes names ${s}, which has no ${s}.visual.js`); });
  if (kind === 'layout') I.walk(I.parse(html), n => { const f = I.attr(n, 'data-visual-file'); if (f !== null && !p.has(f)) say(`a spot names ${f}, not in the folder`); });
  // ---- by type
  if (kind === 'slide') {
    const tree = I.parse(html);
    if (!new RegExp(`<section id="${h.name}" data-component="${h.id}"`).test(html)) say(`slide.html's section must open <section id="${h.name}" data-component="${h.id}"> (the name and id in item.md); a selector in slide.css names it too (#${h.name})`);
    if (p.has('slide.css')) {   // its own styles reach only this slide: each rule starts with the section's id
      const sc = (p.read('slide.css') || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '');
      const off = sc.replace(/\{[^{}]*\}/g, '{').split('{').map(s => s.trim()).filter(Boolean).find(sel => !sel.split(',').every(s => s.trim().startsWith(`#${h.name}`)));
      if (off) say(`slide.css: the rule "${off.slice(0, 50)}" does not start with #${h.name}, so it would style other slides too: start every selector with #${h.name}`);
    }
    I.slideProblems(html).forEach(m => say(m));
    I.walk(tree, n => {
      const spot = I.attr(n, 'data-spot');
      if (spot && /^(chart|table)(-\d+)?$/.test(spot) && I.attr(n, 'data-item') === null) { say(`spot "${spot}" names no chart or table: <div data-spot="${spot}" data-item="<visual id>"></div> (the slide names the library item; its preview rows in sample.json "spots")`); return false; }
      if (I.attr(n, 'data-visual-file') !== null) say(`spot "${spot || ''}" has data-visual-file: a slide carries no copy of its chart; delete the attribute (data-item names the item)`);
      if (n.tag === 'td') { const f = typedFigure(I.textOf(n)); if (f) say(`typed figure "${f}" in a table cell: a table is a TB item's box, its figures from rows`); }
    });
    p.visuals.filter(s => /^(chart|table)(-\d+)?$/.test(s.spot)).forEach(s => {
      let x = null; try { x = I.get(s.id); } catch (e) { x = null; }
      if (!x || !I.isVisual(I.blockOf(x.text))) say(`the box in spot "${s.spot}" names data-item="${s.id}", not a library chart, table or hero card: name an existing visual item; none fits: make the CT or TB item first`);
    });
    p.names.filter(f => /\.visual\.js$/.test(f)).forEach(f => say(`${f}: a slide carries no copy of its chart; delete it (the spot's data-item names the library item, its preview rows go in sample.json "spots")`));
    Object.keys((p.sample || {}).spots || {}).filter(s => !p.visuals.some(v => v.spot === s)).forEach(s => say(`sample.json spots names ${s}, which is no spot naming a library item in slide.html`));
  }
  if (kind === 'text') {
    const t = p.read('text.visual.js') || '';
    if (/class="[^"]*\bfigure-\d/.test(t)) say('a figure-n span: write the figure in the box\'s script, h.format(h.first(rows, figure), format)');
    if (/WORD:/.test(t)) say('a WORD: marker: the script\'s sentences are the sample wording; delete the marker');
    if (!p.visuals.some(v => v.spot === 'text' && v.own)) say('text.visual.js must be the item\'s own script (line 1 names this item\'s id)');
    if (p.has('text.css')) say('text.css: a text box is one file; its styles go in text.visual.js as export const css = `...`; (after its export default)');
    if (!dataLine) say('no data note in item.md ("data: figure (number, figure); figure_2 (text, figure)")');
  }
  if (kind === 'masthead') {
    const tree = I.parse(html);
    if (!/data-masthead="[^"]+"/.test(html)) say('no root carrying data-masthead="<kind>"');
    p.places.filter(x => x.name && x.optional).forEach(x => {
      let alone = false;
      I.walk(tree, n => { if ((n.children || []).some(c => typeof c === 'string' && c.includes(`{{${x.name}}}`))) alone = (n.children || []).length === 1 && n.children[0].trim() === `{{${x.name}}}`; });
      if (!alone) say(`place {{${x.name}}} must sit alone in its own element, so the fill can remove that element when the place is empty and no gap, separator or label is left`);
    });
    if (!h.data) say('no data note in item.md for the period box ("data: value (text, figure)")');
  }
  if (kind === 'shell') {
    if (!/data-shell="[^"]+"/.test(html)) say('no root carrying data-shell="<kind>"');
    if (/\bdata-nav\b/.test(html) || p.has('frame.js')) say('a shell holds no nav of its own: the {{nav}} place takes a nav item');
  }
  if (kind === 'motion') {   // a small script applied to a chart, table or figure the project already has (references/add-an-item.md)
    const js = stripComments(p.read('motion.js') || ''), s = p.sample || {};
    if (!/^Use for\b/.test(h.purpose || '')) say('the purpose must start with "Use for"');
    if (!h.fits) say('item.md has no "fits:" line saying which kinds of visual it works on');
    if (!h.settings) say('item.md has no "settings:" line (the keys it takes, or "none")');
    if (!['"', "'"].some(q => js.includes('window.__motions[' + q + h.name + q + ']'))) say(`motion.js does not register itself under its own name: window.__motions["${h.name}"] = function (box, ctx) { ... }`);
    if (/getElementById\(\s*['"`]|querySelector(All)?\(\s*['"`]#|\bs\d+_\w+|\b[A-Z]{2}-\d{2,}\b/.test(js)) say('motion.js names a section or a specific item: it reads only box and ctx');
    if (/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/.test(js)) say('motion.js has a typed colour: read a token with getComputedStyle, or use the chart\'s own colours');
    if (/prefers-reduced-motion|matchMedia/.test(js)) say('motion.js handles reduced motion itself: the runtime does not call it then; delete that code');
    if (!/ctx\.done\(\)/.test(js)) say('motion.js never calls ctx.done()');
    if (!/^\(function\s*\(\s*\)\s*\{[\s\S]*\}\)\s*\(\s*\)\s*;$/.test(js.trim()) || (js.match(/\(function/g) || []).length !== 1) say('motion.js is not wrapped in one function: (function () { ... })(); with nothing declared outside it');
    let on = null; try { on = I.get(s.on_item); } catch (e) { on = I.jsxOf(s.on_item); }
    if (on && on.react) (ctx.warnings || WARNINGS).push(`${p.folderRel}: its sample's on_item ${s.on_item} is a .jsx item, which a motion's preview cannot draw: its gallery picture shows no item to move (name a chart for the preview, or leave it)`);
    else if (!on || !I.isVisual(I.blockOf(on.text))) say(`${p.single ? 'its sample: line' : 'sample.json'} "on_item" must name a library chart, table or hero card the preview applies it to`);
  }
  if (kind === 'effect') {   // a slide effect: one style file a deck copies as support/motion/<name>.css (between slides, or a build's parts)
    const css = (p.read('effect.css') || '').replace(/\/\*[\s\S]*?\*\//g, ''), acts = String(h.acts || '').split(/[\s(]/)[0];
    if (!['slide', 'part'].includes(acts)) say('item.md needs "acts: slide" (the whole slide, as it arrives) or "acts: part" (one part of a slide, on a click)');
    else {
      const want = acts === 'part' ? `[data-build="${h.name}"]` : `[data-transition="${h.name}"]`;
      if (!css.includes(want)) say(`effect.css has no rule on ${want}: the deck sets that attribute ${acts === 'part' ? 'on each part of a build' : 'on each slide that uses the effect'}`);
      [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].map(m => m[1].trim()).filter(Boolean).forEach(sel => {
        if (!sel.split(',').every(x => x.includes(want))) say(`effect.css: the rule "${sel.slice(0, 50)}" is not on ${want}: an effect styles only what it moves`);
      });
    }
    if (!/prefers-reduced-motion:\s*reduce/.test(css)) say('effect.css does not show the end state under reduced motion: add @media (prefers-reduced-motion: reduce) with the end state and no transition');
    if (!/@media[^{]*\bprint\b/.test(css)) say('effect.css does not show the end state in print: add print to that @media rule');
    if (!/\.is-export\b/.test(css)) say('effect.css does not show the end state in an export: add an html.is-export rule with the end state and no transition');
    p.names.filter(f => !['item.md', 'effect.css', 'preview.html'].includes(f)).forEach(f => say(`${f}: an effect is item.md and effect.css only`));
  }
  if (kind === 'nav') {
    const js = stripComments(p.part('js') || ''), css = stripComments(p.part('css') || '');
    if (!/data-nav-kind="[^"]+"/.test(html)) say('no root carrying data-nav-kind="<name>"');
    let hasList = false;
    I.walk(I.parse(html), n => {
      if (I.attr(n, 'data-nav') !== null) { hasList = true; if (!EMPTY_EL(n)) say('the data-nav element must be empty: nav.js fills it from window.__tabs'); }
      (n.children || []).forEach(c => { if (typeof c === 'string' && c.replace(/<!--[\s\S]*?-->/g, '').trim()) say(`nav.js's html holds typed text ("${c.trim().slice(0, 30)}"): the labels come from window.__tabs`); });
    });
    if (!hasList) say('no data-nav element: add an empty list element marked data-nav that nav.js fills from window.__tabs');
    if (/getElementById\(\s*['"`]|querySelector(All)?\(\s*['"`]#|\bs\d+_\w+|\b(run\.py|deck\.js)\b/i.test(js)) say('nav.js names a section or a tool: it reads section ids only from window.__tabs');
    if (!/__tabs/.test(js)) say('nav.js does not read window.__tabs');
    if (!/addEventListener\(\s*['"]item:layout['"]/.test(js) || !/['"]item:tab['"]/.test(js) || !/dispatchEvent\([^;]*['"]item:layout['"]/.test(js)) say('nav.js must rebuild on item:layout and fire item:tab and item:layout after a switch');
    if (!/beforeprint/.test(js)) say('nav.js does not show every section before printing (beforeprint)');
    if (!/:focus-visible/.test(css)) say("nav.js's css has no visible :focus-visible");
    if (!/min-height:\s*(4\d|[5-9]\d)px/.test(css)) say("nav.js's css: targets must be at least 40px tall (min-height: 44px)");
    if (/font-family:\s*(?!\s|var\(|inherit)/.test(css)) say("nav.js's css names a font: use var(--body-font)");
    if (!/@media[^{]*max-width/.test(css)) say("nav.js's css has no narrow-screen rule (@media (max-width: ...))");
  }
  if (kind === 'control') {   // one set of files per kind of control; each use is a page-map line (references/add-an-item.md)
    const code = stripComments(p.part('js') || ''), css = stripComments(p.part('css') || ''), htmlText = (html || '').replace(/<!--[\s\S]*?-->/g, '');
    if (!h.kind) say('item.md has no "kind: <the word used in the page map>"');
    else {
      if (!/^[a-z][a-z-]*$/.test(h.kind)) say('kind: one lowercase word (hyphens allowed)');
      I.pieces().filter(o => o.kind === 'control' && o.h.id !== h.id && o.h.kind === h.kind).forEach(o => say(`kind "${h.kind}" is also the kind of ${o.folder}`));
    }
    if (/^(const|let|var)\s+(name|shows|rows|start)\b/m.test(code)) say('control.js opens with consts typed for one use (name, shows, rows): read them from script[data-settings]');
    if (!/script\[data-settings\]/.test(code)) say('control.js does not read script[data-settings]');
    if (/getElementById\(\s*['"`]|\bs\d+_\w+|\b(ItemHost|ItemEngine|itemRedraw|run\.py|deck\.js|report|dashboard)\b/i.test(code)) say('control.js names a section or a tool: ids come from the settings');
    if (!/data-control="/.test(code) || !/['"]item:layout['"]/.test(code) || !/['"]item:change['"]/.test(code)) say('control.js must find every [data-control="<kind>"], send item:change and fire item:layout');
    if (/data-tab-hidden/.test(code)) say('control.js touches data-tab-hidden: a control owns hidden, tabs own data-tab-hidden');
    // no word of the sample (its label, option labels, target ids) in any file: nothing in them is about one use
    const s = p.sample || {}, st = s.settings || {}, words = new Set();
    if (s.label) words.add(String(s.label));
    Object.keys(st.options || {}).forEach(k => { words.add(k); [].concat(st.options[k]).forEach(x => words.add(String(x))); });
    [...String(s.target_html || '').matchAll(/\bid="([^"]+)"/g)].forEach(m => words.add(m[1]));
    [["control.js's html", htmlText], ["control.js's css", css], ["control.js's behaviour", code]].forEach(([fn, text]) => {
      [...words].filter(w => w.length >= 3).forEach(w => {
        if (new RegExp('(^|[^\\w-])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w-])').test(text)) say(`${fn} holds "${w}", a word of the sample: nothing in a control's files is about one use; it lives in sample.json`);
      });
    });
    if (/\bdata-name="(?!\{\{name\}\})/.test(htmlText) || /\[data-name\b/.test(css + code)) say('a control file names an instance (data-name): the host makes the name; select by data-control="<kind>"');
    if (/<script[^>]*data-settings/.test(htmlText)) say("control.js's html holds a script[data-settings]: the host writes it in each instance");
    if (s.settings === undefined) say(`${p.single ? 'its sample: line' : 'sample.json'} has no "settings"`);
    if (!/<button\b|<input\b|<select\b|<textarea\b|createElement\(\s*['"](button|input|select|textarea)['"]/.test(htmlText + code)) say('a control needs a real <button>, <input> or <select>, not a clickable <div> or <span>');
    if (!/:focus-visible/.test(css)) say(`control.js's css has no visible :focus-visible rule: add [data-control="<kind>"] button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }`);
    if (!/aria-(pressed|selected|checked|expanded)/.test(htmlText + code)) (ctx.warnings || WARNINGS).push(`${p.folderRel}: control has no pressed or selected state attribute (aria-pressed, aria-selected, aria-checked or aria-expanded): a screen reader cannot tell which option is on; set one in control.js, or ignore this for an input or an action button`);
    let root = null; const optEls = [];
    I.walk(I.parse(html), n => { if (n.tag === '#root') return; if (I.attr(n, 'data-control') !== null && !root) root = n; if (I.attr(n, 'data-options') !== null) optEls.push(n); });
    if (!root) say('no root carrying data-control="<kind>" and data-name="{{name}}"');
    else {
      if (I.attr(root, 'data-name') !== '{{name}}') say('the root\'s data-name must be {{name}}');
      if (h.kind && I.attr(root, 'data-control') !== h.kind) say(`the root's data-control must be the kind: data-control="${h.kind}"`);
    }
    if (h.options && !optEls.length) say("item.md lists options: control.js's html needs an empty element marked data-options");
    if (!h.options && optEls.length) say("control.js's html has data-options but item.md has no 'options:' line");
    optEls.forEach(n => { if (!EMPTY_EL(n)) say('the data-options element must be empty: options come from the settings; sample options live in sample.json'); });
    if (h.settings) h.settings.replace(/\([^)]*\)/g, '').split(/[;,]/).map(x => x.trim()).filter(Boolean).forEach(k => { if (!new RegExp('\\b' + k + '\\b').test(code)) say(`item.md names the setting ${k} but control.js never reads it`); });
  }
  if (kind === 'theme') {
    const css = p.read('theme.css') || '', t = I.parseThemeCss(css);
    const base = (() => { try { return I.pieceTheme(S.DEFAULT_THEME); } catch (e) { return null; } })();
    if (!/:root\s*\{/.test(css)) say('theme.css holds no :root block');
    if (base && p.h.id !== S.DEFAULT_THEME) Object.keys(base.css).filter(k => !(k in t.css)).forEach(k => say(`theme.css lacks the token ${k}`));
    if (!t.series.length) say('theme.css has no --series-1 token: the chart series order is --series-1: var(--<colour>) ...');
    const bad = (css.match(/--series-\d+\s*:\s*[^;]+/g) || []).filter(s => !/:\s*var\(--[\w-]+\)\s*$/.test(s));
    bad.forEach(s => say(`${s.split(':')[0]} holds a colour: point it at a colour token (--series-1: var(--navy))`));
    t.series.forEach((s, i) => { if (!(s in t.css)) say(`--series-${i + 1} points at ${s}, which is no token of the theme`); });
    const nums = (css.match(/--series-(\d+)\s*:/g) || []).map(s => +s.match(/\d+/)[0]);
    nums.forEach((n, i) => { if (n !== i + 1) say('the --series tokens must run 1, 2, 3 ... in order'); });
    p.names.filter(f => !/^(theme\.css|theme-fonts\.css|item\.md|preview\.html)$/.test(f) && !/\.txt$/.test(f)).forEach(f => { if (/#[0-9a-fA-F]{6}\b|rgba?\(/.test(p.read(f) || '')) say(`theme: a colour repeated outside theme.css (in ${f}); keep it in theme.css only`); });
    if (p.has('theme-fonts.css')) {
      const fc = p.read('theme-fonts.css'), face = /@font-face\s*\{\s*font-family:\s*"[^"]+";(?:\s*[a-z-]+:\s*[^;{}()]+;)*\s*src:\s*url\(data:font\/woff2;base64,[A-Za-z0-9+/]+=*\)\s*format\("woff2"\);(?:\s*[a-z-]+:\s*[^;{}()]+;)*\s*\}/g;
      if (fc.replace(/\/\*[\s\S]*?\*\//g, '').replace(face, '').trim()) say('theme-fonts.css may hold only @font-face rules with woff2 data: URIs');
      const lic = (fc.match(/themes\/([\w.-]+\.txt)/) || [])[1];
      if (!lic || !p.has(lic)) say('an embedded font needs its licence .txt in the theme folder, named in theme-fonts.css (themes/<file>.txt)');
    }
  }
  if (kind === 'font-set') {
    const fc = p.read('fonts.css') || '', plain = fc.replace(/\/\*[\s\S]*?\*\//g, ''), root = (plain.match(/:root\s*\{([\s\S]*?)\}/) || [])[1];
    if (root === undefined) say('fonts.css holds no :root block');
    else ['--heading-font', '--body-font', '--mono-font'].forEach(k => { if (!new RegExp(`(^|[;\\s])${k}\\s*:`).test(root)) say(`fonts.css does not set ${k}`); });
    if (/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/.test(plain.replace(/url\(data:[^)]*\)/g, ''))) say('fonts.css holds a colour; a font set sets fonts only');
    if (/(^|[;{\s])--(?!heading-font|body-font|mono-font)[\w-]+\s*:/.test(root || '')) say('fonts.css sets a token other than --heading-font, --body-font, --mono-font');
    const face = /@font-face\s*\{\s*font-family:\s*"[^"]+";(?:\s*[a-z-]+:\s*[^;{}()]+;)*\s*src:\s*url\(data:font\/woff2;base64,[A-Za-z0-9+/]+=*\)\s*format\("woff2"\);(?:\s*[a-z-]+:\s*[^;{}()]+;)*\s*\}/g;
    if (plain.replace(/:root\s*\{[\s\S]*?\}/, '').replace(face, '').trim()) say('fonts.css may hold one :root block and @font-face rules with woff2 data: URIs');
    if (/@font-face/.test(plain) && !p.names.some(f => /\.txt$/.test(f))) say('an embedded font needs its licence .txt in the folder');
  }
  if (kind === 'card-frame') {
    const fc = (p.read('frame.css') || '').replace(/\/\*[\s\S]*?\*\//g, ''), want = `[data-card-frame="${h.name}"]`;
    fc.replace(/\{[^{}]*\}/g, '{').split('{').map(s => s.trim()).filter(Boolean).forEach(sel => {
      if (!sel.split(',').every(s => s.trim().startsWith(want))) say(`frame.css: the rule "${sel.slice(0, 40)}" does not start with ${want}`);
    });
    if (!fc.trim()) say('frame.css holds no rule');
  }
  // ---- the rule, any type: data only through a box; no old marks
  p.names.filter(f => /\.(html|css|js)$/.test(f) && f !== 'preview.html' && f !== 'theme-fonts.css' && f !== 'fonts.css').forEach(f => {
    const plain = (p.read(f) || '').replace(/<!--[\s\S]*?-->/g, '');
    if (/\bdata-echart\b/.test(plain)) say(`${f}: a static chart ([data-echart]) shows data without a script: make it a box (a spot naming a library visual item and its .visual.js)`);
    if (/\bdata-draw\b/.test(plain)) say(`${f}: an old freeform box ([data-draw]): a box whose script returns a draw function`);
    if (/<script type="text\/x-visual"|<script[^>]*data-rows/.test(plain)) say(`${f}: a box's script and rows are files (<spot>.visual.js, sample.json), not markup`);
  });
  // ---- colours and fonts only through tokens; nothing from outside; text and motion checks
  const own = p.names.filter(f => /\.(html|css|js)$/.test(f) && !/\.visual\.js$/.test(f) && !['preview.html', 'theme.css', 'theme-fonts.css', 'fonts.css'].includes(f));
  /* a box's own styles (its export const css: a text box keeps them there) are checked as a css file of the item */
  const visCss = Object.fromEntries(p.visuals.map(v => [`${v.file}'s css`, I.CORE.cssOf(v.text)]).filter(([, c]) => c.trim()));
  const readOwn = f => (f in visCss ? visCss[f] : p.read(f));
  own.concat(Object.keys(visCss)).forEach(f => {
    const body = (readOwn(f) || '').replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const hex = body.match(/(?<![&\w])#[0-9a-fA-F]{3,8}\b/);
    if (hex) say(`${f}: hard-coded colour ${hex[0]}; use a token such as var(--blue)`);
    if (/\b(?:rgba?|hsla?)\(/.test(body)) say(`${f}: hard-coded rgb()/hsl() colour; use a token`);
    const named = body.match(NAMED);
    if (named) say(`${f}: hard-coded colour "${named[1]}"; use a token`);
    const font = body.match(/font-family\s*:\s*([^;}"]*)/i);
    if (font && !/var\(--/.test(font[1])) say(`${f}: hard-coded font "${font[1].trim()}"; use var(--body-font) or var(--heading-font)`);
    const short = [...body.matchAll(/[{;\s]font\s*:\s*([^;}]*)/g)].find(m => !/var\(--[a-z-]*font\)/.test(m[1]) && m[1].trim() !== 'inherit');
    if (short && (/\.(css)$/.test(f) || f in visCss)) say(`${f}: font shorthand without a font token: "${short[1].trim()}"`);
    const refs = [...body.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"|(?<![A-Za-z])url\(([^)]*)\)|@import|<link\b/g)].filter(m => !/^#/.test(m[1] || ''));
    refs.forEach(m => say(`${f}: loads "${m[1] || m[2] || m[0]}" from outside the item`));
  });
  const css = own.filter(f => f.endsWith('.css')).map(f => p.read(f)).concat(Object.values(visCss)).join('\n'), js = own.filter(f => f.endsWith('.js')).map(f => p.read(f)).join('\n');
  styleProblems(`<style id="item-css">\n${css}\n</style>\n<script id="item-js">\n${js}\n</script>`, html).forEach(m => say(m));
  (I.parseNote(h.data) || []).filter(s => s.name).forEach(s => { const w = fieldWord(s.name); if (w) say(`slot ${s.name} is named after a field ("${w}"); name it for the role the column plays`); });
  /* a one-file item: its top comment lines are what item.md is for a folder */
  return [...new Set(p.single ? out.map(m => m.replace(/\bitem\.md\b/g, 'its top lines').replace(/sample\.json/g, 'its sample: line')) : out)];
}

/* ---------- .jsx items: hero cards, tables, text boxes, controls and slides, one file <id>-<name>.jsx each ----------
   Line 1 names it, "// Use for ...", "// data: ..." (a control: none needed), its made-up sample (export const sample; a control,
   or a slide whose data line says none: none needed), a default Preview drawing the sample, its outer element marked
   data-lib="<id>" (a slide: its <Slide layout="<id>">, or data-layout or data-lib), the size limit of its type, and (saved items,
   not the hand-made originals) at most 6 sample rows, no project word and no real-looking sample value. Its export const css is
   checked as an item's styles. Drawn in the gallery's one build (support/react-draw.js buildAll), and alone by item.js check <id>. */
/* the value of export const sample in a .jsx: run as a JavaScript value (JSON or an object literal), or { error } */
function jsxSample(t) {
  const lines = String(t).split('\n'), i = lines.findIndex(l => /^export const sample\s*=/.test(l));
  if (i === -1) return null;
  let j = i;
  if (!/;\s*$/.test(lines[i])) while (j < lines.length && !/^(\]|\})?;\s*$/.test(lines[j])) j++;
  const expr = lines.slice(i, j + 1).join('\n').replace(/^export const sample\s*=\s*/, '').replace(/;\s*$/, '');
  try { return { value: new Function('"use strict"; return (' + expr + ');')() }; } catch (e) { return { error: e.message }; }
}
function reactProblems(r, ctx = context()) {
  const out = [], h = r.h, say = m => out.push(`${r.rel}: ${m}`), seen = ctx.seen, names = ctx.names, t = r.jsx;
  const fileId = (path.basename(r.file).match(/^([A-Z]{2}-\d{2,})-(.+)\.jsx$/) || []);
  if (!h.id) { say(`line 1 does not name the item: make it "// ${fileId[1] || '<id>'} ${fileId[2] || '<name>'}, copied from the design library. Edit freely."`); return out; }
  if (path.basename(r.file) !== `${h.id}-${h.name}.jsx`) say(`the file is named ${path.basename(r.file)} but its line 1 says "${h.id} ${h.name}": rename the file ${h.id}-${h.name}.jsx, or change line 1 to match the file`);
  if (seen[h.id]) say(`id ${h.id} is used twice, here and by ${seen[h.id]}: give the item you saved last the next free id, ${nextId(h.id.split('-')[0])}, in its line 1 and its file name`);
  seen[h.id] = r.rel;
  if (retired.includes(h.id)) say(`id ${h.id} is retired (support/retired-ids.txt) and ids are never reused: give this item the next free id, ${nextId(h.id.split('-')[0])}`);
  const prefix = h.id.split('-')[0];
  if (h.type === 'slide' ? !S.GROUPS.includes(prefix) : S.PREFIX[h.type] !== prefix) say(`id prefix ${prefix} does not fit type ${kindWord(h.type)} (the next free id: build-index.js --next-id ${h.type === 'layout' ? 'LY' : h.type.replace(' ', '-')})`);
  if (names[`${h.type}:${h.name}`]) say(`name "${h.name}" also used by ${names[`${h.type}:${h.name}`]}`);
  names[`${h.type}:${h.name}`] = r.rel;
  if (!h.purpose) say('no purpose: add "// Use for <what it shows and when to use it>." under line 1');
  if (h.type !== 'control' && !h.data) say('no data note: add "// data: <slot> (<text|number>, <one|optional>); ..." under the purpose line (a slide with typed words only: "// data: none (...)")');
  const noData = h.type === 'slide' && /^none\b/.test(h.data || '');
  if (!noData && h.type !== 'control' && !/^export const sample\s*=/m.test(t)) say('no made-up sample: add export const sample = [ {...}, ... ] (4 to 6 rows, role-named columns)');
  if (!/^export default function Preview\s*\(/m.test(t)) say('no preview: end the file with export default function Preview() { return <...the component drawn on sample... />; }');
  if (/<style\b|import\s+['"][^'"]+\.css['"]/.test(t)) say('CSS in the file: an item takes its look from export const css = `...`; (scoped to its data-lib) or the shared styles');
  /* a control is found by data-control="<kind>" (controls.css is keyed by it); a slide by its layout; any other by data-lib */
  const marked = h.type === 'slide' ? new RegExp(`\\b(data-lib|data-layout|layout)="${h.id}"`) : h.type === 'control' ? /data-control="[a-z][a-z-]*"/ : new RegExp(`data-lib="${h.id}"`);
  const tags = [...t.replace(/^export default function Preview[\s\S]*$/m, '').matchAll(/return\s*\(?\s*(<[A-Za-z][^>]*>)/g)].map(m => m[1]);
  const want = h.type === 'control' ? 'data-control="<kind>"' : `data-lib="${h.id}"`;
  if (!marked.test(t)) say(h.type === 'slide' ? `its slide carries no layout="${h.id}": write <Slide layout="${h.id}"> (or data-lib="${h.id}" on its outer element)` : `its outer element carries no ${want}: add it to the element the component returns (its look and dev mode find it by that)`);
  else if (h.type !== 'slide' && tags.length && !tags.some(x => marked.test(x))) say(`${want} is not on the outer element any function returns (${tags[0].slice(0, 40)}...): move it there`);
  const big = tooBig(h.type, Buffer.byteLength(t));
  if (big) say(big);
  bundled(t).forEach(w => say(`it holds ${w}: a library item never carries the shared drawing code; delete it`));
  if (/from\s+["'](?!react["']|\.\.\/\.\.\/tool\/index\.js["'])[^"']+["']/.test(t)) say('it imports from somewhere other than "react" and "../../tool/index.js" (what a project\'s section or slide file can import)');
  const orig = originals.includes(h.id), smp = jsxSample(t);
  if (smp && smp.error) say(`its export const sample does not run (${smp.error})`);
  if (smp && !smp.error) {
    const v = smp.value, sets = Array.isArray(v) ? [['sample', v]] : Object.entries(v || {}).filter(([, x]) => Array.isArray(x));
    sets.forEach(([k, rs]) => { const m = tooManyRows(h.type, rs.length, orig, sets.length > 1 ? `sample "${k}": ` : ''); if (m) say(m); });
    const real = orig ? [] : sets.flatMap(([, rs]) => rs.flatMap(x => Object.entries(x || {}).filter(([, y]) => realLooking(y))));
    if (real.length) say(`${real.length} sample value${real.length > 1 ? 's look' : ' looks'} like real data (${real[0][1]} in column ${real[0][0]}): sample values are made up and round`);
  }
  const pw = orig ? [] : projectWordsIn(t); if (pw.length) say(`holds ${pw.map(w => `"${w}"`).join(', ')}: ${pw.length > 1 ? 'words' : 'a word'} a project uses (support/project-words.txt): rewrite in neutral words`);
  (I.parseNote(h.data) || []).filter(x => x.name).forEach(x => { const w = fieldWord(x.name); if (w) say(`slot ${x.name} is named after a field ("${w}"); name it for the role the column plays`); });
  const css = I.jsxCss(t);
  styleProblems(`<style id="item-css">\n${css}\n</style>`, '').forEach(m => say(m));
  /* its css: colours and fonts only through tokens, as every item's styles */
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const hex = body.match(/(?<![&\w])#[0-9a-fA-F]{3,8}\b/);
  if (hex) say(`its css: hard-coded colour ${hex[0]}; use a token such as var(--blue)`);
  if (/\b(?:rgba?|hsla?)\(/.test(body)) say('its css: hard-coded rgb()/hsl() colour; use a token');
  const named = body.match(NAMED);
  if (named) say(`its css: hard-coded colour "${named[1]}"; use a token`);
  const font = body.match(/font-family\s*:\s*([^;}"]*)/i);
  if (font && !/var\(--/.test(font[1])) say(`its css: hard-coded font "${font[1].trim()}"; use var(--body-font) or var(--heading-font)`);
  return out;
}

module.exports = { itemProblems, pieceProblems, reactProblems, context, fieldWord };
if (require.main === module) main();

function main() {
const oi = process.argv.indexOf('--only');
if (oi !== -1) {   /* --only ID,ID: the checks for those items, as the build runs them; writes nothing */
  const ids = String(process.argv[oi + 1] || '').split(',').filter(Boolean), bad = ids.filter(id => !I.visualItems().concat(I.pieces(), I.jsxItems()).some(i => i.h.id === id));
  if (!ids.length || bad.length) { console.error(`STOP: --only <id>[,<id>] names items in this library${bad.length ? `; not found: ${bad.join(', ')}` : ''}`); process.exit(1); }
  const o = I.checkItems(ids);
  o.warnings.forEach(w => console.log('warning: ' + w));
  console.log(o.problems.length ? `${o.problems.length} to fix:` : `${ids.join(', ')}: no problems (the build's checks).`);
  o.problems.forEach(p => console.log('  - ' + p));
  process.exit(o.problems.length ? 1 : 0);
}
const ni = process.argv.indexOf('--next-id');
if (ni !== -1) {   /* --next-id [type | prefix]: the id a new item takes; writes nothing */
  const ask = String(process.argv[ni + 1] && !process.argv[ni + 1].startsWith('--') ? process.argv[ni + 1] : '').toLowerCase().replace(/-/g, ' ');
  const rows = Object.keys(S.PREFIX).map(t => [t, S.PREFIX[t]]).concat(S.GROUPS.map(g => [`slide (${g})`, g]));
  const pick = !ask ? rows : ask === 'slide' ? rows.filter(([t]) => t.startsWith('slide')) : rows.filter(([t, p]) => t === ask || p.toLowerCase() === ask || (ask === 'text box' && p === 'LY'));
  if (!pick.length) { console.error(`STOP: --next-id takes a type (${Object.keys(S.PREFIX).join(', ')}, slide) or a prefix (${Object.values(S.PREFIX).concat(S.GROUPS).join(' ')})`); process.exit(1); }
  pick.forEach(([t, p]) => console.log(`${nextId(p)}  next free ${kindWord(t)} id (in items/${S.TYPES[t.replace(/ \(.*$/, '')]}/)`));
  process.exit(0);
}
const visual = I.visualItems(), ctx = context();
const problems = [];
visual.forEach(it => problems.push(...itemProblems(it, ctx)));
/* the closed list of hand-made items: an id added to it later is held to the saved-item rules all the same, and named here */
listedOriginals.filter(id => !CLOSED_ORIGINALS.includes(id)).forEach(id => problems.push(`support/original-samples.txt: ${id} was added to the list of hand-made items, which is closed (the items the library started with): take it out; a new item meets the saved-item rules`));
/* ---------- one id, one file: what may sit in the library and in each section (the guard) ----------
   The library's top level holds items/, support/ and gallery.html only (no previews folder: the gallery holds every picture).
   In a section no two files share an id. An item in a section listed in ONE_FILE_DIRS is one file, never a folder (mastheads,
   shells, and the themes and font sets that hold fonts may be folders). A hero card, table, text box, control or slide is one
   <id>-<name>.jsx; a chart or animation one <id>-<name>.visual.js. Anything else in a section is named with its fix. */
const ONE_FILE_DIRS = ['charts', 'hero-cards', 'tables', 'layout', 'controls', 'slides', 'animations', 'card-frames', 'effects', 'motion', 'nav'];
fs.readdirSync(S.LIB, { withFileTypes: true }).filter(e => !['items', 'support', 'gallery.html'].includes(e.name)).forEach(e => problems.push(e.name === 'previews' && e.isDirectory()
  ? 'previews/: the library holds no previews folder any more (gallery.html holds every picture; item.js shot and check use a temporary folder): delete the folder'
  : `${e.name}${e.isDirectory() ? '/' : ''}: the library's top level holds only items/, support/ and gallery.html: move it into an item, into support/, or out of the library`));
Object.entries(S.TYPES).forEach(([t, d]) => {
  const dir = path.join(S.LIB, 'items', d);
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true }), jsxDir = !!I.REACT_DIRS[d], folders = I.FOLDER_DIRS.includes(d) && !ONE_FILE_DIRS.includes(d);
  const want = jsxDir ? '.jsx' : !I.FOLDER_DIRS.includes(d) ? '.visual.js' : /\.css$/.test(I.ROLE[t] || '') ? '.css' : '.js';
  /* two files with one id: the older form left beside the item */
  const byId = {};
  entries.forEach(e => { const id = (e.name.match(/^([A-Z]{2}-\d{2,})-/) || [])[1]; if (id && !(e.isFile() && /\.txt$/.test(e.name))) (byId[id] = byId[id] || []).push(e.name + (e.isDirectory() ? '/' : '')); });
  Object.entries(byId).filter(([, ns]) => ns.length > 1).forEach(([id, ns]) => {
    const keep = ns.find(n => n.endsWith(want));
    problems.push(`items/${d}/: id ${id} is in ${ns.length} files (${ns.join(', ')}): one id, one file. ${keep ? `Keep ${keep} and delete ${ns.filter(n => n !== keep).join(', ')} (move anything it still needs into ${keep} first)` : `Keep one <id>-<name>${want} and delete the rest`}`);
  });
  entries.forEach(e => {
    const rel = `items/${d}/${e.name}`;
    if (e.isDirectory()) {
      if (ONE_FILE_DIRS.includes(d)) problems.push(`${rel}/: a ${kindWord(t)} is one file, <id>-<name>${want}, never a folder: move what it needs into one file and delete the folder`);
      else if (!/^[A-Z]{2}-\d{2,}-.+$/.test(e.name)) problems.push(`${rel}/: not read as an item: name the folder <id>-<name> (the next free id: build-index.js --next-id ${t.replace(' ', '-')})`);
      else if (!fs.existsSync(path.join(dir, e.name, 'item.md'))) problems.push(`${rel}/: not read as an item: it has no item.md (copy one from the item you started from and edit its id, name and purpose)`);
      return;
    }
    if (d === 'themes' && /\.txt$/.test(e.name)) return;   // a theme's font licence may sit loose
    const ok = jsxDir ? /^[A-Z]{2}-\d{2,}-.+\.jsx$/.test(e.name) : !I.FOLDER_DIRS.includes(d) ? /^[A-Z]{2}-\d{2,}-.+\.visual\.js$/.test(e.name) : I.ONE.test(e.name) && e.name.endsWith(want) && !e.name.endsWith('.jsx');
    if (!ok) problems.push(`${rel}: not read as an item: a ${kindWord(t)} is one file <id>-<name>${want}${folders ? `, or a folder <id>-<name>/ with an item.md where it is several files` : ''}${jsxDir || !I.FOLDER_DIRS.includes(d) ? ' holding its made-up sample rows' : ''}; rename it, or delete it (data files never go in the library)`);
  });
});

/* ---------- folder items: checked; their page (pieces.js previewOf) goes into gallery.html, never into a file ---------- */
const SUPDIR = path.join(S.LIB, 'support');
const th = I.pieceTheme(S.DEFAULT_THEME);
const putSupport = (f, t) => fs.writeFileSync(path.join(SUPDIR, f), t.replace(/\n*$/, '\n'));
putSupport('tokens.css', `/* tokens.css: the default theme's tokens, for the preview.html of every folder item. Written by build-index.js from the theme.css of the default theme (${S.DEFAULT_THEME}); do not edit. */\n` + I.bodyOf(I.pieceOf(S.DEFAULT_THEME).read('theme.css')));
putSupport('kit.css', `/* kit.css: the kit styles (cards, panels, tables, buttons ...), for the preview.html of every folder item. Written by build-index.js; do not edit. */\n${S.KIT_CSS}`);
putSupport('deck.css', `/* deck.css: the deck styles, for the preview.html of every slide. The master copy: edit it here; build-index.js keeps it as it is. */\n${S.deckCss(th)}`);
putSupport('item-engine.js', `/* item-engine.js: the shared engine (host-runtime.js, fit to the frame, replay, theme messages), for the preview.html of every folder item. Written by build-index.js; do not edit. */\n${S.ENGINE}`);
const pieceItems = I.pieces(true).map(p => {
  problems.push(...pieceProblems(p, ctx));
  const text = I.previewOf(p);
  return { file: p.file, rel: p.rel, folderRel: p.folderRel, itemRel: p.itemRel, text, h: p.h, piece: p,
    theme: p.kind === 'theme' ? I.parseThemeCss(p.read('theme.css')) : null, fonts: p.kind === 'theme' && p.has('theme-fonts.css') ? p.read('theme-fonts.css') : '' };
});
/* .jsx items (hero cards, tables, text boxes, controls, slides): checked on their file; listed and shown like any item */
const reactAll = I.jsxItems();
reactAll.forEach(r => problems.push(...reactProblems(r, ctx)));
const all = visual.concat(pieceItems, reactAll);
problems.push(...I.referenceProblems());
/* ids-seen.txt: every id the library has ever had. One that is neither here nor retired was deleted without being retired. */
{
  const f = path.join(S.LISTS, 'ids-seen.txt'), now = new Set(all.map(i => i.h.id).filter(Boolean)), gone = new Set(retired);
  const was = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.trim()) : [];
  was.filter(id => !now.has(id) && !gone.has(id)).forEach(id => problems.push(`${id} is gone (its file or folder was deleted): to retire it, add ${id} to support/retired-ids.txt (ids are never reused); else put it back`));
  const next = [...new Set(was.concat([...now], retired.filter(id => /^[A-Z]{2}-\d{2,}$/.test(id))))].sort();
  const text = '# Every id this library has ever had, written by build-index.js; do not edit. An id here that is neither present nor in retired-ids.txt fails the build.\n' + next.join('\n') + '\n';
  if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text) fs.writeFileSync(f, text);
}

/* ---------- support/index.md ---------- */
const order = Object.keys(S.TYPES);
const rank = id => { const g = S.GROUPS.indexOf(id.split('-')[0]); return (g === -1 ? 99 : g) * 1000 + Number(id.split('-')[1]); };
const byType = t => all.filter(i => i.h.type === t).sort((a, b) => rank(a.h.id) - rank(b.h.id) || a.h.id.localeCompare(b.h.id));
/* library: the outside drawing library the item uses, detected from the item itself (support/item.js, LIBRARIES); the data note stays last */
const typeLabel = t => t === 'layout' ? 'text box' : t;   // the library's layout folder holds text boxes only (LY-10 to LY-15)
const line = i => `- ${i.h.id} | ${typeLabel(i.h.type)} | ${i.h.name} | ${i.h.purpose} | library: ${I.libraryOf(i)}${i.h.type === 'motion' ? ` | fits: ${i.h.fits} | settings: ${i.h.settings}` : ''}${i.h.type === 'effect' ? ` | acts: ${i.h.acts}` : ''}${i.h.data ? ` | data: ${i.h.data}` : ''}`;
const section = t => {
  const list = byType(t), out = [`## ${typeLabel(t).charAt(0).toUpperCase() + typeLabel(t).slice(1)}s (\`items/${S.TYPES[t]}/\`)`, ''];
  if (!list.length) out.push('None yet. Saved by the design-librarian agent.');
  else list.forEach(i => out.push(line(i)));
  return out.concat('');
};
/* support/index.md: a short contents page, one row per type (its list, its count, its items folder); no item lines.
   support/index/<type folder>.md: one line per item, its head line giving the item path pattern of that type. Neither points
   at any page but the design-plus skill. */
const ext = i => { if (i.react) return '.jsx'; const r = i.rel && !i.piece ? i.rel : i.itemRel || i.folderRel || ''; return fs.existsSync(path.join(S.LIB, r)) && fs.statSync(path.join(S.LIB, r)).isDirectory() ? '/' : (path.basename(r).match(/(\.visual\.js|\.[a-z]+)$/) || [''])[0]; };
const patternOf = t => {
  const shapes = [...new Set(byType(t).map(ext))].sort((x, y) => (x === '/') - (y === '/'));
  const one = s => (s === '/' ? `a folder \`items/${S.TYPES[t]}/<id>-<name>/\`` : `\`items/${S.TYPES[t]}/<id>-<name>${s}\``);
  if (!shapes.length) return one(I.FOLDER_DIRS.includes(S.TYPES[t]) ? '/' : '.visual.js');
  return shapes.map((s, k) => (k ? `, or ${one(s)}${s === '/' ? ' where it is several files' : ''}` : one(s))).join('');
};
const md = ['# Design library index', '',
  'One list per type, in \`support/index/\`. Each line of a list: id | type | name | purpose | the drawing library it uses (\`ECharts\`, or \`HTML/CSS\` for none), and, when it shows data, the columns it needs.',
  'Paths are from the library folder. How to use an item: the \`design-plus\` skill (\`.claude/skills/design-plus/SKILL.md\`).', '',
  '| Type | List | Items | Items folder |', '| --- | --- | --- | --- |',
  ...order.map(t => `| ${typeLabel(t)} | \`support/index/${S.TYPES[t]}.md\` | ${byType(t).length} | \`items/${S.TYPES[t]}/\` |`), ''];
const SUP = path.join(S.LIB, 'support');
fs.writeFileSync(path.join(SUP, 'index.md'), md.join('\n'));
fs.mkdirSync(path.join(SUP, 'index'), { recursive: true });
order.forEach(t => fs.writeFileSync(path.join(SUP, 'index', `${S.TYPES[t]}.md`), [`# Design library: ${typeLabel(t)}s`, '', `Each is ${patternOf(t)}, from the library folder.`, '', 'id | type | name | purpose | library' + (/^(chart|table|hero card)$/.test(t) ? ' | data it needs' : t === 'animation' ? ' | data it needs, if any' : ''), ''].concat(section(t).slice(2)).join('\n')));
/* what a project's page carries once to draw copied items (support/host-runtime.js is the other half) */
const hostCss = S.HOST_CSS();
fs.writeFileSync(path.join(SUP, 'host.css'), hostCss);
if (!S.WRAP_CSS.split('\n').every(l => hostCss.includes(l))) problems.push('support/host.css: the text-wrapping lines (text-wrap: balance on headings, pretty on paragraphs) are missing; put WRAP_CSS back in KIT_CSS in build-parts.js');

/* ---------- the skills' starter folders: their copies of library files, refreshed from the library ----------
   Each starter holds copies a new deck, report or dashboard starts from. A copy that differs from the library's file is
   overwritten and named, one line per file; nothing is printed when all are current. A starter folder or file that does not
   exist is skipped (a library copy elsewhere has no skills beside it). A theme or font-set copy names its item on line 1
   ("TH-01 light, copied from ..."): it is refreshed from that item, and a font set's licence .txt files with it. */
const STARTERS = [
  ['dashboard/starter', ['tool/host-runtime.js', 'theme/theme.css', 'theme/fonts.css']],
  ['presentation/starter', ['theme/theme.css', 'theme/fonts.css']],
];
const refreshed = [];
{
  const skills = path.join(S.LIB, '..', '.claude', 'skills');
  const sourceOf = (dir, f) => {
    const base = path.basename(f);
    if (/^host(-runtime|-motion)?\.(js|css)$/.test(base)) return [[f, path.join(SUP, base)]];
    const id = (fs.readFileSync(path.join(dir, f), 'utf8').match(/^\/\* ([A-Z]{2}-\d{2,}) /) || [])[1], pc = id && I.pieceOf(id);
    if (!pc || !pc.has(base)) { problems.push(`${path.relative(path.join(S.LIB, '..'), path.join(dir, f)).split(path.sep).join('/')}: line 1 names no library ${base === 'theme.css' ? 'theme' : 'font set'} holding ${base}, so the starter copy cannot be refreshed: make line 1 the item's own line 1`); return []; }
    return [[f, pc.pathOf(base)]].concat(base === 'fonts.css' ? pc.names.filter(n => /\.txt$/.test(n) && fs.existsSync(path.join(dir, path.dirname(f), n))).map(n => [path.join(path.dirname(f), n), pc.pathOf(n)]) : []);
  };
  if (fs.existsSync(skills)) STARTERS.forEach(([folder, files]) => {
    const dir = path.join(skills, ...folder.split('/'));
    if (!fs.existsSync(dir)) return;
    files.filter(f => fs.existsSync(path.join(dir, f))).flatMap(f => sourceOf(dir, f)).forEach(([f, from]) => {
      const to = path.join(dir, f), want = fs.readFileSync(from);
      const lf = b => b.toString('utf8').split('\r\n').join('\n');   // a copy differing only in line endings (a git checkout) is current
      if (lf(fs.readFileSync(to)) === lf(want)) return;
      fs.writeFileSync(to, want);
      refreshed.push(`Starter refreshed: .claude/skills/${folder}/${f.split(path.sep).join('/')} (from ${path.relative(S.LIB, from).split(path.sep).join('/')})`);
    });
  });
}

/* ---------- the dashboard starter's two generated stylesheets, from the .jsx items' own css (export const css) ----------
   tool/items.css: support/host.css, then the own css of every hero card, table and text box, each rule
   scoped to the form's root (:where([data-lib="<id>"]), as the root or above it; no added specificity). tool/controls.css: the own css of every control with a
   .jsx, unchanged. Written when they differ, one line each, like the copies above. (The generated files' own comments still
   say "React form": left so the files stay byte for byte as before.) */
{
  const dir = path.join(S.LIB, '..', '.claude', 'skills', 'dashboard', 'starter', 'tool');
  const scopeRules = (css, id) => {
    /* :where() adds no specificity, so each rule wins or loses against host.css exactly as it does in the library's own page */
    const at = `:where([data-lib="${id}"])`, out = [];
    css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (let i = 0; i < css.length;) {
      const open = css.indexOf('{', i); if (open === -1) break;
      let depth = 1, j = open + 1;
      while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
      const sel = css.slice(i, open).trim(), body = css.slice(open + 1, j - 1).trim();
      if (/^@(media|supports|container)/.test(sel)) out.push(`${sel} {\n${scopeRules(body, id)}\n}`);
      else if (/^@/.test(sel)) out.push(`${sel} { ${body} }`);
      else out.push(sel.split(/,(?![^(]*\))/).map(s => s.trim()).filter(Boolean)
        .flatMap(s => /^[.[:]/.test(s) ? [`${at} ${s}`, `${at}${s}`] : [`${at} ${s}`]).join(', ') + ` { ${body} }`);
      i = j;
    }
    return out.join('\n');
  };
  if (fs.existsSync(dir)) {
    const forms = [];
    ['hero-cards', 'tables', 'layout', 'charts', 'controls'].forEach(d => {
      const folder = path.join(S.LIB, 'items', d);
      if (fs.existsSync(folder)) fs.readdirSync(folder).filter(n => /\.jsx$/.test(n)).sort().forEach(n => {
        const id = (n.match(/^([A-Z]{2}-\d{2,})-/) || [])[1];
        if (!id) return;
        const text = fs.readFileSync(path.join(folder, n), 'utf8'), css = I.jsxCss(text);
        if (d !== 'controls' && css && !text.includes(`data-lib="${id}"`)) problems.push(`items/${d}/${n}: its root element carries no data-lib="${id}", so its css never reaches it: add the attribute to the root`);
        forms.push({ id, d, css });
      });
    });
    const head = '/* items.css: the looks of library items in a dashboard. Written by build-index.js from the library; do not edit.\n   Part 1: the library\'s host.css (cards, tables, panels). Part 2: the own css of each item with a React form, scoped to its root\'s data-lib. */\n';
    /* the library's default card frame (its first, as every preview shows), at no specificity: a card with no frame of its own
       gets the sizes the library's pictures show; a [data-card-frame] rule still wins */
    const f0 = (S.FRAME_LIST || [])[0];
    const frameDefault = f0 ? `\n/* the default card frame (${f0.name}), as the library's previews show it; any [data-card-frame] rule overrides it */\n${f0.css.replace(/\[data-card-frame="[^"]*"\]/g, ':where(.lib-card:not(.lib-card .lib-card))')}\n` : '';
    const items = head + hostCss.replace(/^\/\*[\s\S]*?\*\/\n/, '') + frameDefault + '\n/* ================= part 2: the React forms\' own css ================= */\n'
      + forms.filter(f => f.d !== 'controls' && f.css).map(f => `\n/* ---- ${f.id} ---- */\n${scopeRules(f.css, f.id)}\n`).join('');
    const controls = '/* controls.css: the filter controls\' looks, each control\'s own css from the library, unchanged. Written by build-index.js; do not edit. */\n'
      + forms.filter(f => f.d === 'controls' && f.css).map(f => `\n/* ---- ${f.id} ---- */\n${f.css}\n`).join('');
    [['items.css', items], ['controls.css', controls]].forEach(([f, want]) => {
      const to = path.join(dir, f), lf = s => s.split('\r\n').join('\n');
      if (fs.existsSync(to) && lf(fs.readFileSync(to, 'utf8')) === want) return;
      fs.writeFileSync(to, want);
      refreshed.push(`Starter refreshed: .claude/skills/dashboard/starter/tool/${f} (from the .jsx items' css)`);
    });
  }
}

/* ---------- one tool, two starters: the report starter's tool/ and shared top-level files, kept as the dashboard starter's ----------
   The dashboard starter (.claude/skills/dashboard/starter) is the master: its tool/ folder (every file, items.css and controls.css
   included) and its package.json, vite.config.js, refresh.py, requirements.txt and .gitignore are copied over the report starter's
   (.claude/skills/reports/starter) where they differ; a tool/ file the master no longer has is deleted. One line per file. The
   report starter's own files (report.json, tables/, sections/, commentary/, theme/) are never touched. Edit the tool in the
   dashboard starter only. */
{
  const skills = path.join(S.LIB, '..', '.claude', 'skills');
  const from = path.join(skills, 'dashboard', 'starter'), to = path.join(skills, 'reports', 'starter');
  const SHARED = ['package.json', 'vite.config.js', 'refresh.py', 'requirements.txt', '.gitignore'];
  const lf = b => b.toString('utf8').split('\r\n').join('\n');
  const walk = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true })
    .filter(e => e.name !== '__pycache__' && e.name !== 'node_modules')
    .flatMap(e => e.isDirectory() ? walk(dir, path.join(rel, e.name)) : [path.join(rel, e.name)]);
  if (fs.existsSync(path.join(from, 'tool')) && fs.existsSync(to)) {
    const want = walk(from, 'tool').concat(SHARED.filter(f => fs.existsSync(path.join(from, f))));
    want.forEach(f => {
      const src = path.join(from, f), dst = path.join(to, f), body = fs.readFileSync(src);
      if (fs.existsSync(dst) && lf(fs.readFileSync(dst)) === lf(body)) return;
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, body);
      refreshed.push(`Starter refreshed: .claude/skills/reports/starter/${f.split(path.sep).join('/')} (from the dashboard starter: one tool, two starters)`);
    });
    if (fs.existsSync(path.join(to, 'tool'))) {
      const keep = new Set(want);
      walk(to, 'tool').filter(f => !keep.has(f)).forEach(f => {
        fs.unlinkSync(path.join(to, f));
        refreshed.push(`Starter refreshed: .claude/skills/reports/starter/${f.split(path.sep).join('/')} deleted (the dashboard starter's tool/ has no such file)`);
      });
    }
  }
}

/* ---------- the deck starter's shared tool files, kept as the dashboard starter's ----------
   The deck starter (.claude/skills/presentation/starter) shares these files with the dashboard starter (the master): each is
   copied over the deck's where it differs, one line per file. The deck's own tool files (core.py, App.jsx, Section.jsx, index.js,
   main.jsx, api.js, deck.css, measure.js, build.py, check.py, status.py, start.py, refresh.py, server.py, devapi.py, borrow.py,
   dev/index.jsx, dev/plugin.js) and its deck.json, package.json, tables/, slides/, commentary/, theme/ are never touched. */
{
  const skills = path.join(S.LIB, '..', '.claude', 'skills');
  const from = path.join(skills, 'dashboard', 'starter'), to = path.join(skills, 'presentation', 'starter');
  const DECK_SHARED = ['vite.config.js', 'refresh.py', 'requirements.txt', '.gitignore', 'tool/__init__.py', 'tool/browser.py', 'tool/devrun.py',
    'tool/figure.py', 'tool/serve.py', 'tool/shot.py', 'tool/Chart.jsx', 'tool/Commentary.jsx', 'tool/runtime.js', 'tool/format.js',
    'tool/host-runtime.js', 'tool/items.css', 'tool/index.html', 'tool/baked-off.js', 'tool/dev/compile.mjs', 'tool/dev/off.js',
    'tool/dev/serve.mjs', 'tool/dev/dev.css'];
  const lf = b => b.toString('utf8').split('\r\n').join('\n');
  if (fs.existsSync(path.join(from, 'tool')) && fs.existsSync(to)) DECK_SHARED.filter(f => fs.existsSync(path.join(from, f))).forEach(f => {
    const src = path.join(from, f), dst = path.join(to, f), body = fs.readFileSync(src);
    if (fs.existsSync(dst) && lf(fs.readFileSync(dst)) === lf(body)) return;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, body);
    refreshed.push(`Starter refreshed: .claude/skills/presentation/starter/${f} (from the dashboard starter: a tool file the deck shares)`);
  });
}

/* ---------- gallery.html (build-gallery.js; items linked as items/<type folder>/<file>, from the library folder) ---------- */
/* --no-gallery: checks, indexes and host.css only, gallery.html left as it is (while someone else is changing the gallery). */
const noGallery = process.argv.includes('--no-gallery');
const shown = order.flatMap(byType);
/* every .jsx item drawn in two builds (react-draw.js buildAll), not one per item: the hero cards, tables, text boxes and
   controls with the dashboard starter's tool, the slides with the deck starter's. An item that breaks its build is named here. */
let REACT = null;
if (!noGallery) {
  const D = require(path.join(S.LIB, 'support', 'react-draw.js'));
  REACT = {};
  ['dashboard', 'deck'].forEach(kind => {
    const list = reactAll.filter(r => r.h.id && (r.h.type === 'slide') === (kind === 'deck')).map(r => ({ id: r.h.id, file: r.file }));
    if (!list.length) return;
    try {
      const b = D.buildAll(S.LIB, list, kind);
      REACT[kind] = b.html;
      Object.entries(b.failed).forEach(([id, m]) => problems.push(`${reactAll.find(r => r.h.id === id).rel}: ${m}`));
    } catch (e) { REACT[kind] = null; problems.push(`the ${kind} .jsx items could not be drawn for the gallery: ${e.message}`); }
  });
}
const gallery = noGallery ? null : require('./build-gallery.js')({ S, items: shown, order, react: REACT });

const counts = order.map(t => `${byType(t).length} ${t}`).join(', ');
const libCounts = {};
all.forEach(i => { const l = I.libraryOf(i); libCounts[l] = (libCounts[l] || 0) + 1; });
console.log(`${all.length} items (${counts}). Libraries: ${Object.entries(libCounts).map(([l, n]) => `${n} ${l}`).join(', ')}. Wrote ${gallery ? `gallery.html (${Math.round(gallery.bytes / 1024)} KB), ` : ''}support/index.md, support/index/ and support/host.css in ${S.LIB}${gallery ? '' : ' (gallery.html not rebuilt: --no-gallery)'}.`);
refreshed.forEach(l => console.log(l));
WARNINGS.forEach(w => console.log('warning: ' + w));
const skipped = problems.filter(p => skip.some(x => new RegExp(`/${x}-\\d+[^/]*:`).test(p)));
const failing = problems.filter(p => !skipped.includes(p));
if (skipped.length) { console.log(`\n${skipped.length} in skipped items (${skip.join(', ')}), not failing the build:`); skipped.forEach(p => console.log('  - ' + p)); }
if (failing.length) { console.log(`\n${failing.length} to fix:`); failing.forEach(p => console.log('  - ' + p)); process.exit(1); }
}
