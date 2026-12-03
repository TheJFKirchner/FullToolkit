#!/usr/bin/env node

/**
 * Keeps every item's shared blocks in step, checks every item, and writes the library's gallery.html,
 * support/index.md, support/index/<type>.md and support/host.css. No dependencies.
 * Usage: node build-index.js [--library <folder>] [--skip MH,SH] [--no-gallery] [--sync]   (default: design-library beside the .claude folder this skill sits in;
 *   --skip: items with those id prefixes keep their shared blocks as they are, and their problems are listed without failing the build;
 *   --no-gallery: everything but gallery.html;
 *   --sync: also bring the shared blocks (tokens, kit styles, engine) inside the one-file items (charts, tables, hero cards, animations) in step.
 *     Without it those files are left exactly as they are.)
 * Folder items (themes, shells, mastheads, controls, slides, layouts, text boxes: items/<type folder>/<id>-<name>/) are checked by
 * pieceProblems (references/piece-folders.md). The build writes preview.html in each folder, and in support/: tokens.css (the default theme's
 * tokens), kit.css (the kit styles), deck.css (the deck styles), item-engine.js (the shared engine); a preview loads those, never embeds them.
 * Slot names are checked too: a slot named after a field (product, region, month ...: FIELD_WORDS below) fails; name it for its role.
 * gallery.html is written by build-gallery.js. Each index line carries the drawing library the item uses, detected
 * from the item (support/item.js, LIBRARIES): `- id | type | name | purpose | library: ECharts [| attaches | fits] [| data: ...]`.
 *
 * Shared blocks, rewritten from one source each: the tokens (from the default theme item, or a
 * theme item's own tokens), the deck stylesheet in slides (from the presentation skill's
 * base-styles.css), the kit and chart styles and the item engine (from save-item.js and host-runtime.js).
 *
 * Fails on: a missing or duplicate id or name, an id in the wrong scheme or a retired one, a missing
 * purpose, anything loaded from outside the file except the ECharts CDN, and a colour or font
 * written outside the tokens (exceptions: `transparent`, `currentColor`, `font: inherit`).
 * Charts, tables, hero cards and animations are visual scripts (support/chart-scripts.md, section 9): item.js visualProblems
 * checks the block, the header against the data note, the function, a run on the sample and the printed size; one with no
 * visual script fails. A slide fails without its spots (every chart and piece of text marked data-spot).
 * Every type (chart-scripts.md 14.8, ruleProblems): data shown only by a box (a script and its sample rows), every box passing
 * the visual checks 2 to 4; no [data-echart], [data-draw] or data-when; text boxes one box with no figure-n, {...} or WORD:;
 * slide and layout chart or table spots are boxes naming a library visual item, no typed figure in a table cell (words in text,
 * bullets, figure and headline spots are sample wording, figures included); mastheads typed text in every spot, the period a box
 * and any other box naming a library visual item; shells their spots and item:layout / item:tab; controls a
 * script[data-shows] in each root and the js applying it. Items saved by the librarian (all but this skill's original-samples.txt) also fail
 * on a date, on more than 6 data points, and on any word this skill's denylist.json recorded from their source.
 * A visual drawing with another library (D3 ...) loads it from the pinned urls in support/item.js LIBRARIES (the only other
 * outside files allowed).
 * Every item, in its own styles (style-checks.js): text under 11px that is not an uppercase label, a body line height under
 * 1.25, transition: all, a bouncy easing (a cubic-bezier value outside 0 to 1, a named back, elastic, bounce or spring); and the
 * shared text-wrapping lines (WRAP_CSS in save-item.js) must be in host.css and in every kit-css and chart-css block.
 * Not checked for colours: the tokens block, a theme's JSON block,
 * an embedded SOURCE block (older saved items had one) and HTML comments. No other exceptions.
 */

const fs = require('fs');
const path = require('path');
const S = require('./save-item.js');   // finds the library (--library, or design-library beside .claude)
const I = S.I;                          // <library>/support/item.js
const { styleProblems } = require('./style-checks.js');

/* Run as a script: sync, check every item, write the indexes (main, below). Required as a module (support/item.js check):
   itemProblems(it, ctx) gives one item's problems and writes nothing; context(items) is the ctx for checking others against those. */
const defTheme = () => S.themeOf(S.DEFAULT_THEME);   // the one-file items' tokens (read only by --sync)
/* --skip MH,SH (id prefixes, from the file name): items another session is still writing. Their shared blocks are left
   alone (no write races) and their problems are listed without failing the build. */
const si = process.argv.indexOf('--skip'), skip = si !== -1 ? String(process.argv[si + 1] || '').split(',').filter(Boolean) : [];
const skips = file => skip.some(x => path.basename(file).startsWith(x + '-'));

/* ---------- sync the shared blocks ---------- */
function sync() {
  if (!process.argv.includes('--sync')) return 0;   // the one-file items are left as they are
  const def = defTheme(), css = S.deckCss(def);
  let synced = 0;
  I.visualItems().forEach(it => {
    if (skips(it.file)) return;
    let t = it.text;
    const own = it.h.type === 'theme' ? JSON.parse((t.match(/<script type="application\/json" id="theme">([\s\S]*?)<\/script>/) || [, '{}'])[1]) : def;
    if (own.css) t = t.replace(/<style id="tokens">[\s\S]*?<\/style>/, () => S.tokensBlock(own));
    t = t.replace(/<script id="item-engine">[\s\S]*?<\/script>/, () => `<script id="item-engine">\n${S.ENGINE}\n</script>`);
    if (it.h.type === 'slide') t = t.replace(/<style id="deck-css">[\s\S]*?<\/style>/, () => `<style id="deck-css">\n${css}\n</style>`);
    t = t.replace(/<style id="kit-css">[\s\S]*?<\/style>/, () => `<style id="kit-css">\n${S.KIT_CSS}\n</style>`);
    if (it.h.type === 'chart') {   // the basis line, key and text-wrapping styles every chart shares
      const cc = `<style id="chart-css">\n${S.CHART_BLOCK()}\n</style>`;
      t = /<style id="chart-css">/.test(t) ? t.replace(/<style id="chart-css">[\s\S]*?<\/style>/, () => cc) : t.replace('<style id="item-css">', () => `${cc}\n<style id="item-css">`);
    }
    if (t !== it.text) { fs.writeFileSync(it.file, t); synced++; }
  });
  return synced;
}

/* ---------- check ---------- */
const retired = fs.existsSync(path.join(S.SKILL, 'retired-ids.txt')) ? fs.readFileSync(path.join(S.SKILL, 'retired-ids.txt'), 'utf8').split(/\s+/).filter(Boolean) : [];
const list = f => (fs.existsSync(path.join(S.SKILL, f)) ? fs.readFileSync(path.join(S.SKILL, f), 'utf8').split('\n').filter(l => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean) : []);
const originals = list('original-samples.txt');
const deny = fs.existsSync(path.join(S.SKILL, 'denylist.json')) ? JSON.parse(fs.readFileSync(path.join(S.SKILL, 'denylist.json'), 'utf8')) : {};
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
/* ---------- the visual-script rule for every type (chart-scripts.md 14.8) ----------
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
  // any type: data only from a script; no data-when
  if (/\bdata-echart\b/.test(plain)) out.push('a static chart ([data-echart]) shows data without a script: make it a box holding a library visual item\'s script and sample rows (data-item, script type="text/x-visual", script data-rows; chart-scripts.md 14.2)');
  if (/\bdata-draw\b/.test(plain)) out.push('an old freeform box ([data-draw]): make it a box whose script returns a draw function (chart-scripts.md 6)');
  if (/\bdata-when\b/.test(plain + ownJs)) out.push('data-when: a control lists what it shows and hides in its own script[data-shows] (chart-scripts.md 14.5); delete the mark');
  // text boxes: one standard box; figures in its script, never marks
  if (TEXT_BOXES.includes(h.id) && !visual) out.push('a text box is exactly one standard box: <div data-visual> holding its script (the sentences, figures from h.format) and a one-row sample (chart-scripts.md 14.1)');
  if (TEXT_ITEMS.includes(h.id)) {
    if (/class="[^"]*\bfigure-\d/.test(plain)) out.push('a figure-n span: write the figure in the box\'s script, h.format(h.first(rows, figure), format) (chart-scripts.md 14.1)');
    const ph = plain.match(PLACEHOLDER);
    if (ph) out.push(`placeholder "${ph[0]}": a figure is a figure const in the box's script (chart-scripts.md 14.1)`);
    if (/WORD:/.test(block)) out.push('a WORD: marker: the script\'s sentences are the sample wording; delete the marker (chart-scripts.md 14.1)');
  }
  /* slides and layouts: every chart or table spot is a box naming a library visual item; no typed figures in table cells.
     Words in text, bullets, figure, headline and kicker spots are sample wording the author overwrites, figures included. */
  if (h.type === 'slide' || h.type === 'layout') {
    I.walk(tree, n => {
      if (n.tag !== '#root' && I.attr(n, 'data-visual') !== null) return false;
      const spot = I.attr(n, 'data-spot');
      if (spot && /^(chart|table)(-\d+)?$/.test(spot)) { out.push(`spot "${spot}" is not a box: make it <div data-spot="${spot}" data-item="<visual id>" data-visual> holding that item's script and sample rows (chart-scripts.md 14.2)`); return false; }
      if (n.tag === 'td') {
        const f = typedFigure(I.textOf(n));
        if (f) out.push(`typed figure "${f}" in a table cell: a table is a TB item's box, its figures from rows (chart-scripts.md 14.2)`);
      }
    });
    boxes.forEach(b => {
      if (!b.ownSpot || !/^(chart|table)(-\d+)?$/.test(b.ownSpot)) return;
      const x = b.id !== h.id && libItem(b.id);
      if (!x || !I.isVisual(I.blockOf(x.text))) out.push(`the box in spot "${b.ownSpot}" names data-item="${b.id}", not a library chart, table or hero card: name the visual item whose script it holds, or make one first (chart-scripts.md 14.2)`);
    });
  }
  /* mastheads: typed text in every spot; the period is a box (data-item the masthead's id); any other box (a lead card, a trend
     chart) is a standard box naming a library chart, table or hero card */
  if (h.type === 'masthead') {
    I.walk(tree, n => {
      const s = I.attr(n, 'data-spot');
      if (s === null || n.tag === '#root') return;
      if (I.attr(n, 'data-visual') === null && !hasEls(n) && !I.textOf(n).trim()) out.push(`spot "${s}" is empty: type its sample text (chart-scripts.md 14.3)`);
      return false;
    });
    const ph = plain.match(PLACEHOLDER);
    if (ph) out.push(`placeholder "${ph[0]}": type the sample text; the period is the box (chart-scripts.md 14.3)`);
    boxes.filter(b => b.spot !== 'period').forEach(b => {
      const x = b.id !== h.id && libItem(b.id);
      if (!x || !I.isVisual(I.blockOf(x.text))) out.push(`the box ${b.spot ? `in spot "${b.spot}"` : 'outside the period spot'} names data-item="${b.id}": a masthead's other boxes name the library chart, table or hero card whose script they hold (chart-scripts.md 14.3)`);
      if (!b.ownSpot) out.push(`a box with data-item="${b.id}" has no data-spot of its own: give it one (figure, chart ...) so a tool can fill it with --spot (chart-scripts.md 14.3)`);
    });
    if (/data-spot="period"/.test(block) && !boxes.some(b => b.spot === 'period')) out.push('the period spot is typed text: make it the box (data-item="<this id>", a script reading one row, its one-row sample; chart-scripts.md 14.3)');
  }
  // shells: the spots, and a menu or tabs that follow item:layout and fire item:tab
  if (h.type === 'shell') {
    const spots = I.spotsOf(block), kind = (block.match(/data-shell="([^"]*)"/) || [])[1] || '';
    const nav = /^(side-menu|tabs)$/.test(kind) || spots.includes('nav');
    ['masthead', 'sections', 'footer'].concat(nav ? ['nav'] : []).filter(s => !spots.includes(s)).forEach(s => out.push(`no ${s} spot: add data-spot="${s}" (chart-scripts.md 14.4)`));
    if (nav && !/addEventListener\(\s*['"]item:layout['"]/.test(ownJs)) out.push("its js does not rebuild on item:layout: document.addEventListener('item:layout', build) (chart-scripts.md 14.4)");
    if (nav && !/['"]item:tab['"]/.test(ownJs)) out.push("its js does not fire item:tab: dispatch new CustomEvent('item:tab', { bubbles: true, detail: { id } }) on a tab change (chart-scripts.md 14.4)");
  }
  // controls: each root carries its own data-shows, and the js that applies it
  if (h.type === 'control') {
    let roots = 0;
    I.walk(tree, n => {
      if (n.tag === '#root' || I.attr(n, 'data-control') === null) return;
      roots++;
      const tags = [];
      I.walk(n, x => { if (x.tag === 'script' && I.attr(x, 'data-shows') !== null) tags.push(x); });
      let ok = false;
      try { const v = JSON.parse(tags.length === 1 ? tags[0].raw : ''); ok = !!v && typeof v === 'object' && !Array.isArray(v); } catch (e) { ok = false; }
      if (!ok) out.push(`control "${I.attr(n, 'data-name') || I.attr(n, 'data-control')}": no script[data-shows] holding a JSON object inside its root: <script type="application/json" data-shows>{"<value>": ["<section id>"]}</script> (chart-scripts.md 14.5)`);
      return false;
    });
    if (!roots) out.push('no root carrying data-control="<kind>" and data-name');
    if (!/script\[data-shows\]/.test(ownJs)) out.push('its js does not apply data-shows: read script[data-shows], set hidden, fire item:layout (chart-scripts.md 14.5)');
  }
  return [...new Set(out)];
}
/* ctx: the ids and names already seen ({ seen: { id: rel }, names: { name: rel } }), filled as items are checked */
function context(items = []) { const ctx = { seen: {}, names: {} }; items.forEach(i => { if (i.h.id) ctx.seen[i.h.id] = i.rel; if (i.h.name) ctx.names[i.h.name] = i.rel; }); return ctx; }
function itemProblems(it, ctx = context()) {
  const out = [], say = (x, msg) => out.push(`${x.rel}: ${msg}`), seen = ctx.seen, names = ctx.names;
  const h = it.h;
  if (!h.id) { say(it, 'no ITEM header with an id'); return out; }
  if (!/^[A-Z]{2}-\d{2,}$/.test(h.id)) say(it, `id "${h.id}" is not two letters, a hyphen and two digits`);
  if (seen[h.id]) say(it, `id ${h.id} also used by ${seen[h.id]}`);
  seen[h.id] = it.rel;
  if (retired.includes(h.id)) say(it, `id ${h.id} is retired; ids are never reused`);
  if (!S.TYPES[h.type]) say(it, `type "${h.type}" is not one of ${Object.keys(S.TYPES).join(', ')}`);
  else if (it.rel.split('/')[1] !== S.TYPES[h.type]) say(it, `a ${h.type} belongs in items/${S.TYPES[h.type]}/`);
  const prefix = h.id.split('-')[0];
  if (h.type === 'slide' ? !S.GROUPS.includes(prefix) : S.PREFIX[h.type] !== prefix) say(it, `id prefix ${prefix} does not fit type ${h.type}`);
  if (!path.basename(it.file).startsWith(h.id + '-')) say(it, 'file name must start with the id');
  if (!h.name) say(it, 'no name');
  else if (names[h.name]) say(it, `name "${h.name}" also used by ${names[h.name]}`);
  names[h.name] = it.rel;
  if (!h.purpose || /^WRITE/i.test(h.purpose)) say(it, 'no purpose sentence');
  if (!h.from) say(it, 'no "from" (the skill it came from)');
  if (h.type === 'slide' && !new RegExp(`<section id="${h.name}" data-component="${h.id}"`).test(it.text)) say(it, 'the slide\'s section needs id="<name>" data-component="<id>"');
  // what a project copies: data note and slots (charts, tables, hero cards), a bare chart block, slide spots (support/using-items.md)
  const block = I.blockOf(it.text);
  /* a visual item (a visual script in its block, support/chart-scripts.md): its own checks replace the slot, chart-block and
     draw checks; a library it draws with (D3 ...) is loaded from the pinned urls, like a freeform chart's */
  const visual = I.isVisual(block);
  if (visual) {
    I.visualProblems(it, { basis: /^(chart|table|hero card|animation)$/.test(h.type) }).forEach(p => say(it, p));   // a text box needs no basis line
    const v = I.visualParts(block), hd = I.CORE.header(v.script);
    Object.values(hd.columns).flatMap(c => [].concat(c == null ? [] : c)).forEach(c => { const w = fieldWord(String(c).toLowerCase()); if (w) say(it, `sample column ${c} is named after a field ("${w}"); name it for its role (group, measure_a, period ...)`); });
    if (!originals.includes(h.id)) Object.values(v.rows || {}).forEach(rs => { if (Array.isArray(rs) && rs.length > 6) say(it, `${rs.length} sample rows; sample data is 4 to 6 rows`); });
  } else if (/^(chart|table|hero card|animation)$/.test(h.type)) say(it, 'no visual script in its block: every chart, table, hero card and animation holds one (support/chart-scripts.md, section 6)');
  const free = visual && h.type === 'chart' && I.scriptsOf(it).length > 0;   // a visual drawing with another library (D3 ...)
  const ownJs = (it.text.match(/<script id="item-js">([\s\S]*?)<\/script>/) || [])[1] || '';
  /* The rule, every type (chart-scripts.md 14): you paste one thing, its top says where its data comes from, you edit it there.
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
  if (h.type === 'animation') {   // what it moves, where it fits, and its data note when it carries data (support/using-items.md, "Adding an animation")
    if (!h.attaches || !h.attaches.split(/,\s*/).every(w => /^(figure|chart|table|blocks|steps)$/.test(w))) say(it, 'no "attaches:" line, or not a list of figure, chart, table, blocks, steps');
    if (!/^(deck|report|deck, report|none: .+)$/.test(h.fits || '')) say(it, 'no "fits:" line: deck, report, "deck, report" or "none: <why>"');
  }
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
    const mp = m[1] && v.match(/^\.\.\/\.\.\/support\/maps\/([\w-]+)\.js$/);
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

  // Saved items (not the hand-made originals): no dates, at most 6 points, no word from the project copied
  if (originals.includes(h.id)) return out;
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
  const words = deny[h.id] || [];
  if (words.length) {
    const toks = new Set();
    for (const m of all.matchAll(/(["'`])((?:(?!\1)[^\\\n]){2,40})\1/g)) toks.add(m[2].trim());
    const plain = all.replace(/<[^>]+>/g, ' ').match(/[A-Za-z][\w-]*/g) || [];
    plain.forEach((w, i) => { toks.add(w); toks.add(`${w} ${plain[i + 1] || ''}`); toks.add(`${w} ${plain[i + 1] || ''} ${plain[i + 2] || ''}`); });
    const hit = [...toks].find(t => !S.isCode(t) && words.includes(S.hash(t)));   // ECharts option names are never project words
    if (hit) say(it, `"${hit}" comes from the project it was copied from; replace it with neutral wording`);
  }
  return out;
}

/* ---------- folder items: themes, shells, mastheads, controls, slides, layouts, text boxes (references/piece-folders.md) ----------
   Each message names the fix. Written for item.js check as well (support/item.js calls pieceProblems). */
const NEED = { theme: ['theme.css'], 'font-set': ['fonts.css'], 'card-frame': ['frame.css'], shell: ['frame.html', 'frame.css'], masthead: ['masthead.html', 'masthead.css'], control: ['control.html', 'control.css', 'control.js'],
  slide: ['slide.html'], layout: ['layout.html', 'layout.css'], text: ['text.visual.js', 'text.css'] };
const HTML_OF = { shell: 'frame.html', masthead: 'masthead.html', control: 'control.html', slide: 'slide.html', layout: 'layout.html' };
const NEEDED_PLACES = { shell: ['masthead', 'controls', 'sections', 'footer'], masthead: ['title'], control: ['name', 'label'] };
const stripComments = t => String(t || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');
const kitLines = () => S.KIT_CSS.split('\n').map(l => l.trim()).filter(l => l.length >= 60);
const EMPTY_EL = n => !(n.children || []).some(c => (typeof c === 'string' ? c.trim() : true));
function pieceProblems(p, ctx = context()) {
  const out = [], h = p.h, say = m => out.push(`${p.folderRel}: ${m}`), kind = p.kind, seen = ctx.seen, names = ctx.names;
  const dataLine = h.data || '';
  // ---- the header (item.md)
  if (!h.id) { say('item.md has no id'); return out; }
  if (!/^[A-Z]{2}-\d{2,}$/.test(h.id)) say(`id "${h.id}" is not two letters, a hyphen and two digits`);
  if (seen[h.id]) say(`id ${h.id} also used by ${seen[h.id]}`);
  seen[h.id] = p.rel;
  if (retired.includes(h.id)) say(`id ${h.id} is retired; ids are never reused`);
  if (!S.TYPES[h.type] || !I.PIECE_TYPES.includes(h.type)) say(`type "${h.type}" is not one of ${I.PIECE_TYPES.join(', ')}`);
  else if (p.typeDir !== S.TYPES[h.type]) say(`a ${h.type} belongs in items/${S.TYPES[h.type]}/`);
  const prefix = h.id.split('-')[0];
  if (h.type === 'slide' ? !S.GROUPS.includes(prefix) : S.PREFIX[h.type] !== prefix) say(`id prefix ${prefix} does not fit type ${h.type}`);
  if (p.folder !== `${h.id}-${h.name}`) say(`the folder name must be <id>-<name>: ${h.id}-${h.name}`);
  if (!h.name) say('no name');
  else if (names[h.name]) say(`name "${h.name}" also used by ${names[h.name]}`);
  names[h.name] = p.rel;
  if (!h.purpose || /^WRITE/i.test(h.purpose)) say('no purpose sentence');
  if (!h.from) say('no "from" (the skill it came from)');
  if (h.recipe !== undefined && !h.data) say('a recipe without a data note');
  if (h.sits !== undefined && h.sits !== 'top') say('sits: top is the only value');
  if (h.once !== undefined && h.once !== 'true') say('once: true is the only value');
  // ---- the files its type needs, and line 1 of each
  (NEED[kind] || []).forEach(f => { if (!p.has(f)) say(`${f} is missing`); });
  if (kind === 'shell' && /\bdata-nav\b/.test(p.read('frame.html') || '') && !p.has('frame.js')) say('frame.js is missing');
  p.places.filter(x => x.bad).forEach(x => say(`places: "${x.bad}" is not "<name> (optional, box)"`));
  const wantsSample = p.places.length || p.visuals.length;
  if (wantsSample && !p.has('sample.json')) say('sample.json is missing');
  if (p.sampleError) say(`sample.json does not parse (${p.sampleError})`);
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
  // ---- places: the files and item.md say the same list
  const htmlName = HTML_OF[kind], html = htmlName ? p.read(htmlName) || '' : '';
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
  listed.filter(n => !p.places.find(x => x.name === n).box && !(n in ((p.sample || {}).places || {}))).forEach(n => say(`sample.json has no sample for place ${n}`));
  // ---- boxes: one <spot>.visual.js each, with sample rows; the places, spots and item.md agree
  const libBoxes = {};
  (h.boxes || '').split(';').map(s => s.trim()).filter(Boolean).forEach(s => { const m = s.match(/^([\w-]+)=([A-Z]{2}-\d{2,})$/); if (m) libBoxes[m[1]] = m[2]; else say(`boxes: "${s}" is not "<spot>=<library id>"`); });
  const slideSpots = kind === 'slide' ? [] : null;
  if (kind === 'slide') I.walk(I.parse(html), n => { const f = I.attr(n, 'data-visual-file'); if (f !== null) slideSpots.push({ f, spot: I.attr(n, 'data-spot') || '', id: I.attr(n, 'data-item') }); });
  p.visuals.forEach(v => {
    const where = `the box in spot "${v.spot}" (${v.file})`;
    const rows = (((p.sample || {}).rows) || {})[v.spot];
    if (!rows || !Object.values(rows).some(r => Array.isArray(r) && r.length)) say(`${v.file} has no sample rows; add them to sample.json under rows.${v.spot}`);
    let src = null;
    if (v.own) src = { h };
    else if (v.id) { try { src = I.get(v.id); } catch (e) { src = null; } if (!src || !I.isVisual(I.blockOf(src.text))) { say(`${where} names ${v.id}, not a library chart, table or hero card: name the visual item whose script it holds, or make one first`); src = null; } }
    if (!v.id) src = null;
    if (src) {
      if (v.own && !dataLine) say(`${v.file}: no data note in item.md ("data: figure (number, figure)")`);
      const b = I.boxProblems(v.text, rows || {}, null, src.h.data);
      b.problems.forEach(m => say(`${where}: ${m}`));
      Object.values(I.CORE.header(v.text).columns).flatMap(c => [].concat(c == null ? [] : c)).forEach(c => { const w = fieldWord(String(c).toLowerCase()); if (w) say(`${where}: sample column ${c} is named after a field ("${w}"); name it for its role (group, measure_a, period ...)`); });
    }
    if (!originals.includes(h.id)) Object.values(rows || {}).forEach(rs => { if (Array.isArray(rs) && rs.length > 6) say(`${v.file}: ${rs.length} sample rows; sample data is 4 to 6 rows`); });
    // the box's place or spot
    if (kind === 'masthead' || kind === 'layout') {
      if (!listed.includes(v.spot)) say(`${v.file} has no {{${v.spot}}} place in ${htmlName}`);
      else if (!p.places.find(x => x.name === v.spot).box) say(`place ${v.spot} has ${v.file}: mark it (box) in item.md`);
      if (!v.own && libBoxes[v.spot] !== v.id) say(`item.md boxes: ${v.spot}=${v.id} is not listed (boxes: ${h.boxes || 'none'})`);
    }
    if (kind === 'slide' && !slideSpots.some(s => s.f === v.file)) say(`${v.file} is named by no spot in slide.html (data-visual-file="${v.file}")`);
  });
  p.places.filter(x => x.box).forEach(x => { if (!p.visuals.some(v => v.spot === x.name)) say(`${x.name === 'period' ? '{{period}} is a box: ' : `place ${x.name} is a box: `}add ${x.name}.visual.js`); });
  if (kind === 'masthead' && inFiles.includes('period') && !p.visuals.some(v => v.spot === 'period')) say('the period place is typed text: {{period}} is a box (period.visual.js, the masthead\'s own script)');
  Object.keys(libBoxes).forEach(s => { if (!p.visuals.some(v => v.spot === s)) say(`item.md boxes names ${s}, which has no ${s}.visual.js`); });
  if (kind === 'slide' || kind === 'layout') slideSpots && slideSpots.forEach(s => { if (!p.has(s.f)) say(`a spot names ${s.f}, not in the folder`); });
  if (kind === 'layout') I.walk(I.parse(html), n => { const f = I.attr(n, 'data-visual-file'); if (f !== null && !p.has(f)) say(`a spot names ${f}, not in the folder`); });
  // ---- by type
  if (kind === 'slide') {
    const tree = I.parse(html);
    if (!new RegExp(`<section id="${h.name}" data-component="${h.id}"`).test(html)) say('the slide\'s section needs id="<name>" data-component="<id>"');
    I.slideProblems(html).forEach(m => say(m));
    I.walk(tree, n => {
      const spot = I.attr(n, 'data-spot');
      if (spot && /^(chart|table)(-\d+)?$/.test(spot) && I.attr(n, 'data-visual-file') === null) { say(`spot "${spot}" is not a box: <div data-spot="${spot}" data-item="<visual id>" data-visual-file="${spot}.visual.js"></div>, that item's script as ${spot}.visual.js, its sample rows in sample.json`); return false; }
      if (n.tag === 'td') { const f = typedFigure(I.textOf(n)); if (f) say(`typed figure "${f}" in a table cell: a table is a TB item's box, its figures from rows`); }
    });
    slideSpots.filter(s => /^(chart|table)(-\d+)?$/.test(s.spot)).forEach(s => {
      let x = null; try { x = I.get(s.id); } catch (e) { x = null; }
      if (!x || !I.isVisual(I.blockOf(x.text))) say(`the box in spot "${s.spot}" names data-item="${s.id}", not a library chart, table or hero card: name an existing visual item; none fits: make the CT or TB item first`);
    });
  }
  if (kind === 'text') {
    const t = p.read('text.visual.js') || '';
    if (/class="[^"]*\bfigure-\d/.test(t)) say('a figure-n span: write the figure in the box\'s script, h.format(h.first(rows, figure), format)');
    if (/WORD:/.test(t)) say('a WORD: marker: the script\'s sentences are the sample wording; delete the marker');
    if (!p.visuals.some(v => v.spot === 'text' && v.own)) say('text.visual.js must be the item\'s own script (line 1 names this item\'s id)');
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
    const js = stripComments(p.read('frame.js') || '');
    if (!/data-shell="[^"]+"/.test(html)) say('no root carrying data-shell="<kind>"');
    const nav = /\bdata-nav\b/.test(html), navKind = ((html.match(/data-shell="([^"]*)"/) || [])[1]) || '';
    if (/^(side-menu|tabs)$/.test(navKind) && !nav) say('no data-nav element: add an empty element marked data-nav that the js fills from the shown sections');
    if (nav) {
      I.walk(I.parse(html), n => { if (I.attr(n, 'data-nav') !== null && !EMPTY_EL(n)) say('the data-nav element must be empty: the js fills it from the shown sections'); });
      if (!/addEventListener\(\s*['"]item:layout['"]/.test(js)) say("its js does not rebuild on item:layout: document.addEventListener('item:layout', build)");
      if (!/['"]item:tab['"]/.test(js)) say("its js does not fire item:tab: dispatch new CustomEvent('item:tab', { bubbles: true, detail: { id } }) on a tab change");
    }
  }
  if (kind === 'control') {
    const raw = p.read('control.js') || '', code = stripComments(raw);
    const m = code.replace(/^\s+/, '').match(/^const\s+name\b[^;\n]*;\s*const\s+shows\b[^\n]*;\s*const\s+rows\b[^;\n]*;/);
    if (!m) say('control.js does not open with name, shows, rows: const name = "..."; const shows = { value: [targets] }; const rows = [];');
    else {
      const rest = code.slice(code.indexOf(m[0]) + m[0].length);
      if (/getElementById\(\s*['"`]|\bs\d+_\w+|\b(ItemHost|ItemEngine|itemRedraw|run\.py|deck\.js|report|dashboard)\b/i.test(rest)) say('control.js names a section or a tool: make it read only its consts (name, shows, rows)');
      if (!/\bshows\b/.test(rest) || !/['"]item:layout['"]/.test(rest) || !/['"]item:change['"]/.test(rest)) say('its js does not apply shows: read shows, set hidden, fire item:layout, send item:change');
    }
    let root = null;
    I.walk(I.parse(html), n => { if (!root && n.tag !== '#root' && I.attr(n, 'data-control') !== null) { root = n; return false; } });
    if (!root) say('no root carrying data-control="<kind>" and data-name="{{name}}"');
    else if (I.attr(root, 'data-name') !== '{{name}}') say('the root\'s data-name must be {{name}}');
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
    if (/\bdata-when\b/.test(plain)) say(`${f}: data-when: a control's const shows lists what it shows; delete the mark`);
    if (/<script type="text\/x-visual"|<script[^>]*data-rows/.test(plain)) say(`${f}: a box's script and rows are files (<spot>.visual.js, sample.json), not markup`);
  });
  // ---- colours and fonts only through tokens; nothing from outside; text and motion checks
  const own = p.names.filter(f => /\.(html|css|js)$/.test(f) && !/\.visual\.js$/.test(f) && !['preview.html', 'theme.css', 'theme-fonts.css', 'fonts.css'].includes(f));
  own.forEach(f => {
    const body = (p.read(f) || '').replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const hex = body.match(/(?<![&\w])#[0-9a-fA-F]{3,8}\b/);
    if (hex) say(`${f}: hard-coded colour ${hex[0]}; use a token such as var(--blue)`);
    if (/\b(?:rgba?|hsla?)\(/.test(body)) say(`${f}: hard-coded rgb()/hsl() colour; use a token`);
    const named = body.match(NAMED);
    if (named) say(`${f}: hard-coded colour "${named[1]}"; use a token`);
    const font = body.match(/font-family\s*:\s*([^;}"]*)/i);
    if (font && !/var\(--/.test(font[1])) say(`${f}: hard-coded font "${font[1].trim()}"; use var(--body-font) or var(--heading-font)`);
    const short = [...body.matchAll(/[{;\s]font\s*:\s*([^;}]*)/g)].find(m => !/var\(--[a-z-]*font\)/.test(m[1]) && m[1].trim() !== 'inherit');
    if (short && /\.(css)$/.test(f)) say(`${f}: font shorthand without a font token: "${short[1].trim()}"`);
    const refs = [...body.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"|(?<![A-Za-z])url\(([^)]*)\)|@import|<link\b/g)].filter(m => !/^#/.test(m[1] || ''));
    refs.forEach(m => say(`${f}: loads "${m[1] || m[2] || m[0]}" from outside the item`));
  });
  const css = own.filter(f => f.endsWith('.css')).map(f => p.read(f)).join('\n'), js = own.filter(f => f.endsWith('.js')).map(f => p.read(f)).join('\n');
  styleProblems(`<style id="item-css">\n${css}\n</style>\n<script id="item-js">\n${js}\n</script>`, html).forEach(m => say(m));
  (I.parseNote(h.data) || []).filter(s => s.name).forEach(s => { const w = fieldWord(s.name); if (w) say(`slot ${s.name} is named after a field ("${w}"); name it for the role the column plays`); });
  return [...new Set(out)];
}

module.exports = { itemProblems, pieceProblems, context, fieldWord, sync };
if (require.main === module) main();

function main() {
const synced = sync();
const visual = I.visualItems(), ctx = context();
const problems = [];
visual.forEach(it => problems.push(...itemProblems(it, ctx)));

/* ---------- folder items: checked, then drawn by themselves in preview.html (from their files, loading support/ for the rest) ---------- */
const SUPDIR = path.join(S.LIB, 'support');
const th = I.pieceTheme(S.DEFAULT_THEME);
const putSupport = (f, t) => fs.writeFileSync(path.join(SUPDIR, f), t.replace(/\n*$/, '\n'));
putSupport('tokens.css', `/* tokens.css: the default theme's tokens, for the preview.html of every folder item. Written by build-index.js from the theme.css of the default theme (${S.DEFAULT_THEME}); do not edit. */\n` + I.pieceOf(S.DEFAULT_THEME).read('theme.css').replace(/^\/\*[^\n]*\*\/\n/, ''));
putSupport('kit.css', `/* kit.css: the kit styles (cards, panels, tables, buttons ...), for the preview.html of every folder item. Written by build-index.js; do not edit. */\n${S.KIT_CSS}`);
putSupport('deck.css', `/* deck.css: the deck styles, for the preview.html of every slide. Written by build-index.js from the presentation skill's base-styles.css; do not edit. */\n${S.deckCss(th)}`);
putSupport('item-engine.js', `/* item-engine.js: the shared engine (host-runtime.js, fit to the frame, replay, theme messages), for the preview.html of every folder item. Written by build-index.js; do not edit. */\n${S.ENGINE}`);
const pieceItems = I.pieces(true).map(p => {
  problems.push(...pieceProblems(p, ctx));
  const text = I.previewOf(p);
  fs.writeFileSync(p.file, text);
  return { file: p.file, rel: p.rel, folderRel: p.folderRel, text, h: p.h, piece: p,
    theme: p.kind === 'theme' ? I.parseThemeCss(p.read('theme.css')) : null, fonts: p.kind === 'theme' && p.has('theme-fonts.css') ? p.read('theme-fonts.css') : '' };
});
const all = visual.concat(pieceItems);

/* ---------- support/index.md ---------- */
const order = Object.keys(S.TYPES);
const rank = id => { const g = S.GROUPS.indexOf(id.split('-')[0]); return (g === -1 ? 99 : g) * 1000 + Number(id.split('-')[1]); };
const byType = t => all.filter(i => i.h.type === t).sort((a, b) => rank(a.h.id) - rank(b.h.id) || a.h.id.localeCompare(b.h.id));
/* support/index.md holds every type; support/index/<type folder>.md one type each, so a reader can load only the charts. */
/* library: the outside drawing library the item uses, detected from the item itself (support/item.js, LIBRARIES); the data note stays last */
const line = i => `- ${i.h.id} | ${i.h.type} | ${i.h.name} | ${i.h.purpose} | library: ${I.libraryOf(i)}${i.h.attaches ? ` | attaches: ${i.h.attaches} | fits: ${i.h.fits}` : ''}${i.h.data ? ` | data: ${i.h.data}` : ''}`;
const section = t => {
  const list = byType(t), out = [`## ${t.charAt(0).toUpperCase() + t.slice(1)}s (\`items/${S.TYPES[t]}/\`)`, ''];
  if (!list.length) out.push('None yet. Saved by the design-librarian agent.');
  else list.forEach(i => out.push(line(i)));
  return out.concat('');
};
/* The top of support/index.md: the everyday rules for using an item, paths from the library folder. Detail: support/using-items.md. */
const md = ['# Design library index', '',
  'One line per item: id, type, name, purpose, the drawing library it uses (`ECharts`, or `HTML/CSS` for none) and, for charts, tables and hero cards, the data it needs. One type alone: `support/index/<type folder>.md`.', '',
  '## Use (paths from the library folder)',
  '- An item is a file `items/<type folder>/<id>-<name>.html` (charts, tables, hero cards, animations) or a folder `items/<type folder>/<id>-<name>/` (themes, shells, mastheads, controls, slides, layouts, text boxes); open only the one you need. A folder: `node support/item.js files <id>` lists the files a project copies; `check <id>`, `run <id>` and `shot <id>` work on it.',
  '- Into a project: `node support/item.js <id>` prints its block (or visual script), data note, recipe and own CSS (never the engine). A visual item (its block is a visual script, `support/chart-scripts.md`): `node support/item.js script <id> --file <source> --data <rows> --col <slot>=<column>` fills its header; `node support/item.js run <id|file.visual.js>` runs it. An item holding boxes (slides, layouts, mastheads): its html has each box emptied (`data-visual-file=""`) and `visuals` lists their scripts; `script <id> --spot <spot> ...` fills one. A swap: `script <new id> --from <old.visual.js>`.',
  '- `node support/item.js theme <TH id>` prints a theme\'s tokens; `node support/item.js shot <id>` takes a picture; `node support/item.js swap <slide id> <chart id>` puts a chart in a slide\'s chart spot.',
  '- The page carries `support/host.css` and `support/host-runtime.js` once, and `support/host-motion.js` when it has an animation.',
  '- A freeform chart (library `D3`, `Chart.js`, `SVG` ...) draws with its own draw function; `node support/item.js <id>` prints its `scripts:` (library files the page loads once). The skills add it like any chart.',
  '- Each skill adds by id, then you edit the file: reports `python run.py add-section NAME --use <id> --source SRC --slot ...`; presentation `deck.js add <deck> <id> [<chart id>]`; dashboard `npm run new-section -- NAME --use <id> ...`.',
  '- See every item in every theme: open `gallery.html`. Detail: `support/using-items.md`.', ''];
order.forEach(t => md.push(...section(t)));
const SUP = path.join(S.LIB, 'support');
fs.writeFileSync(path.join(SUP, 'index.md'), md.join('\n'));
fs.mkdirSync(path.join(SUP, 'index'), { recursive: true });
order.forEach(t => fs.writeFileSync(path.join(SUP, 'index', `${S.TYPES[t]}.md`), [`# Design library: ${t}s`, '', `Each is ${I.FOLDER_DIRS.includes(S.TYPES[t]) ? `a folder \`items/${S.TYPES[t]}/<id>-<name>/\`` : `\`items/${S.TYPES[t]}/<id>-<name>.html\``} in the library folder; ${I.FOLDER_DIRS.includes(S.TYPES[t]) ? 'list its files with `node support/item.js files <id>`' : 'print one with `node support/item.js <id>`'}.`, '', 'id | type | name | purpose | library' + (/^(chart|table|hero card)$/.test(t) ? ' | data it needs (support/using-items.md, "Adding an item to a project")' : t === 'animation' ? ' | what it moves | where it fits | data it needs, if any (support/using-items.md, "Adding an animation")' : ''), ''].concat(section(t).slice(2)).join('\n')));
/* what a project's page carries once to draw copied items (support/host-runtime.js is the other half) */
const hostCss = S.HOST_CSS();
fs.writeFileSync(path.join(SUP, 'host.css'), hostCss);
if (!S.WRAP_CSS.split('\n').every(l => hostCss.includes(l))) problems.push('support/host.css: the text-wrapping lines (text-wrap: balance on headings, pretty on paragraphs) are missing; put WRAP_CSS back in KIT_CSS in save-item.js');

/* ---------- gallery.html (build-gallery.js; items linked as items/<type folder>/<file>, from the library folder) ---------- */
/* --no-gallery: checks, indexes and host.css only, gallery.html left as it is (while someone else is changing the gallery). */
const noGallery = process.argv.includes('--no-gallery');
const shown = order.flatMap(byType);
const gallery = noGallery ? null : require('./build-gallery.js')({ S, items: shown, order });

const counts = order.map(t => `${byType(t).length} ${t}`).join(', ');
const libCounts = {};
all.forEach(i => { const l = I.libraryOf(i); libCounts[l] = (libCounts[l] || 0) + 1; });
console.log(`${all.length} items (${counts}). Libraries: ${Object.entries(libCounts).map(([l, n]) => `${n} ${l}`).join(', ')}.${synced ? ` Shared blocks brought in step in ${synced}.` : ''} Wrote ${gallery ? `gallery.html (${Math.round(gallery.bytes / 1024)} KB), ` : ''}support/index.md, support/index/ and support/host.css in ${S.LIB}${gallery ? '' : ' (gallery.html not rebuilt: --no-gallery)'}.`);
const skipped = problems.filter(p => skip.some(x => new RegExp(`/${x}-\\d+[^/]*:`).test(p)));
const failing = problems.filter(p => !skipped.includes(p));
if (skipped.length) { console.log(`\n${skipped.length} in skipped items (${skip.join(', ')}), not failing the build:`); skipped.forEach(p => console.log('  - ' + p)); }
if (failing.length) { console.log(`\n${failing.length} to fix:`); failing.forEach(p => console.log('  - ' + p)); process.exit(1); }
}
