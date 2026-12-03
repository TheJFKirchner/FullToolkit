#!/usr/bin/env node

/**
 * Writes one library item: a single HTML file that renders by itself. No dependencies.
 * Used by the design-librarian agent, and by build-index.js to keep every item's shared blocks in step.
 * Lives in .claude/skills/design-library-maintenance/scripts/; below, "node save-item.js" means node <that folder>/save-item.js.
 *
 *   node save-item.js report-section    --report <report folder> --section <sN_name | sN_name.visual.js | sN_name.py>
 *   node save-item.js chart             --deck <deck folder> --slide <NN-name | NN-name.visual.js | NN>      (a deck's visual; .visual-2.js too)
 *   node save-item.js dashboard-section --dashboard <dashboard folder> --section <section id or file>
 *   node save-item.js slide             --deck <deck.html> --slide <id|n> --group <FR|EX|LV|CH|CP|BD|UN|DE|BK>
 *   node save-item.js theme             --from <theme item id> --name <name>        (a copy to edit: a theme folder)
 *   node save-item.js new <chart|table|hero-card|animation|motion|nav|control|text|masthead|shell|slide|theme|font-set|card-frame> --name <name> [--group XX]
 *     charts, tables, hero cards and animations (animated charts) are one file; motions, navs, controls, text boxes (LY-10 to LY-15), mastheads, the shell, slides, themes, font sets and card frames are a
 *     folder (items/<type folder>/<id>-<name>/, design-library/support/pieces.js, references/piece-folders.md)
 *   node save-item.js new chart --freeform [d3|chartjs|plotly|vega-lite|svg] --name <name>
 *   node save-item.js purpose <id> "<one sentence>" | recipe <id> "<one line>" | rename <id> <new-name>
 *   any save: --name <neutral-name> (default: the library item the script was copied from; never a project word)
 *
 * A visual from a project is its .visual.js (design-library/support/chart-scripts.md): the library item holds the script with its
 * header on role-named columns (group, measure_a ...) and 5 made-up round rows, never the project's rows, labels or words. The
 * data note comes from the script's header. It then runs item.js check and run on the new item. Words typed in the script that
 * the library never uses are listed and recorded as hashes in denylist.json, so the check fails until they are rewritten.
 * The rule for every type (design-library/support/chart-scripts.md 14): anything that shows data is a box, a visual script
 * and its sample rows, never typed figures or fill marks. A saved slide's chart and table spots become the library box of the
 * visual item each names (its script on "sample", its sample rows); a static chart stops the save. `new` writes a valid shell of
 * every type in that form (a text box, a masthead with its period box, a slide with a CT-34 box, a control reading script[data-settings]).
 * The next free id; one line left to write: "purpose: WRITE ...".
 * Never writes to the source project. Use forward slashes.
 *
 * The library: design-library beside the .claude folder this skill sits in, or --library <folder> on any command.
 * Items go to <library>/items/<type folder>/; item.js and host-runtime.js are read from <library>/support/.
 * The lists that describe a library sit in it, in <library>/support/: retired-ids.txt, original-samples.txt, denylist.json, ids-seen.txt. A command with --library reads and writes only inside that folder.
 */

const fs = require('fs');
const path = require('path');

/* ---------- where things are ---------- */
const SKILL = path.resolve(__dirname, '..');   // the design-library-maintenance skill folder (only used to find the presentation skill's stylesheet)
/* --library <folder>, else design-library beside the .claude folder (scripts -> skill -> skills -> .claude -> its parent) */
function libraryFolder() {
  const a = process.argv, i = a.indexOf('--library');
  const lib = i !== -1 && a[i + 1] ? path.resolve(a[i + 1]) : path.resolve(__dirname, '..', '..', '..', '..', 'design-library');
  if (!fs.existsSync(path.join(lib, 'support', 'item.js'))) {
    console.error(`STOP: no design library at ${lib} (no support/item.js there); pass --library <folder>`);
    process.exit(1);
  }
  return lib;
}
const LIB = libraryFolder();
const LISTS = path.join(LIB, 'support');   // the lists that describe this library live in it: retired-ids.txt, original-samples.txt, denylist.json, ids-seen.txt
const I = require(path.join(LIB, 'support', 'item.js'));
/* how to run this skill's scripts again, as seen from where you are */
const cmd = f => {
  const abs = path.join(__dirname, f), rel = path.relative(process.cwd(), abs);
  const p = (rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : abs).split(path.sep).join('/');
  const q = s => (/\s/.test(s) ? `"${s}"` : s);
  const li = process.argv.indexOf('--library');
  return `node ${q(p)}${li !== -1 ? ` --library ${q(process.argv[li + 1])}` : ''}`;
};
const ECHARTS = 'https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js';
const TYPES = I.TYPES;
const PREFIX = { chart: 'CT', table: 'TB', 'hero card': 'HC', animation: 'AN', layout: 'LY', masthead: 'MH', shell: 'SH', control: 'CL', nav: 'NV', motion: 'MO', theme: 'TH', 'font-set': 'FS', 'card-frame': 'CF' };
const GROUPS = ['FR', 'EX', 'LV', 'CH', 'CP', 'BD', 'UN', 'DE', 'BK'];
const DEFAULT_THEME = I.DEFAULT_THEME;

/* ---------- header ---------- */
const readHeader = I.readHeader;
/* data: the data note (charts, tables, hero cards), recipe: how to shape the data first, when it needs it. support/using-items.md. */
const header = h => `<!-- ITEM\nid: ${h.id}\ntype: ${h.type}\nname: ${h.name}\npurpose: ${h.purpose}\nfrom: ${h.from}\n${h.data ? `data: ${h.data}\n` : ''}${h.recipe ? `recipe: ${h.recipe}\n` : ''}-->`;

/* ---------- items on disk (support/item.js reads them) ---------- */
const items = I.items;   // every one-file item (the old form of the folder types too, in items/_old/); the folder items are I.pieces()

function nextId(prefix) {
  const used = I.visualItems().concat(I.pieces()).map(i => i.h.id).filter(id => id && id.startsWith(prefix + '-')).map(id => Number(id.split('-')[1]));
  const retired = ['retired-ids.txt', 'ids-seen.txt'].map(f => path.join(LISTS, f)).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');   // never reuse an id the library has had
  let n = used.length ? Math.max(...used) + 1 : 1;
  while (retired.includes(`${prefix}-${String(n).padStart(2, '0')}`)) n++;
  return `${prefix}-${String(n).padStart(2, '0')}`;
}

/* ---------- theme ---------- */
const themeOf = I.themeOf;
const fontsOf = I.fontsOf;
const tokensBlock = I.tokensBlock;

/* The deck stylesheet without its colour and font tokens (those come from the theme). */
function deckCss(theme) {
  // the presentation skill's stylesheet, first that exists: beside this skill (both in .claude/skills), beside the library
  // in an installed workspace (.claude), the repo's working copy (the library lives in Toolkit Update/), the bundle's copy (claude, no dot)
  const ref = ['skills', 'presentation', 'references', 'base-styles.css'];
  const skillCss = [path.join(SKILL, '..', ...ref.slice(1)), path.join(LIB, '..', '.claude', ...ref), path.join(LIB, '..', '..', '.claude', ...ref), path.join(LIB, '..', 'claude', ...ref)].find(p => fs.existsSync(p));
  if (!skillCss) {
    // a copy of the library without the skill beside it: reuse the stylesheet a slide item already carries
    const one = I.items().find(i => i.h.type === 'slide');
    if (!one) throw new Error('no presentation skill beside the library and no slide item to take the stylesheet from');
    return one.text.match(/<style id="deck-css">\n([\s\S]*?)\n<\/style>/)[1];
  }
  const base = fs.readFileSync(skillCss, 'utf8').split('\r\n').join('\n');   // a git checkout may give CRLF
  return base.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^:root \{[\s\S]*?^\}/m, block =>
    block.split('\n').filter(l => !Object.keys(theme.css).some(k => l.trim().startsWith(k + ':'))).join('\n'))
    .replace(/\n\s*\n+/g, '\n').trim();
}

/* ---------- the shared lines every item carries: fit, theme, charts, and motion when asked ---------- */
/* host-runtime.js draws the charts (tokens, theme, hover, default grid, table tips); this engine adds what only the
   library page needs: fit to the frame, motion and Replay, theme fonts, and the messages from gallery.html. */
const RUNTIME = fs.readFileSync(path.join(LIB, 'support', 'host-runtime.js'), 'utf8').split('\r\n').join('\n').trim();
if (/<\/script/i.test(RUNTIME)) { console.error('STOP: support/host-runtime.js holds the text "</script" (in a comment or string); it would end the engine\'s script tag in every item. Write it another way.'); process.exit(1); }
/* The card frames (items/card-frames/CF-*), read once: the engine carries them so a #frame=<name> link works on an item's own page;
   the gallery sends the same css in its messages. First by id is the default frame. */
const FRAME_LIST = (() => {
  const d = path.join(LIB, 'items', 'card-frames');
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter(f => /^CF-\d+-/.test(f) && fs.existsSync(path.join(d, f, 'frame.css'))).sort().map(f => {
    const name = ((fs.readFileSync(path.join(d, f, 'item.md'), 'utf8').match(/^name:\s*(.+)$/m)) || [])[1];
    return name && { name: name.trim(), css: fs.readFileSync(path.join(d, f, 'frame.css'), 'utf8').replace(/^\/\*[^\n]*\*\/\r?\n/, '').trim() };
  }).filter(Boolean);
})();
const FRAMES_JS = JSON.stringify(FRAME_LIST).replace(/</g, '\\u003c');
const ENGINE = `window.ItemEngineInside = true;
${RUNTIME}
(function () {
  var root = document.documentElement, body = document.body, H = window.ItemHost;
  /* Motion only for items marked data-animate (body or one element). Reduced motion means no AUTOPLAY:
     load, scroll into view and theme changes show the finished state. An explicit action (Replay, an item's
     own Play or step control, opening the item in the index popup) always plays: it sets forced. */
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches, forced = false;
  function marked(box) { return body.hasAttribute('data-animate') || !!(box && box.hasAttribute('data-animate')); }
  function moves(box) { return (forced || !still) && marked(box); }
  function force() { forced = true; root.classList.add('forced'); if (!root.classList.contains('play')) root.classList.add('play'); }
  function draw(play) { H.draw(play ? moves : null); }
  /* Count-up: <span data-tick-up="1240" data-prefix="$" data-suffix="K" data-decimals="0">$1,240K</span>.
     The written text is the final value, so the item reads right with motion off. */
  function show(el, v) {
    var d = +(el.getAttribute('data-decimals') || 0);
    el.textContent = (el.getAttribute('data-prefix') || '') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + (el.getAttribute('data-suffix') || '');
  }
  function tickUp() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tick-up]'), function (el) {
      var to = +el.getAttribute('data-tick-up'), from = to * 0.9, t0 = null, ms = 800;
      if (!moves(el.closest('[data-animate]'))) { show(el, to); return; }
      function step(ts) { if (t0 === null) t0 = ts; var k = Math.min(1, (ts - t0) / ms), e = 1 - Math.pow(1 - k, 3); show(el, k < 1 ? from + (to - from) * e : to); if (k < 1) requestAnimationFrame(step); }
      requestAnimationFrame(step);
    });
  }
  /* A theme may embed its typeface as @font-face rules with data: URIs, held only in the theme item (style#theme-fonts).
     They travel with its tokens (index message or #theme= link) into style#theme-fonts-live. Charts and Replay wait
     until the faces have loaded, so ECharts measures its labels in that font. A theme without fonts removes them. */
  var fontWait = null;
  function facesLoaded(style) {
    if (!style || !style.sheet || !document.fonts || !document.fonts.load) return Promise.resolve();
    var asks = Array.prototype.filter.call(style.sheet.cssRules, function (r) { return r.type === 5; }).map(function (r) {
      return document.fonts.load((r.style.getPropertyValue('font-weight') || '400') + ' 16px ' + r.style.getPropertyValue('font-family')).catch(function () {});
    });
    return Promise.all(asks).then(function () { return document.fonts.ready; });
  }
  function waitFor(style) { var w = fontWait = facesLoaded(style).then(function () { if (fontWait === w) fontWait = null; }); return w; }
  function faces(text) {
    var s = document.getElementById('theme-fonts-live');
    if (!text) { if (s) s.parentNode.removeChild(s); return null; }
    if (!s) { s = document.createElement('style'); s.id = 'theme-fonts-live'; document.head.appendChild(s); }
    if (s.textContent !== text) s.textContent = text;
    return waitFor(s);
  }
  if (document.getElementById('theme-fonts')) waitFor(document.getElementById('theme-fonts'));   /* a theme item showing its own font */
  /* Replay: charts draw in again, numbers count up again, CSS motion under html.play runs again. Never loops. */
  function replay(explicit) {
    if (fontWait) { fontWait.then(function () { fit(); replay(explicit); }); return; }   /* draw once the theme's font is in */
    forced = !!explicit; root.classList.toggle('forced', forced);
    draw(true); tickUp();
    if (moves(document.querySelector('[data-animate]'))) { root.classList.remove('play'); void root.offsetWidth; root.classList.add('play'); }
    window.dispatchEvent(new CustomEvent('item:replay', { detail: { explicit: forced } }));
  }
  /* phones: lay the item out at the device width (items carry no viewport tag of their own) */
  if (!document.querySelector('meta[name="viewport"]')) { var vp = document.createElement('meta'); vp.name = 'viewport'; vp.content = 'width=device-width, initial-scale=1'; document.head.appendChild(vp); }
  function fit() {
    var f = document.querySelector('.fit');
    if (!f) return;
    /* reflow at readable size only when opened by itself on a narrow screen; inside a frame (index grid, popup) always scale.
       Asked on every fit: a visual table or hero card is drawn by the runtime, after this script starts. */
    var texty = !!document.querySelector('.lib-table, .lib-cards');
    var narrow = texty && window.self === window.top && window.innerWidth < 720;
    root.classList.toggle('narrow', narrow);
    Array.prototype.forEach.call(document.querySelectorAll('.lib-table'), function (t) { t.parentElement.classList.toggle('lib-scroll', narrow); });
    if (narrow) { f.style.transform = 'none'; return; }
    var s = Math.min(window.innerWidth / f.offsetWidth, (window.innerHeight - strip) / f.offsetHeight);
    f.style.transform = 'scale(' + s + ')';
  }
  /* From the index: {theme} restyles; {replay: true} replays (scroll into view: autoplay rules); {replay: true, explicit: true}
     plays whatever the motion setting (the popup was opened). Alone, an item keeps its own look. */
  /* Escape inside an item opened in the index popup closes the popup; an item that handles Escape itself calls preventDefault */
  if (window.parent !== window) window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.defaultPrevented) window.parent.postMessage({ escape: true }, '*'); });
  window.addEventListener('message', function (e) {
    if (e.data && e.data.replay) return replay(!!e.data.explicit);
    if (e.data && e.data.frame) { if (ownFrame) return; frameWant = e.data.frame.name; if (e.data.frame.css) frameCss[frameWant] = e.data.frame.css; putFrame(); fit(); return; }
    if (e.data && e.data.fontset !== undefined) { if (ownFonts) return; var fw = setFonts(e.data.fontset); if (fw) fw.then(function () { fit(); draw(false); }); else { fit(); draw(false); } return; }
    var t = e.data && e.data.theme;
    if (!t || body.hasAttribute('data-own-theme')) return;
    Object.keys(t.css || {}).forEach(function (k) { if (!(ownFonts && /font/.test(k))) root.style.setProperty(k, t.css[k]); });
    if (t.series) root.style.setProperty('--series', t.series.join(' '));
    var w = ownFonts ? null : faces(t.fonts), w2 = setCss ? setFonts(setCss) : null;   /* a chosen font set goes on after the theme */
    if (w && w2) w = Promise.all([w, w2]); else w = w || w2;
    if (w) w.then(function () { fit(); draw(false); }); else draw(false);
  });
  /* Any item that opts into motion (body or one element marked data-animate) gets the Replay control, in a strip
     of its own above the content (never on it). In the index grid (#grid) the strip is left out: cards are clicked. */
  var strip = 0, grid = /(^|[#&])grid(&|$)/.test(location.hash);
  /* Card frames (hero cards): a frame's css sits in style#card-frame-live and data-card-frame="<name>" goes on every top-level
     .lib-card, again after every redraw. A name the card's header (frames:) does not list shows the first frame. A font set's css
     goes in style#fontset-live and its :root variables on the page after the theme's, so it wins. Both come as a message
     ({frame: {name, css}}, {fontset: css}) or a link (#frame=<name>, #fontset=<css>), as the theme does. */
  /* a card-frame item keeps its own frame and a font-set item its own fonts, whatever is sent (body[data-own-frame], body[data-own-fonts]) */
  var ownFrame = body.hasAttribute('data-own-frame'), ownFonts = body.hasAttribute('data-own-fonts');
  var FRAMES = ${FRAMES_JS};
  var frameWant = FRAMES.length ? FRAMES[0].name : '', frameCss = {}, setCss = '', setProps = [];
  FRAMES.forEach(function (f) { frameCss[f.name] = f.css; });
  function frameFits(name) {
    for (var n = document.firstChild, f = 'any'; n; n = n.nextSibling) if (n.nodeType === 8) {
      n.nodeValue.split(String.fromCharCode(10)).forEach(function (l) { if (l.indexOf('frames:') === 0) f = l.slice(7).trim(); });
    }
    return !f || f === 'any' || f.split(/[;,]/).map(function (s) { return s.trim(); }).indexOf(name) !== -1;
  }
  function putFrame() {
    if (ownFrame) return false;
    var cards = document.querySelectorAll('.lib-card'); if (!cards.length) return;
    var name = frameFits(frameWant) ? frameWant : (FRAMES.length ? FRAMES[0].name : frameWant);
    var s = document.getElementById('card-frame-live');
    if (!s) { s = document.createElement('style'); s.id = 'card-frame-live'; document.head.appendChild(s); }
    if (s.textContent !== (frameCss[name] || '')) s.textContent = frameCss[name] || '';
    var changed = false;
    Array.prototype.forEach.call(cards, function (c) {
      if (c.parentElement && c.parentElement.closest('.lib-card')) return;
      if (c.getAttribute('data-card-frame') !== name) { c.setAttribute('data-card-frame', name); changed = true; }
    });
    return changed;
  }
  function setFonts(text) {
    var s = document.getElementById('fontset-live');
    setProps.forEach(function (k) { root.style.removeProperty(k); }); setProps = [];
    if (!text) { if (s) s.parentNode.removeChild(s); setCss = ''; return null; }
    setCss = text;
    if (!s) { s = document.createElement('style'); s.id = 'fontset-live'; document.head.appendChild(s); }
    if (s.textContent !== text) s.textContent = text;
    for (var at = text.indexOf(':root'); at !== -1;) {
      var a = text.indexOf('{', at), b = text.indexOf('}', a);
      if (a === -1 || b === -1) break;
      text.slice(a + 1, b).split(';').forEach(function (d) {
        var i = d.indexOf(':'), k = i > 0 ? d.slice(0, i).trim() : '';
        if (k.slice(0, 2) === '--') { root.style.setProperty(k, d.slice(i + 1).trim()); setProps.push(k); }
      });
      at = text.indexOf(':root', b);
    }
    return waitFor(s);
  }
  var lf = (location.hash.match(/(?:^#|&)frame=([^&]+)/) || [])[1], ls = (location.hash.match(/(?:^#|&)fontset=([^&]+)/) || [])[1];
  if (lf) { try { frameWant = decodeURIComponent(lf); } catch (e) { /* keep the default */ } }
  if (ls && !ownFonts) { try { setFonts(decodeURIComponent(ls)); } catch (e) { /* keep the theme's font */ } }
  if (window.MutationObserver) new MutationObserver(function () { if (putFrame()) fit(); }).observe(body, { childList: true, subtree: true });
  var linked = (location.hash.match(/(?:^#|&)theme=([^&]+)/) || [])[1];
  if (linked && !body.hasAttribute('data-own-theme')) {
    try { var lt = JSON.parse(decodeURIComponent(linked)); Object.keys(lt.css || {}).forEach(function (k) { if (!(ownFonts && /font/.test(k))) root.style.setProperty(k, lt.css[k]); }); if (lt.series) root.style.setProperty('--series', lt.series.join(' ')); if (!ownFonts) faces(lt.fonts); } catch (e) { /* a theme id, not tokens: keep the default */ }
  }
  if (document.querySelector('[data-animate]') && !grid) {
    strip = 40;
    var bar = document.createElement('div');
    bar.className = 'item-strip';
    bar.style.cssText = 'position:fixed;left:0;right:0;top:0;height:40px;z-index:9;box-sizing:border-box;display:flex;align-items:center;justify-content:flex-end;gap:12px;padding:0 10px;background:var(--paper);border-bottom:1px solid var(--rule);';
    if (still) {
      var n = document.createElement('span');
      n.className = 'item-motion-note'; n.textContent = 'Motion is reduced on this device. Press Replay to play.';
      n.style.cssText = 'font:12px var(--body-font);color:var(--muted);';
      bar.appendChild(n);
    }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'item-replay'; b.textContent = 'Replay';
    b.style.cssText = 'font:600 13px var(--body-font);padding:5px 12px;border:1.5px solid var(--navy);border-radius:var(--radius);background:var(--paper);color:var(--navy);cursor:pointer;';
    b.addEventListener('click', function () { replay(true); });
    bar.appendChild(b);
    body.appendChild(bar);
    body.style.paddingTop = strip + 'px'; body.style.boxSizing = 'border-box';
  }
  /* The public hook for an item's own script (support/using-items.md): the chart instance holding an element, and a redraw.
     Events on window: item:draw after every redraw (theme, resize), item:replay after every replay (load, Replay, index). */
  window.ItemEngine = {
    motion: function () { return forced || !still; },   /* may motion run now: true unless reduced and no explicit action */
    play: function () { replay(true); },                 /* an item's own Play control: a full explicit replay */
    force: function () { force(); },                     /* an item's own step or switch control: let its motion run */
    chart: H.chart,
    redraw: function () { draw(false); }
  };
  window.itemRedraw = window.ItemEngine.redraw;
  window.addEventListener('resize', function () { fit(); draw(false); });
  H.tableTips(); fit(); replay(); putFrame(); fit();   /* fit again: a visual table or hero card exists only after the first draw */
})();`;

const page = (h, theme, head, body, animate) => `<!doctype html>
${header(h)}
<html lang="en">
<head>
<meta charset="utf-8">
<title>${h.id} ${h.name}</title>
${tokensBlock(theme)}
${head}
<script src="${ECHARTS}"></script>
</head>
<body${h.type === 'theme' ? ' data-own-theme' : ''}${h.type === 'card-frame' ? ' data-own-frame' : ''}${h.type === 'font-set' ? ' data-own-fonts' : ''}${animate || h.type === 'animation' ? ' data-animate' : ''}>
${body}
<script id="item-engine">
${ENGINE}
</script>
</body>
</html>
`;

const FRAME_SLIDE = `<style id="frame">
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); }
.fit { width: 1280px; height: 720px; transform-origin: 0 0; position: relative; overflow: hidden; background: var(--paper); }
.reveal .slides { position: absolute; inset: 0; }
.reveal .slides section { position: absolute; inset: 0; }
</style>`;

const FRAME_BLOCK = `<style id="frame">
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); color: var(--ink); font-family: var(--body-font); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 36px; display: flex; flex-direction: column; gap: 10px; }
.fit h2 { margin: 0; font: var(--heading-weight) 24px var(--heading-font); color: var(--navy); }
.fit p { margin: 0; font-size: 15px; color: var(--muted); }
.chart { position: relative; flex: 1; min-height: 0; }
.source { display: none; }
</style>`;

/* A chart block's own pieces besides its options: the basis line and an optional key (line swatches).
   In every chart item under .fit (build-index.js keeps it in step) and in host.css under [data-item]. */
const CHART_CSS = p => `${p} > p.basis { margin: 0; font-size: 13px; line-height: 1.4; color: var(--muted); }
${p} > .key { display: flex; flex-wrap: wrap; gap: 4px 22px; font-size: 13px; color: var(--muted); }
${p} > .key span { display: inline-flex; align-items: center; gap: 7px; }
${p} > .key i { display: inline-block; width: 28px; border-top: 3px solid var(--blue); }
${p} > .key i.dash { border-top-style: dashed; } ${p} > .key i.dot { border-top-style: dotted; } ${p} > .key i.thin { border-top-width: 2px; }
${p} > .key i.mid { border-top-color: var(--muted); } ${p} > .key i.lite { border-top-color: var(--chart-muted); } ${p} > .key i.good { border-top-color: var(--good); }
${p} > .key i.box { width: 16px; height: 10px; border: 0; border-radius: 3px; background: var(--blue); } ${p} > .key i.box.lite { background: var(--chart-muted); } ${p} > .key i.box.empty { background: transparent; box-shadow: inset 0 0 0 1.5px var(--chart-muted); }`;
/* Text wrapping every page shares: headings and titles balanced, paragraphs and bullets with no last word left alone on
   its line. In KIT_CSS (so in host.css and every table, hero card, animation, layout, masthead, shell and control item) and in
   every chart item's chart-css block (CHART_BLOCK). build-index.js checks the lines are there. */
const WRAP_CSS = `h1, h2, h3, h4, h5, h6, caption, figcaption, .lib-lab, [data-spot="headline"], [data-spot="title"] { text-wrap: balance; }
p, li, dd, blockquote { text-wrap: pretty; }`;
/* A chart item's chart-css block: the basis line and key, and the wrapping lines. */
const CHART_BLOCK = () => `${CHART_CSS('.fit')}\n${WRAP_CSS}`;

/* ---------- the kit: one stylesheet for cards, deltas, meters, tables, controls and page pieces ----------
   Carried by every table, hero card, animation and layout item (build-index.js keeps it in step).
   Tokens only; ported from the james-themes components (jt- classes became lib- classes). */
const KIT_CSS = `.fit { font-family: var(--body-font); color: var(--ink); }
${WRAP_CSS}
.lib-lab { font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
/* The shared card. Sizes come from variables a card frame sets; the values after the commas are the defaults. */
.lib-card { background: var(--paper); color: var(--ink); border: 1.5px solid var(--navy); border-top: 8px solid var(--card-accent, var(--blue)); border-radius: var(--radius); padding: var(--card-pad, 18px 22px 20px); min-width: 0; transition: box-shadow .15s; }
.lib-card:hover { box-shadow: 3px 3px 0 var(--shadow); }
/* A card is a size container: in a narrow column (rows of cards) its figure and small lines scale down with the card's own width, and long words wrap. A wide card keeps the frame's sizes. */
.lib-card { container-type: inline-size; overflow-wrap: anywhere; }
.lib-card * { min-width: 0; }
.lib-card :is(img, svg, canvas, table, .lib-meter, .lib-tick) { max-width: 100%; }
.lib-card .lib-card-figure { font-size: min(var(--card-figure-size, 44px), max(22px, 20cqw)); }
.lib-card .lib-card-delta { font-size: min(var(--card-delta-size, 14px), max(12px, 7cqw)); white-space: normal; }
.lib-card .lib-card-note { font-size: min(var(--card-note-size, 14px), max(12px, 7cqw)); }
.lib-card.good { --card-accent: var(--good); } .lib-card.bad { --card-accent: var(--bad); } .lib-card.neutral { --card-accent: var(--neutral); }
.lib-card.lead { background: var(--tint); border-color: var(--tint); }
.lib-card-label { font-family: var(--body-font); font-size: var(--card-label-size, 12px); font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
.lib-card-figure { font: var(--heading-weight) var(--card-figure-size, 44px)/1 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; margin: var(--card-gap, 8px) 0; }
.lib-card-figure.mono { font-family: var(--mono-font, ui-monospace, Consolas, monospace); }
.lib-card-delta { font-family: var(--body-font); font-size: var(--card-delta-size, 14px); font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
.lib-card-delta.good { color: var(--good); } .lib-card-delta.bad { color: var(--bad); } .lib-card-delta.neutral { color: var(--neutral); }
.lib-card-note { font-family: var(--body-font); font-size: var(--card-note-size, 14px); color: var(--muted); font-variant-numeric: tabular-nums; }
.lib-big { font: var(--heading-weight) 52px/1 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; margin: 8px 0; }
.lib-sub { font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums; }
.lib-said { font-size: 15px; color: var(--muted); margin: 8px 0 14px; }
.lib-foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 13px; margin-top: 12px; color: var(--muted); }
.lib-delta { font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
.lib-delta.good, .lib-good { color: var(--good); } .lib-delta.bad, .lib-bad { color: var(--bad); } .lib-delta.neutral { color: var(--neutral); }
.lib-meter { display: inline-block; vertical-align: middle; width: 130px; height: 12px; background: var(--track); margin-right: 10px; }
.lib-meter b { display: block; max-width: 100%; height: 12px; background: var(--blue); } .lib-meter b.bad { background: var(--bad); } .lib-meter b.good { background: var(--good); }
.lib-tick { position: relative; height: 18px; background: var(--track); overflow-x: clip; }   /* a value past the end of the scale stops at the track's edge, never widens the page */
.lib-tick .a { position: absolute; left: 0; top: 4px; max-width: 100%; height: 10px; background: var(--good); } .lib-tick .a.bad { background: var(--bad); }
.lib-tick .p { position: absolute; top: -4px; width: 3px; height: 26px; background: var(--navy); }
.lib-tick .l { position: absolute; top: 4px; width: 2px; height: 10px; background: var(--chart-muted); }
.lib-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 18px; }
.lib-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.lib-table th { font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); padding: 10px 12px; border-bottom: 2px solid var(--navy); text-align: right; }
.lib-table td { font-size: 15px; padding: 12px; border-bottom: 1px solid var(--rule); text-align: right; }
.lib-table .left { text-align: left; }
.lib-table tbody tr { transition: background .12s; }
.lib-table tbody tr:hover, .lib-table tr.on { background: var(--tint); }
.lib-table tr.on td:first-child { box-shadow: inset 4px 0 0 var(--blue); }
.lib-table tbody td:hover { box-shadow: inset 0 0 0 1.5px var(--navy); }
@media print { .lib-table tbody td:hover { box-shadow: none; } }
.lib-table tfoot td { font-weight: 700; border-top: 2px solid var(--navy); border-bottom: none; background: var(--tint); }
.lib-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 8px; }
.lib-btn { font: inherit; font-size: 14px; font-weight: 600; min-height: 44px; padding: 8px 18px; border-radius: var(--radius); border: 1.5px solid; cursor: pointer; transition: background .12s, color .12s; }
.lib-btn.pri { background: var(--blue); color: var(--paper); border-color: var(--blue); } .lib-btn.pri:hover { background: var(--navy); border-color: var(--navy); }
.lib-btn.sec { background: var(--paper); color: var(--blue); border-color: var(--blue); } .lib-btn.sec:hover { background: var(--tint); }
.lib-btn.solid { background: var(--on-band); color: var(--band); border-color: var(--on-band); } .lib-btn.solid:hover { background: var(--tint); border-color: var(--tint); }
.lib-btn.line { background: transparent; color: var(--on-band); border-color: var(--on-band); } .lib-btn.line:hover { background: var(--tint); color: var(--navy); }
.lib-mini { font: inherit; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; min-height: 32px; padding: 4px 10px; border-radius: var(--radius); border: 1.5px solid var(--blue); background: var(--paper); color: var(--blue); cursor: pointer; }
.lib-mini:hover { background: var(--tint); }
.lib-seg { display: inline-flex; flex-wrap: wrap; } .lib-seg button { font: inherit; font-size: 13px; font-weight: 600; min-height: 44px; padding: 6px 14px; cursor: pointer; background: var(--paper); color: var(--navy); border: 1.5px solid var(--navy); }
.lib-seg button + button { margin-left: -1.5px; } .lib-seg button[aria-pressed="true"] { background: var(--navy); color: var(--paper); }
.lib-chips { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.lib-chip { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 6px 0 14px; border: 1.5px solid currentColor; border-radius: var(--radius); font-size: 14px; font-weight: 600; }
.lib-chip button { font: inherit; font-size: 16px; width: 32px; height: 32px; border: none; background: transparent; color: inherit; cursor: pointer; border-radius: var(--radius); } .lib-chip button:hover { background: var(--tint); color: var(--navy); }
.lib-gate { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; font-size: 13px; color: var(--muted); }
.lib-gate label { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-weight: 600; color: var(--navy); }
.lib-gate input[type="range"] { width: 150px; accent-color: var(--blue); } .lib-gate output { min-width: 52px; font-weight: 700; color: var(--navy); font-variant-numeric: tabular-nums; }
.lib-panel { min-width: 0; background: var(--paper); border: 1.5px solid var(--navy); border-top: 8px solid var(--blue); border-radius: var(--radius); padding: 18px 22px; transition: box-shadow .15s; }
.lib-panel:hover { box-shadow: 3px 3px 0 var(--shadow); }
.lib-panel h2 { margin: 0; font: var(--heading-weight) 18px var(--heading-font); color: var(--navy); } .lib-panel .cap { margin: 3px 0 10px; font-size: 14px; color: var(--muted); }
.lib-panelhead { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
/* A table wears a card frame as a hero card does: its box is .lib-card.lib-card--table, its title the .lib-card-label. Every colour and size comes from the frame's variables. */
.lib-card--table { --tbl-rule: color-mix(in srgb, var(--card-ink, var(--ink)) 14%, transparent); --tbl-rule-strong: color-mix(in srgb, var(--card-ink, var(--ink)) 40%, transparent); --tbl-tint: color-mix(in srgb, var(--card-ink, var(--ink)) 7%, transparent); color: var(--card-ink, var(--ink)); padding: 16px 20px 14px; box-sizing: border-box; min-width: 0; }
.lib-card--table[data-card-frame="data-sheet"] { padding: 0 16px 6px; }
.lib-card--table[data-card-frame="exhibit"] { padding: 14px 16px 12px 40px; }
.lib-card--table[data-card-frame="exhibit"]::before { width: 26px; font-size: 11px; }
.lib-card--table > .lib-card-label, .lib-card--table[data-card-frame] > .lib-card-label { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 16px; line-height: 22px; font-weight: 700; letter-spacing: 0; text-transform: none; color: var(--card-ink, var(--navy)); }
.lib-card--table[data-card-frame="data-sheet"] > .lib-card-label { align-self: stretch; margin: 0 -16px 8px; padding: 9px 16px; box-sizing: border-box; background: var(--tint); border-bottom: 1px solid var(--chart-muted); }
.lib-card--table .cap { margin: 3px 0 10px; font-size: 13px; line-height: 18px; color: var(--card-muted, var(--muted)); }
.lib-card--table[data-card-frame="data-sheet"] .cap { margin-top: 0; }
.lib-card--table .lib-table { width: 100%; table-layout: auto; }
.lib-card--table .lib-table th { font-size: 12px; line-height: 16px; letter-spacing: .04em; white-space: normal; color: var(--card-muted, var(--muted)); padding: 6px 10px; border-bottom: 2px solid var(--tbl-rule-strong); }
.lib-card--table .lib-table td { font-size: 13.5px; line-height: 18px; white-space: nowrap; color: var(--card-ink, var(--ink)); padding: 6px 10px; border-bottom: 1px solid var(--tbl-rule); font-variant-numeric: tabular-nums; }
.lib-card--table .lib-table td.left { white-space: normal; }
.lib-card--table .lib-table tbody tr:hover, .lib-card--table .lib-table tr.on { background: var(--tbl-tint); }
.lib-card--table .lib-table tbody td:hover { box-shadow: inset 0 0 0 1.5px var(--tbl-rule-strong); }
.lib-card--table .lib-table tfoot td { font-weight: 700; border-top: 2px solid var(--tbl-rule-strong); border-bottom: none; background: var(--tbl-tint); }
.lib-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 18px; }
.lib-note { margin: 12px 0 0; padding-top: 10px; border-top: 1px solid var(--rule); font-size: 13px; line-height: 1.45; color: var(--muted); }
.lib-source { margin: 8px 0 0; font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.lib-band { background: var(--band); color: var(--on-band); padding: 26px 28px; }
.lib-band h1 { margin: 6px 0 0; font: var(--heading-weight) 28px/1.15 var(--heading-font); color: var(--on-band); } .lib-band .lib-lab { color: var(--on-band); }
.lib-rail { background: var(--menu); color: var(--on-menu); border-right: 1.5px solid var(--on-menu); padding: 26px 14px; display: flex; flex-direction: column; gap: 6px; }
.lib-rail .brand { font: var(--heading-weight) 20px var(--heading-font); padding: 0 12px 16px; }
.lib-rail a { display: block; min-height: 40px; padding: 10px 12px; border-radius: var(--radius); font-size: 15px; font-weight: 600; text-decoration: none; color: var(--on-menu); transition: background .15s, padding-left .15s; }
.lib-rail a[aria-current="page"] { background: var(--on-menu); color: var(--menu); } .lib-rail a:not([aria-current]):hover { background: var(--tint); color: var(--navy); padding-left: 20px; }
.lib-btnrow { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; }
.lib-band :focus-visible { outline-color: var(--on-band); }
html.narrow, html.narrow body { height: auto; overflow: auto; }
html.narrow .fit { width: auto; height: auto; padding: 16px; }
.lib-scroll { overflow-x: auto; } .lib-scroll .lib-table { min-width: 560px; }
@media (prefers-reduced-motion: reduce) { html:not(.forced) * { transition: none !important; animation: none !important; } }`;

const FRAME_KIT = `<style id="frame">
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }
.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 14px; }
.chart { position: relative; flex: 1; min-height: 0; }
.source { display: none; }
.fit > p.basis { margin: 0; font-size: 13px; line-height: 1.4; color: var(--muted); }
</style>`;

/* One shell for tables, hero cards, animations and layout pieces: the kit, the item's own CSS (tokens only),
   its markup between ITEM:START and ITEM:END, and its own script if it needs one. */
function kitItem(h, theme, { body, css = '', js = '', after = '', animate = false }) {
  return page(h, theme, `<style id="kit-css">\n${KIT_CSS}\n</style>\n${FRAME_KIT}\n<style id="item-css">\n${css.trim()}\n</style>`,
    `<div class="fit">\n<!-- ITEM:START -->\n${body.trim()}\n<!-- ITEM:END -->\n</div>\n${after}${js ? `<script id="item-js">\n${js.trim()}\n</script>\n` : ''}`, animate);
}

function slideItem(h, theme, sectionHtml) {
  return page(h, theme, `<style id="deck-css">\n${deckCss(theme)}\n</style>\n${FRAME_SLIDE}`,
    `<div class="fit reveal"><div class="slides">\n<!-- ITEM:START -->\n${sectionHtml.trim()}\n<!-- ITEM:END -->\n</div></div>`);
}

/* ---------- a visual's file and its generated preview (references/piece-folders.md, "A visual: one file") ---------- */
const PREVIEW_FRAME = {"chart": "html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); color: var(--ink); font-family: var(--body-font); }\n.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 36px; display: flex; flex-direction: column; gap: 10px; }\n.fit h2 { margin: 0; font: var(--heading-weight) 24px var(--heading-font); color: var(--navy); }\n.fit p { margin: 0; font-size: 15px; color: var(--muted); }\n.chart { position: relative; flex: 1; min-height: 0; }\n.source { display: none; }", "kit": "html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }\n.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 14px; }\n.chart { position: relative; flex: 1; min-height: 0; }\n.source { display: none; }\n.fit > p.basis { margin: 0; font-size: 11px; font-weight: 600; line-height: 1.5; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }", "animation": "html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }\n.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 14px; }\n.chart { position: relative; flex: 1; min-height: 0; }\n.source { display: none; }"};
const escTpl = t => String(t).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const tplBlock = (name, text) => `export const ${name} = \`\n${escTpl(String(text).replace(/^\n+|\s+$/g, ''))}\n\`;`;
const rowLine = r => ` {${Object.keys(r).map(c => `${JSON.stringify(c)}: ${JSON.stringify(r[c])}`).join(', ')}},`;
const sampleBlock = rows => {
  const keys = Object.keys(rows || {});
  if (keys.length === 1 && keys[0] === 'sample') return `export const sample = [\n${rows.sample.map(rowLine).join('\n')}\n];`;
  return `export const sample = {\n${keys.map(k => `  ${JSON.stringify(k)}: [\n${rows[k].map(rowLine).join('\n')}\n  ],`).join('\n')}\n};`;
};
/* The .visual.js text for a one-file item written as the old page (a chart, table, hero card or animation): used by the converter and by new / save. */
function visualFromHtml(text) {
  const h = readHeader(text), block = I.blockOf(text), v = I.visualParts(block);
  const css = ((text.match(/<style id="item-css">([\s\S]*?)<\/style>/) || [])[1] || '').trim();
  const js = ((text.match(/<script id="item-js">([\s\S]*?)<\/script>/) || [])[1] || '').trim();
  const body = text.slice(text.indexOf('<body')), a = body.indexOf('<div class="fit">') + 17, st = body.indexOf('<!-- ITEM:START -->'), e = body.indexOf('<!-- ITEM:END -->');
  const end = [body.indexOf('<script id="item-js">'), body.indexOf('<script id="item-engine">')].filter(x => x > e).sort((x, y) => x - y)[0] || body.length;
  const pre = body.slice(a, st).trim();
  let post = body.slice(e + 17, end).trim().replace(/<\/div>\s*$/, '').trim();
  const nm = post.match(/<!-- NOTES([\s\S]*?)-->/);
  if (nm) post = post.replace(nm[0], '').trim();
  const first = I.parse(block).children.find(c => typeof c === 'object' && !c.comment);
  const boxAttrs = first.attrs.filter(([k]) => k !== 'data-visual').map(([k, x]) => (x === null ? ` ${k}` : ` ${k}="${x}"`)).join('');
  const bas = block.match(/<p class="basis([^"]*)">/);
  const wrap = {};
  if (boxAttrs !== (h.type === 'chart' ? ' class="chart"' : '')) wrap.box = boxAttrs;
  if (pre !== (h.type === 'chart' ? `<h2>${I.CHART_TITLE}</h2>` : '')) wrap.before = pre;
  if (bas && bas[1].trim()) wrap.basisClass = bas[1].trim();
  if (post) wrap.after = post;
  const head = [`// ${h.id} ${h.name} (${h.type}), from: ${h.from}`, `// ${/^(Use for|WRITE)\b/.test(h.purpose) ? h.purpose : 'Use for ' + h.purpose}`].concat(['data', 'recipe', 'frames'].filter(k => h[k]).map(k => `// ${k}: ${h[k]}`));
  const ex = [];
  if (css) ex.push(tplBlock('css', css));
  ex.push(sampleBlock(v.rows || { sample: [] }));
  if (v.key) ex.push(tplBlock('keyHtml', v.key));
  if (v.basis && v.basis !== I.BASIS) ex.push(`export const basisLine = ${JSON.stringify(v.basis)};`);
  if (nm) ex.push(tplBlock('notesText', nm[1]));
  if (js) ex.push(tplBlock('motionJs', js));
  if (Object.keys(wrap).length) ex.push(`export const wrapHtml = {\n${Object.keys(wrap).map(k => `  ${k}: ${JSON.stringify(wrap[k])},`).join('\n')}\n};`);
  const sc = v.script.replace(/<\\\/script/g, '</script'), at = sc.search(/^export default\b/m);
  return head.join('\n') + '\n' + (at === -1 ? sc + '\n' + ex.join('\n\n') + '\n' : sc.slice(0, at).replace(/\s+$/, '') + '\n\n' + ex.join('\n\n') + '\n\n' + sc.slice(at));
}
/* The preview page of a .visual.js item: the old self-contained page (engine, tokens, kit, the item's css, script and sample rows). Written by build-index.js. */
function previewPage(it) {
  const h = it.h, pg = I.visualPage(h, it.script, it.ex), kind = h.type === 'chart' ? 'chart' : h.type === 'animation' ? 'animation' : 'kit';
  const own = `<style id="item-css">\n${pg.css}\n</style>`;
  const head = kind === 'chart' ? `<style id="frame">\n${PREVIEW_FRAME.chart}\n</style>\n<style id="chart-css">\n${CHART_BLOCK()}\n</style>\n${own}${pg.libs}`
    : `<style id="kit-css">\n${KIT_CSS}\n</style>\n<style id="frame">\n${PREVIEW_FRAME[kind]}\n</style>\n${own}`;
  const html = page(h, themeOf(), head, pg.body + (pg.js && kind !== 'chart' ? `\n<script id="item-js">\n${pg.js}\n</script>` : ''), h.type === 'animation');
  return html.replace('<!doctype html>\n', '<!doctype html>\n<!-- generated: do not edit, do not copy -->\n');
}

/* ---------- visual items: one visual script and its sample rows (design-library/support/chart-scripts.md) ---------- */
const TITLE = 'Heading: what is measured, the period';
const BASIS = 'What is measured, the period and the basis. Sample values.';
/* { "sample": [ one row a line ], "<other source>": [ ... ] } as the library writes it */
const rowsJson = rows => `{${Object.keys(rows).map(k => `${JSON.stringify(k)}: [\n${rows[k].map(r => ` {${Object.keys(r).map(c => `${JSON.stringify(c)}: ${JSON.stringify(r[c])}`).join(', ')}}`).join(',\n')}\n]`).join(', ')}}`;
/* o: { script, rows: { sample: [...] }, basis, title (chart), css, js, scripts: pinned library urls, maps: map names }.
   A chart sits under a heading; a table, hero card or animation is its own page of the kit. */
function visualItem(h, theme, o) {
  const text = o.script.replace(/<\/script/gi, '<\\/script').replace(/\s+$/, '') + '\n';
  const box = cls => `<div${cls} data-visual>\n<script type="text/x-visual">\n${text}</script>\n<script type="application/json" data-rows>${rowsJson(o.rows)}</script>\n</div>\n<p class="basis">${o.basis || BASIS}</p>`;
  if (h.type !== 'chart') return kitItem(h, theme, { body: box(''), css: o.css || '', js: o.js || '', animate: !!o.animate });
  const libs = (o.scripts || []).map(u => `\n<script src="${u}"></script>`).join('') + (o.maps || []).map(m => `\n<script src="../../support/maps/${m}.js"></script>`).join('');
  return page(h, theme, `${FRAME_BLOCK}\n<style id="chart-css">\n${CHART_BLOCK()}\n</style>\n<style id="item-css">\n${(o.css || '').trim()}\n</style>${libs}`,
    `<div class="fit">\n<h2>${o.title || TITLE}</h2>\n<!-- ITEM:START -->\n${box(' class="chart"')}\n<!-- ITEM:END -->\n</div>`);
}

/* ---------- the other types follow the same rule (chart-scripts.md 14): anything showing data is a box ---------- */
/* a box of the item's own: its script and sample rows; attrs carry data-spot and data-item when it sits in a spot */
const ownBox = (attrs, script, rows, tag = 'div') => `<${tag}${attrs} data-visual>\n<script type="text/x-visual">\n${script.replace(/<\/script/gi, '<\\/script').trim()}\n</script>\n<script type="application/json" data-rows>${JSON.stringify(rows)}</script>\n</${tag}>`;
const T_TEXT = `const file     = "sample";
const figure   = "measure_a";
const figure_2 = "group";
const format   = ",";

export default (rows, h) => h.html\`
<aside class="lib-panel"><p class="lib-lab">Label: what the note is about</p>
<p>Sentence: \${h.first(rows, figure_2)} reached \${h.format(h.first(rows, figure), format)}, and what that means.</p></aside>\`;`;
const T_PERIOD = `const file   = "sample";
const value  = "through";
const format = "text";

export default (rows, h) => h.html\`Data through \${h.format(h.first(rows, value), format)}\`;`;
const MH_CSS = `.mh { display: flex; flex-direction: column; gap: 8px; padding: 28px 32px; background: var(--band); color: var(--on-band); }
.mh h1 { margin: 0; font-family: var(--heading-font); font-weight: var(--heading-weight); font-size: 30px; line-height: 1.15; color: var(--on-band); }
.mh-desc { margin: 0; font-size: 16px; line-height: 1.45; }
.mh-meta { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 4px 0 0; font-size: 13px; line-height: 1.4; font-weight: 600; }
.mh-desc:empty, .mh-meta [data-spot]:empty { display: none; }`;
const MH_JS = `/* a spot left holding only spaces counts as empty, so the masthead closes up around it (CSS :empty does the rest) */
Array.prototype.forEach.call(document.querySelectorAll('[data-masthead] [data-spot]'), function (s) { if (!s.children.length && !s.textContent.trim()) s.textContent = ''; });`;
const SH_CSS = `.sh { display: flex; flex-direction: column; gap: 24px; }
.sh-main { display: flex; flex-direction: column; gap: 32px; }
.sh-main > [hidden] { display: none; }
.sh h1 { margin: 0; }
.sh h2 { margin: 0; font-family: var(--heading-font); font-weight: var(--heading-weight); color: var(--navy); }
.sh-foot { display: flex; gap: 16px; font-size: 13px; line-height: 1.4; color: var(--muted); }`;
/* a control's code: item:change from its root, then its own data-shows applied (as in every CL item) */
const CONTROL_JS = `(function () {
  /* data-shows: what this control shows and hides, from its own script[data-shows]. Keys are values; targets are section ids
     or text names; "rows" lists sections whose table rows (tbody tr) are matched by each row's data-value. how: 'one' or 'list'.
     A target listed nowhere is always shown; an id not on the page is skipped. Sets hidden, then fires item:layout. */
  function itemShows(root, value, how) {
    var tag = root.querySelector('script[data-shows]'), map = {}, changed = false;
    try { map = JSON.parse(tag ? tag.textContent : '{}') || {}; } catch (e) { map = {}; }
    var vals = value == null || value === '' ? [] : [].concat(value).map(String), on = {}, listed = {};
    function set(el, hide) { if (el.hidden !== hide) { el.hidden = hide; changed = true; } }
    Object.keys(map).forEach(function (k) {
      if (k === 'rows') return;
      [].concat(map[k]).forEach(function (t) { listed[t] = 1; if (vals.indexOf(k) !== -1 || (how === 'list' && !vals.length)) on[t] = 1; });
    });
    Object.keys(listed).forEach(function (t) { var el = document.getElementById(t); if (el) set(el, !on[t]); });
    [].concat(map.rows || []).forEach(function (t) {
      var el = document.getElementById(t);
      if (el) Array.prototype.forEach.call(el.querySelectorAll('tbody tr'), function (tr) { var v = tr.getAttribute('data-value'); set(tr, !(v == null || !vals.length || vals.indexOf(v) !== -1)); });
    });
    if (changed) {
      root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
      if (window.ItemHost && window.ItemHost.resize) window.ItemHost.resize();
    }
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-control="buttons"]:not([data-ready])'), function (root) {
    root.setAttribute('data-ready', '');
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (b && root.contains(b)) root.dispatchEvent(new CustomEvent('item:change', { bubbles: true, detail: { id: root.getAttribute('data-name'), value: b.getAttribute('data-value') } }));
    });
    root.addEventListener('item:change', function (e) { itemShows(root, e.detail.value, 'one'); });
    itemShows(root, null, 'one');
  });
})();`;

/* The CSV button of a table: the table is drawn by the runtime, so the buttons are bound after every draw (item:draw), once each. */
const CSV_JS = `/* CSV of the rows as shown: every button[data-csv] downloads the table in its panel. The table is drawn by the runtime,
   so the buttons are bound after every draw (item:draw), once each. */
(function () {
  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll('button[data-csv]'), function (b) {
      if (b._csv) return;
      b._csv = true;
      b.addEventListener('click', function () {
        var t = b.closest('.lib-panel').querySelector('table'), cell = function (s) { s = s.trim(); return /[",\\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        var text = Array.prototype.map.call(t.rows, function (r) { return Array.prototype.map.call(r.cells, function (c) { return cell(c.innerText); }).join(','); }).join('\\n');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['\\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
        a.download = 'table.csv'; document.body.appendChild(a); a.click(); a.remove();
      });
    });
  }
  bind();
  window.addEventListener('item:draw', bind);
})();`;

/* What `new` writes: the library's plain starting scripts, on made-up sample rows (design-library/support/chart-scripts.md, sections 5 and 6). */
const T_CHART = `const file   = "sample";
const label  = "group";
const value  = ["measure_a"];
const format = ",";

export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  series: value.map(c => ({
    type: "bar", name: h.title(c), barMaxWidth: 64,
    label: { show: true, position: "top", formatter: h.fmt(format) },
    data: rows.map(r => r[c]),
  })),
});`;
const T_TABLE = `const file   = "sample";
const label  = "group";
const value  = ["measure_a", "measure_b"];
const format = ",";

export default (rows, h) => h.html\`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>Heading: what the table shows</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">Caption: the measure and the period</p>
<table class="lib-table">
<thead><tr><th class="left">\${h.title(label)}</th>\${value.map(c => h.html\`<th>\${h.title(c)}</th>\`)}</tr></thead>
<tbody>\${rows.map(r => h.html\`<tr><td class="left">\${r[label]}</td>\${value.map(c => h.html\`<td>\${h.format(r[c], format)}</td>\`)}</tr>\`)}</tbody>
</table>
</div>\`;`;
const T_HERO = `const file   = "sample";
const label  = "group";
const value  = "measure_a";
const note   = "note";      // null: no note line
const status = null;        // a column holding good, bad or neutral
const format = "$short";

export default (rows, h) => h.html\`
<div class="lib-cards">\${rows.map(r => h.html\`
  <div class="lib-card \${status ? r[status] : ""}">
    <div class="lib-card-label">\${r[label]}</div>
    <div class="lib-card-figure">\${h.format(r[value], format)}</div>
    \${note ? h.html\`<div class="lib-card-note">\${r[note]}</div>\` : ""}
  </div>\`)}
</div>\`;`;
const T_ANIM = `const file   = "sample";
const label  = "group";
const value  = "measure_a";
const plan   = "measure_b";
const format = ",";

export default (rows, h) => {
  const top = Math.max(...rows.flatMap(r => [r[value], r[plan]]), 1);
  return h.html\`
<div class="lib-cards">\${rows.map(r => h.html\`
  <div class="lib-card good">
    <div class="lib-lab">\${r[label]}</div>
    <div class="lib-big"><span data-tick-up="\${r[value]}">\${h.format(r[value], format)}</span></div>
    <div class="lib-tick"><div class="a grow" style="width: \${(100 * r[value] / top).toFixed(1)}%;"></div><div class="p" style="left: \${(100 * r[plan] / top).toFixed(1)}%;"></div></div>
  </div>\`)}
</div>\`;
};`;
const FREE_HEAD = `const file   = "sample";
const label  = "group";
const value  = "measure_a";
const format = "short";

/* Returns a draw function: (el) empties nothing (el is fresh) and draws into el; called again on every theme change, resize
   and data change. Colours and fonts come only from h.theme (t.series, t.ink, t.muted, t.rule, t.chartGrid, t.bodyFont ...). */`;
const FREEFORM = {
  svg: { library: 'SVG', body: `export default (rows, h) => (el) => {
  const NS = "http://www.w3.org/2000/svg", t = h.theme, W = el.clientWidth, H = el.clientHeight, top = 30, bottom = 30;
  const list = rows.filter(r => typeof r[value] === "number");
  if (!W || !H || !list.length) return;
  const make = (tag, at, parent) => { const n = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => n.setAttribute(k, v)); parent.appendChild(n); return n; };
  const max = Math.max(...list.map(r => r[value]), 1), step = W / list.length, bar = Math.min(64, step * 0.6);
  const svg = make("svg", { width: W, height: H }, el);
  make("line", { x1: 0, x2: W, y1: H - bottom, y2: H - bottom, stroke: t.rule }, svg);
  list.forEach((r, i) => {
    const ht = (H - top - bottom) * Math.max(0, r[value]) / max, x = i * step + (step - bar) / 2, y = H - bottom - ht;
    make("rect", { x, y, width: bar, height: ht, fill: t.series[0] }, svg);
    make("text", { x: x + bar / 2, y: y - 8, "text-anchor": "middle", fill: t.ink, "font-size": 15, "font-weight": 600, "font-family": t.bodyFont }, svg).textContent = h.format(r[value], format);
    make("text", { x: x + bar / 2, y: H - 9, "text-anchor": "middle", fill: t.muted, "font-size": 14, "font-family": t.bodyFont }, svg).textContent = r[label];
  });
};` },
  d3: { library: 'D3', body: `export default (rows, h) => (el) => {
  const t = h.theme, W = el.clientWidth, H = el.clientHeight, m = { top: 30, right: 8, bottom: 30, left: 8 };
  const list = rows.filter(r => typeof r[value] === "number");
  if (!W || !H || !list.length) return;
  const svg = d3.select(el).append("svg").attr("width", W).attr("height", H).attr("font-family", t.bodyFont);
  const x = d3.scaleBand().domain(list.map(r => r[label])).range([m.left, W - m.right]).padding(0.4);
  const y = d3.scaleLinear().domain([0, d3.max(list, r => r[value]) || 1]).range([H - m.bottom, m.top]);
  svg.selectAll("rect").data(list).join("rect").attr("x", r => x(r[label])).attr("width", x.bandwidth())
    .attr("y", r => y(Math.max(0, r[value]))).attr("height", r => y(0) - y(Math.max(0, r[value]))).attr("fill", t.series[0]);
  svg.selectAll("text.v").data(list).join("text").attr("class", "v").attr("x", r => x(r[label]) + x.bandwidth() / 2)
    .attr("y", r => y(Math.max(0, r[value])) - 8).attr("text-anchor", "middle").attr("fill", t.ink).attr("font-size", 15).attr("font-weight", 600)
    .text(r => h.format(r[value], format));
  const ax = svg.append("g").attr("transform", \`translate(0,\${H - m.bottom})\`).call(d3.axisBottom(x).tickSize(0).tickPadding(10)).attr("font-family", t.bodyFont);
  ax.select(".domain").attr("stroke", t.rule);
  ax.selectAll("text").attr("fill", t.muted).attr("font-size", 14);
};` },
  chartjs: { library: 'Chart.js', body: `export default (rows, h) => (el) => {
  const t = h.theme, list = rows.filter(r => typeof r[value] === "number");
  if (!list.length) return;
  const canvas = document.createElement("canvas"), font = { family: t.bodyFont, size: 14 };
  el.appendChild(canvas);
  new Chart(canvas, {
    type: "bar",
    data: { labels: list.map(r => r[label]), datasets: [{ label: h.title(value), data: list.map(r => r[value]), backgroundColor: t.series[0], maxBarThickness: 64 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false, layout: { padding: { top: 8 } },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => h.format(c.parsed.y, format) } } },
      scales: { x: { grid: { display: false }, border: { color: t.rule }, ticks: { color: t.muted, font } },
        y: { grid: { color: t.chartGrid }, border: { display: false }, ticks: { color: t.muted, font, callback: v => h.format(v, format) } } } }
  });
};` },
  plotly: { library: 'Plotly', body: `export default (rows, h) => (el) => {
  const t = h.theme, list = rows.filter(r => typeof r[value] === "number");
  if (!list.length || !el.clientWidth) return;
  Plotly.newPlot(el, [{ type: "bar", x: list.map(r => r[label]), y: list.map(r => r[value]), marker: { color: t.series[0] },
    text: list.map(r => h.format(r[value], format)), textposition: "outside", cliponaxis: false, hovertemplate: "%{x}: %{text}<extra></extra>" }], {
    width: el.clientWidth, height: el.clientHeight, margin: { l: 44, r: 8, t: 28, b: 36 }, paper_bgcolor: "transparent", plot_bgcolor: "transparent", bargap: 0.4,
    font: { family: t.bodyFont, color: t.ink, size: 14 }, xaxis: { linecolor: t.rule, tickfont: { color: t.muted } },
    yaxis: { gridcolor: t.chartGrid, zeroline: false, tickfont: { color: t.muted } }
  }, { displayModeBar: false });
};` },
  vegalite: { library: 'Vega-Lite', body: `export default (rows, h) => (el) => {
  const t = h.theme, list = rows.filter(r => typeof r[value] === "number");
  if (!list.length) return;
  vegaEmbed(el, {
    width: "container", height: "container", autosize: { type: "fit", contains: "padding" }, background: "transparent", data: { values: list },
    layer: [{ mark: { type: "bar", color: t.series[0], width: { band: 0.6 } } }, { mark: { type: "text", dy: -10, color: t.ink, fontSize: 15, fontWeight: 600 }, encoding: { text: { field: value, type: "quantitative", format: "~s" } } }],
    encoding: { x: { field: label, type: "nominal", sort: null, axis: { title: null, labelAngle: 0 } }, y: { field: value, type: "quantitative", axis: { title: null, format: "~s" } } },
    config: { font: t.bodyFont, view: { stroke: null }, axis: { labelColor: t.muted, labelFontSize: 14, gridColor: t.chartGrid, domainColor: t.rule, tickColor: t.rule } }
  }, { actions: false, renderer: "svg" });
};` }
};
const freeKey = s => ({ '': 'svg', none: 'svg', svg: 'svg', d3: 'd3', chartjs: 'chartjs', chart: 'chartjs', plotly: 'plotly', vegalite: 'vegalite', vega: 'vegalite' })[String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')];


/* What a project's page carries once to draw copied items: written to host.css by build-index.js. */
const HOST_CSS = () => `/* host.css: the styles a page needs for copied design-library items. Written by build-index.js; do not edit.
   Copy it once into the page, with the theme tokens (node support/item.js theme <id>) and host-runtime.js. */
[data-item] { display: flex; flex-direction: column; gap: 10px; min-width: 0; min-height: 0; }
[data-masthead] [data-spot="period"][data-item], [data-masthead] span[data-item], [data-masthead] dd[data-item] { display: inline; }   /* a masthead's small inline box (the period): its text and any dot before it on one line */
[data-item][data-item] .chart[data-echart] { min-height: var(--chart-min, 220px); }   /* outranks an item's own "min-height: 0", written for its fixed library frame */
[data-item^="AN-"] { position: relative; }
.item-replay { position: absolute; top: 6px; right: 6px; z-index: 2; font: 600 12px var(--body-font); padding: 4px 10px; cursor: pointer; color: var(--navy); background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); }
html.is-export .item-replay { display: none; } @media print { .item-replay { display: none; } }
[data-item] .chart[data-echart] { position: relative; flex: 1 1 auto; height: var(--chart-height, 340px); min-height: 0; min-width: 0; }
[data-item] .chart[data-visual] { position: relative; flex: 1 1 auto; height: var(--chart-height, 340px); min-height: var(--chart-min, 220px); min-width: 0; }   /* a visual script's chart or drawing fills the box; a table or hero card box (no chart class) takes its own height */
[data-visual] > .visual-failed { padding: 12px; font-size: 14px; color: var(--bad); border: 1.5px dashed var(--bad); border-radius: var(--radius); }
${CHART_CSS('[data-item]')}
${KIT_CSS.split('\n').filter(l => !/^(\.fit\b|html\.narrow)/.test(l)).join('\n')}
`;

function themeItem(h, theme, fonts = '') {
  const sw = Object.keys(theme.css).filter(k => !/font|weight|radius/.test(k))
    .map(k => `<div class="sw"><i style="background: var(${k})"></i><span>${k}</span></div>`).join('\n');
  const option = { xAxis: { type: 'category', data: ['A', 'B', 'C', 'D', 'E', 'F'] }, yAxis: { type: 'value', show: false },
    series: theme.series.map((t, i) => ({ type: 'bar', name: t, data: [3, 5, 4, 6, 5, 7].map(v => v + i) })) };
  return page(h, theme, `${fonts ? `<style id="theme-fonts">\n${fonts}\n</style>\n` : ''}${FRAME_BLOCK}\n<style id="theme-page">
.sw { display: inline-flex; align-items: center; gap: 6px; margin: 0 14px 6px 0; font-size: 13px; color: var(--muted); }
.sw i { width: 22px; height: 22px; border: 1px solid var(--rule); display: inline-block; }
</style>`,
  `<div class="fit">\n<h2>Theme ${h.name}: headings in the heading font</h2>\n<p>Body text in the body font. Swatches are the tokens; bars are the series order.</p>\n<div>${sw}</div>\n` +
  `<div class="chart" data-echart>\n<script type="application/json">\n${JSON.stringify(option)}\n</script>\n</div>\n</div>\n` +
  `<!-- THEME: the tokens. css: CSS variables every item uses; series: the chart colours, in order, as token names -->\n<script type="application/json" id="theme">\n${JSON.stringify(theme, null, 1)}\n</script>`);
}

/* ---------- neutral sample data and wording ---------- */
const PERIOD = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(\s*'?\d{2,4})?$|^\d{4}[-/]\d{1,2}$|^q[1-4]\s*'?\d{2,4}$|^\d{4}\s*q[1-4]$|^\d{4}$/i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Keep the chart's shape (kind, highlight, series count) but at most 6 points, with made-up round
   values and neutral labels, and no figure from the project anywhere in it. */
function neutralChart(o) {
  const cats = [].concat(o.xAxis || [], o.yAxis || []).find(a => a && a.type === 'category' && Array.isArray(a.data));
  const series = [].concat(o.series || []);
  let keep = null;
  if (cats && cats.data.length > 6) {
    let hi = 0;
    series.forEach(s => (s.data || []).forEach((d, i) => { if (d && typeof d === 'object' && d.itemStyle && /--blue/.test(String(d.itemStyle.color))) hi = i; }));
    const start = Math.max(0, Math.min(hi - 3, cats.data.length - 6));
    keep = [start, start + 6];
  }
  if (cats) {
    const time = cats.data.filter(c => PERIOD.test(String(c))).length >= cats.data.length / 2;
    const n = keep ? 6 : cats.data.length;
    cats.data = Array.from({ length: n }, (_, i) => time ? MONTHS[i % 12] : `Group ${String.fromCharCode(65 + i)}`);
  }
  let max = 0;
  const num = v => typeof v === 'number' && isFinite(v);
  const scan = v => { if (num(v)) max = Math.max(max, Math.abs(v)); else if (Array.isArray(v)) v.forEach(scan); else if (v && typeof v === 'object' && 'value' in v) scan(v.value); };
  series.forEach(s => (s.data || []).forEach(scan));
  const f = max ? 100 / max : 1;
  const sc = v => num(v) ? Math.round(v * f / 5) * 5 : v;
  const scaleVal = v => Array.isArray(v) ? v.map(x => (num(x) ? sc(x) : PERIOD.test(String(x)) || typeof x !== 'string' ? x : 'Group')) : sc(v);
  series.forEach(s => {
    if (Array.isArray(s.data)) {
      const pairs = s.data.some(d => Array.isArray(d) || (d && typeof d === 'object' && Array.isArray(d.value)));   // [x, y] points are not per category
      if (keep && s.type !== 'heatmap' && !pairs) s.data = s.data.slice(keep[0], keep[1]);
      s.data = s.data.map(d => (d && typeof d === 'object' && !Array.isArray(d)) ? Object.assign(d, { value: scaleVal(d.value) }) : scaleVal(d));
    }
    if (s.name) s.name = `Series ${series.indexOf(s) + 1}`;
  });
  [].concat(o.xAxis || [], o.yAxis || []).forEach(a => { if (a && a.type === 'value') { ['min', 'max', 'interval'].forEach(k => { if (num(a[k])) a[k] = k === 'interval' ? 25 : sc(a[k]); }); } });
  // any text with a digit or a project word in a label: back to the plain value
  const walk = (x, key) => {
    if (Array.isArray(x)) return x.forEach(v => walk(v, key));
    if (!x || typeof x !== 'object') return;
    Object.keys(x).forEach(k => {
      const v = x[k];
      // a formatter holding the project's text or a number becomes a format form the runtime reads ({c:short}: 1.8K, 7M)
      if (k === 'formatter' && typeof v === 'string' && !/^\$?\{(?:[a-z@\[\]0-9]+|c:short|c:comma|value:short|value:comma)\}[%KMB]?$/.test(v)) x[k] = /%/.test(v) ? '{c}%' : /\$/.test(v) ? '${c:short}' : '{c:short}';
      else if ((k === 'xAxis' || k === 'yAxis') && num(v) && key === 'markLine') x[k] = sc(v);
      else walk(v, k === 'markLine' ? 'markLine' : key);
    });
  };
  walk(o, '');
  // one series with one highlighted point: a made-up, readable shape (the point at 100, the rest 35 to 60), not the project's proportions
  const one = series.length === 1 && ['bar', 'line'].includes(series[0].type) && Array.isArray(series[0].data) && series[0].data.length <= 6 ? series[0] : null;
  const hiAt = one ? one.data.findIndex(d => d && typeof d === 'object' && d.itemStyle && /--blue/.test(String(d.itemStyle.color))) : -1;
  if (one && hiAt !== -1) {
    const P = [40, 55, 35, 60, 50, 45];
    one.data = one.data.map((d, i) => { const v = i === hiAt ? 100 : P[i]; return d && typeof d === 'object' && !Array.isArray(d) ? Object.assign(d, { value: v }) : v; });
    if (one.markLine && Array.isArray(one.markLine.data)) one.markLine.data.forEach(d => { if (d && num(d.yAxis)) d.yAxis = 45; if (d && num(d.xAxis)) d.xAxis = 45; });
    [].concat(o.xAxis || [], o.yAxis || []).forEach(a => { if (a && a.type === 'value') { delete a.min; if (num(a.max)) a.max = 100; } });
  }
  // what a project leaves in a chart besides its data: titles and axis names (its words), fixed colours and fonts, axis ranges
  if (o.title) { const ts = [].concat(o.title); if (ts.length > 1) ts.forEach((t, i) => { if (t) t.text = `Panel ${String.fromCharCode(65 + i)}`; }); else delete o.title; }
  [].concat(o.xAxis || [], o.yAxis || []).forEach(a => {
    if (!a) return;
    if (a.name) a.name = a.type === 'value' ? 'Value' : '';
    if (a.type === 'value' && a.show !== false) { delete a.min; delete a.max; delete a.interval; }
  });
  const strip = x => {
    if (Array.isArray(x)) return x.forEach(strip);
    if (!x || typeof x !== 'object') return;
    Object.keys(x).forEach(k => {
      const v = x[k];
      if (typeof v === 'string' && (/^#[0-9a-f]{3,8}$/i.test(v) || /^(rgba?|hsla?)\(/i.test(v) || (k === 'fontFamily' && !/var\(--/.test(v)))) delete x[k];   // the theme colours it
      else strip(v);
    });
  };
  strip(o);
  return o;
}

/* ---------- what the preview shows, in words: the librarian writes the purpose from this and never opens the item ---------- */
function describeChart(o) {
  if (!o) return 'no chart';
  const series = [].concat(o.series || []).filter(s => s && !s.silent && !/^_/.test(s.name || ''));
  const axes = [].concat(o.xAxis || []), yAxes = [].concat(o.yAxis || []);
  const cat = axes.concat(yAxes).find(a => a && a.type === 'category' && Array.isArray(a.data));
  const horizontal = !!yAxes.find(a => a && a.type === 'category');
  const kinds = [...new Set(series.map(s => s.type))];
  const word = { bar: horizontal ? 'horizontal bars' : 'columns', line: 'a line', scatter: 'dots', pie: 'a pie', heatmap: 'a heat grid', funnel: 'a funnel', gauge: 'a gauge' };
  let t = kinds.map(k => (k === 'line' && series.filter(s => s.type === 'line').length > 1 ? 'lines' : word[k] || k)).join(' with ');
  if (series.some(s => s.stack)) t = 'stacked ' + t;
  if (cat) t += ` over ${cat.data.length} ${cat.data.filter(c => PERIOD.test(String(c))).length >= cat.data.length / 2 ? 'months' : 'groups'}`;
  if (series.length > 1) t += `, ${series.length} series${o.legend ? ' with a legend' : ''}`;
  if (yAxes.filter(a => a && a.type === 'value').length > 1) t += ', two value axes';
  const hi = [];
  series.forEach(s => (s.data || []).forEach((d, i) => { if (d && typeof d === 'object' && d.itemStyle && /--(blue|orange|bad|good)/.test(String(d.itemStyle.color))) hi.push(cat ? cat.data[i] : `point ${i + 1}`); }));
  t += hi.length ? `; highlighted: ${[...new Set(hi)].join(', ')} (the rest muted)` : '; no single mark highlighted';
  if (series.some(s => s.markLine)) t += '; a reference line';
  if (series.some(s => s.endLabel && s.endLabel.show)) t += '; end label on the line';
  else if (series.some(s => s.label && s.label.show)) t += '; value labels on the marks';
  return t;
}
function describeSlide(html, group, option, layout) {
  const n = re => (html.match(re) || []).length;
  const parts = [`slide, group ${group}${layout ? `, layout "${layout}"` : ''}`];
  const bits = [];
  if (/class="kicker"/.test(html)) bits.push('a kicker');
  if (/<h[12]\b/.test(html)) bits.push('a headline');
  if (option) bits.push(`a chart (${describeChart(option)})`);
  if (/<table/.test(html)) bits.push(`a table of ${n(/<tr\b/g) - 1} rows`);
  if (n(/<li\b/g)) bits.push(`${n(/<li\b/g)} bullets`);
  if (/stat-value/.test(html)) bits.push(`${n(/stat-value/g)} big numbers`);
  if (/class="commentary/.test(html)) bits.push('a commentary panel');
  if (/class="callout/.test(html) || /<blockquote/.test(html)) bits.push('a callout');
  if (/class="footnote"/.test(html)) bits.push('a footnote');
  parts.push('holds ' + bits.join(', '));
  parts.push('not copied: every sentence (placeholders say what goes there), the real values and labels, the speaker notes');
  return parts;
}

/* Every visible sentence in a slide becomes a placeholder that says what belongs there. */
function neutralHtml(html) {
  const say = { h1: 'Headline: the answer as a sentence', h2: 'Headline: the point as a sentence, with its number', h3: 'Label',
    li: 'Bullet: what to look at, with its number, and what it means', td: 'Cell', th: 'Column', cite: 'Source', blockquote: 'The one sentence the room should hear.' };
  return html
    .replace(/<script type="application\/json">([\s\S]*?)<\/script>/g, (all, j) => {
      try { return `<script type="application/json">\n${JSON.stringify(neutralChart(JSON.parse(j)), null, 1)}\n</script>`; } catch (e) { return all; }
    })
    .replace(/<(h1|h2|h3|li|td|th|cite)\b([^>]*)>([\s\S]*?)<\/\1>/g, (all, t, a, inner) => /<(div|ul|p|span)\b/.test(inner) ? all : `<${t}${a}>${say[t]}</${t}>`)
    .replace(/<p\b([^>]*)>([^<]*)<\/p>/g, (all, a, txt) => {
      if (!txt.trim()) return all;
      if (/stat-value|row-key/.test(a)) return `<p${a}>${/%/.test(txt) ? '00%' : /\$/.test(txt) ? '$00' : '00'}</p>`;
      if (/kicker/.test(a)) return `<p${a}>Section</p>`;
      return `<p${a}>Supporting sentence: one fact, with its number.</p>`;
    })
    .replace(/<div class="footnote">[\s\S]*?<\/div>/, '<div class="footnote">What is measured, the period, the source.</div>')
    .replace(/<aside class="notes">[\s\S]*?<\/aside>/g, '')
    .replace(/ data-(section|desc|layout|component)="[^"]*"/g, '');
}

/* ---------- boxes in a saved slide (chart-scripts.md 14.2) ----------
   Every visual box (data-visual) or empty deck spot (data-visual-file) on the slide becomes the library box of the item it names
   (its own data-item, else its holder's): that item's script on file "sample" and its sample rows, carrying the spot. The
   project's rows give only the words to record (denylist). Gives { html, ids, words, missing }. */
function libBox(id, spot) {
  const it = I.get(id), v = I.visualParts(I.blockOf(it.text));
  return `<div${it.h.type === 'chart' ? ' class="chart"' : ''}${spot ? ` data-spot="${spot}"` : ''} data-item="${id}" data-visual>\n<script type="text/x-visual">\n${v.script.replace(/<\/script/gi, '<\\/script')}</script>\n<script type="application/json" data-rows>${JSON.stringify(v.rows)}</script>\n</div>`;
}
function libraryBoxes(html) {
  const tree = I.parse(html), ids = [], words = [], missing = [], swaps = [];
  const go = (n, chain) => {
    if (typeof n !== 'object' || n.comment) return;
    const all = chain.concat(n);
    if (n.tag !== '#root' && (I.attr(n, 'data-visual') !== null || I.attr(n, 'data-visual-file') !== null)) {
      const id = all.slice().reverse().map(x => I.attr(x, 'data-item')).find(Boolean);
      const at = all.map((x, i) => (x.tag !== '#root' && x.tag !== 'section' && I.attr(x, 'data-spot') !== null ? i : -1)).filter(i => i !== -1).pop();
      const k = at === undefined ? all.length - 1 : at;
      I.walk(n, x => { if (x.tag === 'script' && I.attr(x, 'data-rows') !== null) { try { JSON.stringify(JSON.parse(x.raw)).replace(/"([^"]{3,40})"/g, (m, s) => { if (/[a-z]/i.test(s) && !/^[a-z_]+$/.test(s)) words.push(s); return m; }); } catch (e) { /* no rows */ } } });
      let ok = false;
      try { ok = !!id && I.isVisual(I.blockOf(I.get(id).text)); } catch (e) { ok = false; }
      if (!ok) missing.push(id || 'no data-item');
      else { ids.push(id); swaps.push({ parent: all[k - 1], node: all[k], html: libBox(id, I.attr(all[k], 'data-spot')) }); }
      return;
    }
    (n.children || []).forEach(c => go(c, all));
  };
  go(tree, []);
  swaps.forEach(s => { const i = s.parent.children.indexOf(s.node); if (i !== -1) s.parent.children[i] = I.parse(s.html).children.find(c => typeof c === 'object'); });
  return { html: I.serialize(tree), ids, words, missing };
}

/* ---------- made-up sample rows ---------- */
/* The sample a new item or a saved visual shows: round values, no dates, 4 to 6 points. */
function sample(time) {
  const labels = time ? MONTHS.slice(0, 6) : ['Group A', 'Group B', 'Group C', 'Group D'];
  const vals = time ? [40, 55, 35, 70, 50, 60] : [60, 45, 80, 35];
  return { labels, vals };
}
/* Static chart JSON (old form; a slide's chart is now a box, libBox): kept for the module's users. */
const slideBar = (labels, vals) => ({ xAxis: { type: 'category', data: labels }, yAxis: { type: 'value' },
  series: [{ type: 'bar', name: 'Value', barMaxWidth: 64, label: { show: true, position: 'top' }, data: vals }] });
const LETTERS = 'ABCDEFGHIJKL';
const BASE = [60, 45, 80, 35, 55];
const ROWS = BASE.length;

/* ---------- a visual script from a project, made a library item ---------- */
const CONST_LINE = /^(\s*const\s+([A-Za-z_$][\w$]*)\s*=\s*)("(?:[^"\\]|\\.)*"|\[[^\]]*\]|-?\d[\d.eE+-]*|null)(\s*;?)(\s*\/\/.*)?$/;
const TEXT_SLOT = /^(label|group|category|series|name|status|note|column|row|lane|second-group)/;
const FIGURE_SLOT = /^(target|reference|line|plan-line)/;
let LIBWORDS = null;
const wordsOf = s => String(s).toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || [];
/* the words the library's own visual scripts use (code, kit classes, placeholders), plus ECharts' option names. A word typed
   in a saved script outside it came from the project. */
const libWords = () => LIBWORDS || (LIBWORDS = new Set([...echartsWords()].concat(
  I.items().filter(i => I.isVisual(I.blockOf(i.text))).flatMap(i => wordsOf(I.visualParts(I.blockOf(i.text)).script)),
  [T_CHART, T_TABLE, T_HERO, T_ANIM, FREE_HEAD].concat(Object.values(FREEFORM).map(f => f.body)).flatMap(wordsOf),
  wordsOf('const let var return function export default if else for while new this true false null undefined typeof Math Object Array String Number Date JSON map filter reduce forEach find some every includes slice sort indexOf join split push keys values entries flat flatMap max min abs round floor ceil toFixed length style width height'))));
/* The data note of a script's header: the `// data:` line when it has one, else guessed from the consts. */
function noteOf(hd) {
  if (hd.data) return hd.data;
  return Object.keys(hd.columns).map(k => {
    const v = hd.columns[k], name = k.replace(/_/g, '-');
    const kind = FIGURE_SLOT.test(name) ? 'figure' : TEXT_SLOT.test(name) ? 'text' : 'number';
    return `${name} (${kind}, ${Array.isArray(v) ? 'one or more' : v == null ? 'optional' : 'one'})`;
  }).join('; ');
}
/* The words a reader sees as names, written into the script as plain text, never come from the project: each typed series
   name becomes Series A, B ..., each typed axis name (a name: with nameLocation, nameGap or nameTextStyle after it on its
   line) Axis A, B ..., each typed title text: and HTML heading Heading A, B .... Names worked out from the columns
   (h.title(value)) stay. An empty name, or one starting with _ (a hidden series), stays too. */
function neutralNames(body) {
  const n = { Series: 0, Axis: 0, Heading: 0 }, next = p => `${p} ${LETTERS[n[p]++ % 12]}`;
  const STR = String.raw`("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|` + '`[^`$\\n]*`)';
  const typed = s => s.length > 2 && s[1] !== '_';
  return body
    .replace(new RegExp(String.raw`(\bname\s*:\s*)` + STR + String.raw`(?=([^\n]*))`, 'g'), (all, k, s, rest) =>
      (typed(s) ? `${k}"${next(/^\s*,?[^\n]*\bname(Location|Gap|TextStyle)\b/.test(rest) ? 'Axis' : 'Series')}"` : all))
    .replace(new RegExp(String.raw`(\btext\s*:\s*)` + STR, 'g'), (all, k, s) => (typed(s) ? `${k}"${next('Heading')}"` : all))
    .replace(/(<h[1-6]\b[^>]*>)([^<$]*[A-Za-z][^<$]*)(<\/h[1-6]>)/g, (all, a, t, b) => `${a}${next('Heading')}${b}`);
}

/* A project's .visual.js as a library item: its header on role-named sample columns and made-up rows, the project's own words kept out.
   Gives { script, rows, note, recipe, scripts, maps, words, typed, originals } or throws. */
function libraryForm(text) {
  const CORE = I.CORE, hd = CORE.header(text);
  if (hd.problems.length) throw new Error(`the script's header has problems: ${hd.problems.join('; ')}`);
  if (hd.file === null) throw new Error('the script has no const file in its header');
  const note = noteOf(hd), slots = I.parseNote(note);
  if (!slots || slots.some(s => s.bad)) throw new Error(`cannot read the data note "${note}"`);
  const kindOf = k => (slots.find(s => s.name && s.name.replace(/-/g, '_') === k) || {}).kind || (TEXT_SLOT.test(k.replace(/_/g, '-')) ? 'text' : 'number');
  const formatOf = k => hd.formats[`${k}_format`] || hd.formats.format || ',';
  // each real column gets a role name: group, group_b ... for text, measure_a, measure_b ... for numbers
  const rename = {}, cols = [];
  let nt = 0, nn = 0;
  Object.keys(hd.columns).forEach(k => [].concat(hd.columns[k] == null ? [] : hd.columns[k]).forEach(orig => {
    if (rename[orig]) return;
    const kind = kindOf(k);
    const to = kind === 'text' ? (/^(status|note)$/.test(k) ? k : ['group', 'group_b', 'group_c', 'group_d'][nt++] || `group_${nt}`) : `measure_${LETTERS[nn++ % 12].toLowerCase()}`;
    rename[orig] = to; cols.push({ slot: k, orig, to, kind });
  }));
  const rows = Array.from({ length: ROWS }, (_, i) => {
    const r = {};
    cols.forEach(c => {
      if (c.kind === 'text') r[c.to] = c.to === 'status' ? ['good', 'bad', 'neutral', 'good', 'neutral'][i] : c.to === 'group' ? `Group ${LETTERS[i]}` : `${c.to === 'note' ? 'Note' : 'Type'} ${LETTERS[i]}`;
      else {
        const k = cols.filter(x => x.kind === 'number').indexOf(c), spec = formatOf(c.slot), v = Math.max(5, Math.round(BASE[i] * (1 - 0.2 * k) / 5) * 5);
        r[c.to] = /%/.test(spec) ? v / 1000 : /\$/.test(spec) ? v * 1000 : v;
      }
    });
    return r;
  });
  // the header on the sample, the body as written (its quoted column names renamed)
  const lines = text.split('\n'), head = [];
  lines.slice(0, hd.lines).forEach(line => {
    if (/^\/\/ (own\b|[A-Z]{2}-\d+ |data:|recipe:|loads:|maps:|MANUAL:)/.test(line)) return;
    const m = CONST_LINE.exec(line);
    if (!m) return head.push(line);
    const name = m[2], lit = v => (Array.isArray(v) ? `[${v.map(x => JSON.stringify(x)).join(', ')}]` : JSON.stringify(v));
    let val;
    if (name === 'file') val = 'sample';
    else if (/_file$/.test(name)) val = name.slice(0, -5) || 'sample_b';
    else if (name in hd.columns) { const v = hd.columns[name]; val = v == null ? null : Array.isArray(v) ? v.map(c => rename[c]) : rename[v]; }
    else return head.push(line);
    const comment = m[5] && !/^\s*\/\/\s*MANUAL/.test(m[5]) ? m[5] : '';
    head.push(`${m[1]}${lit(val)};${comment}`);
  });
  let body = lines.slice(hd.lines).join('\n');
  Object.keys(rename).forEach(orig => { body = body.split(`"${orig}"`).join(`"${rename[orig]}"`).split(`'${orig}'`).join(`'${rename[orig]}'`); });
  body = neutralNames(body);
  const script = head.join('\n').replace(/^\s+/, '') + '\n' + body.replace(/^\s*\n/, '\n');
  const rowsBy = { sample: rows };
  hd.files.filter(f => f !== hd.file).forEach(f => { const k = Object.keys(hd.consts).find(n => /_file$/.test(n) && hd.consts[n] === f); if (k) rowsBy[k.slice(0, -5) || 'sample_b'] = rows; });
  // words typed in the script that the library never uses: in its strings (shown text) and its comments; the project's
  const seen = libWords(), outside = list => [...new Set(list.flatMap(wordsOf))].filter(w => !seen.has(w));
  const typed = outside(CORE.stringsOf(body, 1).map(s => s.text)), comments = outside(body.match(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g) || []).filter(w => !typed.includes(w));
  return { script, rows: rowsBy, note, recipe: hd.recipe || '', scripts: hd.loads, maps: hd.maps, typed, comments,
    originals: Object.keys(rename).concat(hd.files.map(f => path.basename(f).replace(/\.\w+$/, ''))) };
}

/* ---------- project words: recorded as hashes, so the library never stores them ---------- */
const crypto = require('crypto');
const hash = w => crypto.createHash('sha256').update(String(w).trim().toLowerCase()).digest('hex').slice(0, 16);
/* ECharts option names and standard values (roundRect, insideTop, containLabel ...): code, never a project's words.
   Taken from every chart in the library plus a fixed list; neither recorded nor matched by the wording check. */
let ECHARTS_WORDS = null;
function echartsWords() {
  if (ECHARTS_WORDS) return ECHARTS_WORDS;
  const w = new Set(('series data name type value category time log bar line scatter pie heatmap effectScatter boxplot candlestick funnel gauge radar tree treemap sunburst sankey graph map lines ' +
    'xAxis yAxis grid legend tooltip title dataset visualMap dataZoom markLine markArea markPoint graphic toolbox axisPointer polar angleAxis radiusAxis ' +
    'itemStyle lineStyle areaStyle label labelLine labelLayout endLabel emphasis blur select textStyle nameTextStyle axisLabel axisLine axisTick splitLine splitArea rich ' +
    'show color borderColor borderWidth borderType borderRadius opacity shadowBlur shadowColor width height left right top bottom position distance offset rotate align verticalAlign ' +
    'fontSize fontWeight fontFamily fontStyle lineHeight padding formatter interval min max scale inverse boundaryGap splitNumber nameLocation nameGap gridIndex xAxisIndex yAxisIndex ' +
    'stack barWidth barMaxWidth barGap barCategoryGap symbol symbolSize symbolOffset showSymbol smooth step connectNulls silent z zlevel animation animationDuration animationDelay ' +
    'animationEasing containLabel trigger dimension pieces inRange outOfRange seriesIndex coord yAxis xAxis radius center roseType focus scale disabled moveOverlap shiftX shiftY ' +
    'circle rect roundRect triangle diamond pin arrow none emptyCircle emptyRect emptyRoundRect emptyTriangle emptyDiamond solid dashed dotted bold bolder lighter normal italic ' +
    'inside insideTop insideBottom insideLeft insideRight insideTopLeft insideTopRight insideBottomLeft insideBottomRight insideStart insideEnd insideMiddle insideEndTop insideEndBottom ' +
    'start middle end auto center horizontal vertical piecewise continuous axis item shadow cross break truncate inherit transparent linear cubicOut cubicInOut slot').toLowerCase().split(/\s+/));
  const walk = x => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== 'object') return; Object.keys(x).forEach(k => { w.add(k.toLowerCase()); const v = x[k]; if (typeof v === 'string' && /^[a-zA-Z][\w-]*$/.test(v)) w.add(v.toLowerCase()); walk(v); }); };
  I.items().forEach(i => { for (const m of i.text.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) { try { walk(JSON.parse(m[1])); } catch (e) { /* not JSON */ } } });
  return (ECHARTS_WORDS = w);
}
const isCode = v => echartsWords().has(String(v).trim().toLowerCase()) || /^[a-z]+[A-Z][A-Za-z]*$/.test(String(v).trim());   // camelCase is code
/* Words that are structure, never a project's. */
function genericWords() {
  return new Set(['bar', 'line', 'table', 'sum', 'mean', 'count', 'wide', 'echarts', 'value', 'values', 'series', 'name', 'month', 'compact', 'int', 'axis', 'item', 'category', 'time', 'none', 'auto', 'right', 'left', 'top', 'bottom', 'center', 'inside', 'dashed', 'solid', 'circle', 'rect']);
}

function recordWords(id, words) {
  const f = path.join(LISTS, 'denylist.json');
  const d = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  d[id] = [...new Set(words.map(hash))];
  fs.writeFileSync(f, JSON.stringify(d, null, 1) + '\n');
}

/* ---------- folder items: themes, shells, mastheads, controls, slides, layouts, text boxes (references/piece-folders.md) ----------
   One folder items/<type folder>/<id>-<name>/ with item.md, the piece's .html .css .js, one <spot>.visual.js per box and sample.json.
   preview.html is written by build-index.js. */
const stopTop = m => { console.error('STOP: ' + m); process.exit(1); };
const FNOTE = h => `${h.id} ${h.name}, copied from the design library. Edit freely.`;
const FH = (h, t) => `<!-- ${FNOTE(h)} -->\n${t.trim()}\n`;
const FC = (h, t) => `/* ${FNOTE(h)} */\n${t.trim()}\n`;
const FJ = (h, t) => `// ${FNOTE(h)}\n${t.trim()}\n`;
const mdText = (h, extra = {}) => ['id', 'type', 'name', 'purpose', 'from'].map(k => `${k}: ${h[k]}`)
  .concat(Object.keys(extra).filter(k => extra[k] !== undefined && extra[k] !== '').map(k => `${k}: ${extra[k]}`)).join('\n') + '\n';
const rowsPretty = obj => `{ ${Object.keys(obj).map(k => `${JSON.stringify(k)}: [\n${obj[k].map(r => `      ${JSON.stringify(r)}`).join(',\n')}\n    ]`).join(', ')} }`;
function sampleJson(places, rows) {
  const out = [];
  if (places && Object.keys(places).length) out.push(`  "places": {\n${Object.keys(places).map(k => `    ${JSON.stringify(k)}: ${JSON.stringify(places[k])}`).join(',\n')}\n  }`);
  if (rows && Object.keys(rows).length) out.push(`  "rows": {\n${Object.keys(rows).map(s => `    ${JSON.stringify(s)}: ${rowsPretty(rows[s])}`).join(',\n')}\n  }`);
  return out.length ? `{\n${out.join(',\n')}\n}\n` : null;
}
const catalog = () => I.visualItems().concat(I.pieces(true));   // every item: for ids and names
/* a library visual's script as a folder's <spot>.visual.js (lines 1 and 2 name it and its data note) and its sample rows */
function libVisual(id) {
  const it = I.get(id), v = I.visualParts(I.blockOf(it.text));
  return { text: `// ${id} ${it.h.name}, copied from the design library. Edit freely.\n// data: ${it.h.data}\n${v.script}`, rows: v.rows };
}
/* A section or block with boxes in it (data-visual) becomes the html with each box emptied (data-visual-file) plus the scripts and sample rows.
   mode 'spot': <div data-spot data-item data-visual-file="<spot>.visual.js"></div> (a slide); a place {{spot}} (a layout). */
function splitBoxes(h, html, mode) {
  const { tree, boxes } = I.boxesOf(html, h.id), files = {}, rows = {}, libs = [];
  boxes.forEach(b => {
    const spot = b.ownSpot;
    if (!spot) stopTop(`a box on ${h.id} has no data-spot of its own`);
    files[`${spot}.visual.js`] = I.boxCopy(b, { h }).script.replace(/\n*$/, '\n');
    rows[spot] = b.rows;
    libs.push(`${spot}=${b.id}`);
    if (mode === 'spot') {
      const cls = I.attr(b.node, 'class');
      b.node.attrs = [].concat(cls !== null ? [['class', cls]] : [], [['data-spot', spot], ['data-item', b.id], ['data-visual-file', `${spot}.visual.js`]]);
      b.node.children = [];
    }
  });
  if (mode === 'place') {
    const swap = n => { (n.children || []).forEach((c, i) => { if (typeof c !== 'object' || c.comment) return; if (I.attr(c, 'data-visual') !== null) n.children[i] = `{{${I.attr(c, 'data-spot')}}}`; else swap(c); }); };
    swap(tree);
  }
  return { html: I.serialize(tree), files, rows, libs };
}
/* Writes the folder: files = { name: text }; prints what a person needs next. */
function writeFolder(h, files, o = {}) {
  const dir = path.join(LIB, 'items', TYPES[h.type], `${h.id}-${h.name}`);
  if (fs.existsSync(dir)) stopTop(`${dir} exists`);
  fs.mkdirSync(dir, { recursive: true });
  Object.keys(files).forEach(f => { if (files[f] !== null && files[f] !== undefined) fs.writeFileSync(path.join(dir, f), String(files[f]).replace(/\n*$/, '\n')); });
  if (o.words && o.words.length) recordWords(h.id, o.words);
  console.log(`Saved ${h.id} (${h.type}) as ${path.relative(process.cwd(), dir).split(path.sep).join('/')}/ (${Object.keys(files).filter(f => files[f] != null).join(', ')}).`);
  if (o.preview && o.preview.length) console.log('Preview:\n' + o.preview.map(l => '  - ' + l).join('\n'));
  if (o.verify) {
    const { spawnSync } = require('child_process'), itemJs = path.join(LIB, 'support', 'item.js');
    ['check', 'run'].forEach(c => {
      const r = spawnSync(process.execPath, [itemJs, c, h.id].concat(c === 'check' ? ['--build', path.join(__dirname, 'build-index.js')] : []), { encoding: 'utf8' });
      const out = (r.stdout + r.stderr).trim();
      console.log(`item.js ${c} ${h.id}:\n${out.split('\n').map(l => '  ' + l).join('\n')}`);
      const left = out.split('\n').filter(l => /^\s+- /.test(l) && !/no purpose sentence$/.test(l));
      if (r.status && (c === 'run' || left.length)) process.exitCode = 1;
    });
  }
  console.log(`Next: ${cmd('save-item.js')} purpose ${h.id} "<one sentence: what it shows and when to use it>", then ${cmd('build-index.js')}.`);
}
/* a theme folder copied from another, to edit */
function themeFolder(fromId, h) {
  const src = I.pieceOf(fromId);
  if (!src || src.kind !== 'theme') stopTop(`no theme ${fromId}`);
  const files = { 'item.md': mdText(h) };
  files['theme.css'] = src.read('theme.css').replace(/^\/\*[^\n]*\*\/\n/, `/* ${FNOTE(h)} */\n`);
  if (src.has('theme-fonts.css')) {
    files['theme-fonts.css'] = src.read('theme-fonts.css').replace(/^\/\*[^\n]*\*\/\n/, `/* ${FNOTE(h)} */\n`);
    src.names.filter(f => f.endsWith('.txt')).forEach(f => { files[f] = src.read(f); });
  }
  return { files, fonts: src.has('theme-fonts.css') };
}

/* ---- the starting folders `new` writes: every file its type needs, in the rule's form, passing item.js check once the purpose is written ---- */
const FT_SHELL_CSS = `${SH_CSS}\n.sh-controls { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 14px 32px; padding: 16px 0; border-bottom: 1px solid var(--rule); }\n.sh-controls:empty { display: none; }`;
const FT_MH_CSS = `.mh { display: flex; flex-direction: column; gap: 8px; padding: 28px 32px; background: var(--band); color: var(--on-band); }
.mh h1 { margin: 0; font-family: var(--heading-font); font-weight: var(--heading-weight); font-size: 30px; line-height: 1.15; color: var(--on-band); }
.mh-desc { margin: 0; font-size: 16px; line-height: 1.45; }
.mh-meta { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 4px 0 0; font-size: 13px; line-height: 1.4; font-weight: 600; }
.mh-meta:not(:has(*)) { display: none; }
.mh-f[data-label]::before { content: attr(data-label); margin-right: 6px; font-weight: 400; }`;
const FT_CONTROL_JS = `/* A press sends item:change from the row with the option's label, then the row shows the targets that option lists in
   settings.options and hides the targets the other options list. Sets hidden; when anything changed, fires item:layout. */
(function () {
  function settingsOf(root) {
    var s = root.querySelector('script[data-settings]'), v = {};
    try { v = JSON.parse(s ? s.textContent : '{}') || {}; } catch (e) { v = {}; }
    return v;
  }
  function itemShows(root, st, value) {
    var changed = false, on = {}, listed = {}, map = st.options || {};
    function set(el, hide) { if (el.hidden !== hide) { el.hidden = hide; changed = true; } }
    Object.keys(map).forEach(function (k) {
      [].concat(map[k]).forEach(function (t) { listed[t] = 1; if (String(value) === k) on[t] = 1; });
    });
    Object.keys(listed).forEach(function (t) { var el = document.getElementById(t); if (el) set(el, !on[t]); });
    if (changed) root.dispatchEvent(new CustomEvent('item:layout', { bubbles: true }));
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-control="KIND"]:not([data-ready])'), function (root) {
    root.setAttribute('data-ready', '');
    var st = settingsOf(root), box = root.hasAttribute('data-options') ? root : root.querySelector('[data-options]');
    function press(value) {   /* the pressed state: one button is on */
      Array.prototype.forEach.call(root.querySelectorAll('button[data-value]'), function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-value') === String(value) ? 'true' : 'false'); });
    }
    Object.keys(st.options || {}).forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lib-btn sec'; b.setAttribute('data-value', l); b.setAttribute('aria-pressed', 'false'); b.textContent = l; box.appendChild(b);
    });
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-value]');
      if (b && root.contains(b)) root.dispatchEvent(new CustomEvent('item:change', { bubbles: true, detail: { id: root.getAttribute('data-name'), value: b.getAttribute('data-value') } }));
    });
    root.addEventListener('item:change', function (e) { press(e.detail.value); itemShows(root, st, e.detail.value); });
    /* settings.start: the option on when the page opens; without it none is on */
    var start = st.start == null ? null : String(st.start);
    press(start);
    itemShows(root, st, start);
  });
})();`;
function newFolder(type, h, o) {
  const five = BASE.map((v, i) => ({ group: `Group ${LETTERS[i]}`, measure_a: v }));
  const ct = () => libVisual('CT-34');
  if (type === 'theme') { const t = themeFolder(o.from || DEFAULT_THEME, h); return { files: t.files, preview: [`theme: a copy of ${o.from || DEFAULT_THEME}'s tokens and series order${t.fonts ? ', with its embedded font' : ''}, to edit`] }; }
  if (type === 'font-set') return { files: { 'item.md': mdText(h), 'fonts.css': FC(h, `:root {\n  --heading-font: "Segoe UI", system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif;\n  --body-font: "Segoe UI", system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif;\n  --mono-font: Consolas, "Cascadia Mono", ui-monospace, "SFMono-Regular", Menlo, monospace;\n}`) },
    preview: ['font set: the three font tokens, set to the default stack; put the fonts in'] };
  if (type === 'card-frame') return { files: { 'item.md': mdText(h), 'frame.css': FC(h, `[data-card-frame="${h.name}"] {\n  --card-pad: 16px;\n  --card-label-size: 12px;\n  --card-figure-size: 32px;\n  --card-delta-size: 13px;\n  --card-note-size: 12px;\n  --card-gap: 6px;\n  border: 1px solid var(--rule);\n  border-radius: 8px;\n  background: var(--paper);\n}`) },
    preview: ['card frame: the outside of a hero card (border, radius, fill) and its six size variables, to edit'] };
  if (type === 'shell') return { files: { 'item.md': mdText(h, { places: 'masthead; controls (optional); nav (optional); sections; footer (optional)' }),
    'frame.html': FH(h, `<div class="sh" data-shell="readout">\n<div class="sh-mast" data-spot="masthead">{{masthead}}</div>\n<div class="sh-controls" data-spot="controls">{{controls}}</div>\n<div data-spot="nav">{{nav}}</div>\n<main class="sh-main" data-spot="sections">{{sections}}</main>\n<footer class="sh-foot" data-spot="footer">{{footer}}</footer>\n</div>`),
    'frame.css': FC(h, FT_SHELL_CSS),
    'sample.json': sampleJson({ masthead: '<header class="lib-panel"><h1>Page title goes here</h1></header>', controls: '', nav: '',
      sections: '<section id="overview"><h2>Overview</h2><p class="cap">One line saying what this section shows.</p></section>\n<section id="detail"><h2>Detail</h2><p class="cap">One line saying what this section shows.</p></section>',
      footer: '<span>Source: sample data</span>' }) }, preview: ['shell: masthead, controls, nav, sections and footer places in one column; a nav is its own item'] };
  if (type === 'masthead') return { files: { 'item.md': mdText(h, { data: 'value (text, figure)', places: 'title; description (optional); prepared_by (optional); date (optional); period (optional, box)' }),
    'masthead.html': FH(h, `<header class="mh" data-masthead="band">\n<h1 data-spot="title">{{title}}</h1>\n<p class="mh-desc" data-spot="description">{{description}}</p>\n<div class="mh-meta">\n<span class="mh-f" data-spot="period">{{period}}</span>\n<span class="mh-f" data-spot="date" data-label="Updated">{{date}}</span>\n<span class="mh-f" data-spot="prepared-by" data-label="By">{{prepared_by}}</span>\n</div>\n</header>`),
    'masthead.css': FC(h, FT_MH_CSS),
    'period.visual.js': `// ${FNOTE(h)}\n// data: value (text, figure)\n${T_PERIOD}\n`,
    'sample.json': sampleJson({ title: 'Page title: what the page answers', description: 'One or two lines saying what the page answers and for whom.', date: 'Month year', prepared_by: 'Planning and Analysis' }, { period: { sample: [{ through: 'June' }] } }) },
    preview: ['masthead: title, description and a meta row with the period box, date and author; each optional place alone in its element'] };
  if (type === 'control') { const kind = String(h.name).toLowerCase().replace(/[^a-z-]+/g, '-').replace(/^-+|-+$/g, '') || 'choice'; return { files: { 'item.md': mdText(h, { places: 'name; label', kind, options: 'the buttons, in order; each lists the targets shown after it is pressed' }),
    'control.js': FJ(h, FT_CONTROL_JS.replace('KIND', kind).replace('(function () {', `export const html = \`
<div class="lib-btnrow" data-control="${kind}" data-name="{{name}}" aria-label="{{label}}" data-options></div>
\`;

export const css = \`
[data-control="${kind}"] { margin: 0; }
[data-control="${kind}"] button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
[data-control="${kind}"] button[aria-pressed="true"] { background: var(--navy); color: var(--paper); }
\`;

(function () {`)),
    'sample.json': JSON.stringify({ label: 'Choice', settings: { options: { First: ['sample_first'], Second: ['sample_second'] } }, target_html: '<p id="sample_first">First section</p>\n<p id="sample_second">Second section</p>' }, null, 2) + '\n' }, preview: ['control: one working instance built from sample.json; the options and what they show live in the page map'] }; }
  if (type === 'nav') {   // a copy of the first nav item (the tabs), to edit; sits: top, or side for a rail
    const src = path.join(LIB, 'items', 'nav'), from = fs.existsSync(src) ? fs.readdirSync(src).find(d => d.startsWith('NV-01-')) : null;
    if (!from) stopTop('new nav copies NV-01; it is not in items/nav/');
    const files = { 'item.md': mdText(h, { sits: 'top' }) };
    fs.readdirSync(path.join(src, from)).filter(f => !['item.md', 'preview.html'].includes(f)).forEach(f => {
      const t = fs.readFileSync(path.join(src, from, f), 'utf8').split('\r\n').join('\n');
      files[f] = /\.(html|css|js)$/.test(f) ? t.replace(/^[^\n]*\n/, `${/\.html$/.test(f) ? `<!-- ${FNOTE(h)} -->` : /\.css$/.test(f) ? `/* ${FNOTE(h)} */` : `// ${FNOTE(h)}`}\n`) : t;
    });
    return { files, preview: ['nav: a copy of the tabs; its list is filled from window.__tabs; set sits: side in item.md for a rail'] };
  }
  if (type === 'motion') return { files: { 'item.md': mdText(h, { fits: 'WRITE which kinds of visual it works on', settings: 'none' }),
    'motion.js': FJ(h, `// WRITE what it moves; the runtime calls it once, as the visual scrolls into view, and handles Replay, print and reduced motion.\n(function () {\nwindow.__motions = window.__motions || {};\nwindow.__motions["${h.name}"] = function (box, ctx) {\n  // ctx: { kind: "echarts" | "html" | "draw", chart, charts, option, rows, settings, done() }\n  ctx.done();\n};\n})();`),
    'sample.json': '{ "on_item": "CT-34", "settings": {} }\n' }, preview: ['motion: a script that registers itself in window.__motions; the preview applies it to the library visual named in sample.json (on_item)'] };
  if (type === 'slide') {
    const g = o.group, html = I.markSpots(`<section id="${h.name}" data-component="${h.id}">\n  <p class="kicker">Section</p>\n  <h2>Headline: the point as a sentence, with its number</h2>\n  <div class="content">\n    ${libBox('CT-34', 'chart')}\n  </div>\n  <div class="footnote">What is measured, the period, the source.</div>\n</section>`);
    const sp = splitBoxes(h, html, 'spot');
    return { files: Object.assign({ 'item.md': mdText(h), 'slide.html': FH(h, sp.html), 'sample.json': sampleJson(null, sp.rows) }, sp.files), preview: [`slide, group ${g}: kicker, headline, a chart spot holding CT-34, footnote`] };
  }
  if (type === 'text') return { files: { 'item.md': mdText(h, { data: 'figure (number, figure); figure_2 (text, figure)' }),
    'text.visual.js': `// ${FNOTE(h)}\n// data: figure (number, figure); figure_2 (text, figure)\n${T_TEXT}\n`, 'text.css': FC(h, `.lib-panel p { margin: 0 0 6px; }`),
    'sample.json': sampleJson(null, { text: { sample: [{ measure_a: 1200, group: 'Group A' }] } }) }, preview: ['text box: one box whose script writes the sentences, its figures from a one-row sample; rewrite the sentences'] };
  return null;
}
const setMdLine = (p, key, val, after) => {
  const t = p.read('item.md'), re = new RegExp(`^${key}:.*$`, 'm');
  const next = re.test(t) ? t.replace(re, () => `${key}: ${val}`) : after && new RegExp(`^${after}:.*$`, 'm').test(t) ? t.replace(new RegExp(`^(${after}:.*)$`, 'm'), (m, a) => `${a}\n${key}: ${val}`) : t.replace(/\n*$/, `\n${key}: ${val}\n`);
  fs.writeFileSync(path.join(p.dir, 'item.md'), next);
};
function renameFolder(p, n) {
  const id = p.h.id, old = p.h.name, esc = old.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  p.names.forEach(f => {
    if (f === 'preview.html' || !/\.(md|html|css|js)$/.test(f)) return;
    let t = p.read(f);
    if (f === 'item.md') t = t.replace(/^name:.*$/m, `name: ${n}`);
    else t = t.replace(new RegExp(`^(<!-- |/\\* |// )${id} ${esc},`), `$1${id} ${n},`);
    if (f === 'slide.html') t = t.replace(`<section id="${old}" data-component="${id}"`, `<section id="${n}" data-component="${id}"`);
    fs.writeFileSync(path.join(p.dir, f), t);
  });
  const to = path.join(path.dirname(p.dir), `${id}-${n}`);
  fs.renameSync(p.dir, to);
  return to;
}

/* ---------- CLI ---------- */
function cli() {
  const args = process.argv.slice(2);
  const li = args.indexOf('--library');
  if (li !== -1) args.splice(li, 2);   // read once, at the top (libraryFolder)
  const kind = args[0];
  const opt = k => { const i = args.indexOf(k); return i === -1 ? undefined : args[i + 1]; };
  const stop = m => { console.error('STOP: ' + m); process.exit(1); };
  const theme = themeOf();
  const slug = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  const names = catalog().map(i => i.h.name);
  /* A name says the visual's kind and shape; never a name already in the library. */
  const nameFor = auto => {
    if (opt('--name')) {
      const n = slug(opt('--name'));
      if (names.includes(n)) stop(`the name "${n}" is already used in the library; pass another --name`);
      return n;
    }
    if (!auto) stop('pass --name <neutral-name>: the script names no library item it came from');
    let n = slug(auto), k = 2;
    while (names.includes(n)) n = `${slug(auto)}-${k++}`;
    return n;
  };
  /* Prints what the preview shows, so the purpose sentence is written from this output, not by opening the item.
     A visual item is then checked and run: the same checks as the build (node support/item.js check, run). */
  const write = (h, html, words, preview, verify) => {
    const dir = path.join(LIB, 'items', TYPES[h.type]);
    fs.mkdirSync(dir, { recursive: true });
    const one = /^(chart|table|hero card|animation)$/.test(h.type);   // the four one-file types are written as a .visual.js
    const file = path.join(dir, `${h.id}-${h.name}${one ? '.visual.js' : '.html'}`);
    if (fs.existsSync(file)) stop(`${file} exists`);
    fs.writeFileSync(file, one ? visualFromHtml(html) : html);
    if (words && words.length) recordWords(h.id, words);
    console.log(`Saved ${h.id} (${h.type}) as ${path.relative(process.cwd(), file).split(path.sep).join('/')}.`);
    if (preview && preview.length) console.log('Preview:\n' + preview.map(l => '  - ' + l).join('\n'));
    if (verify) {
      const { spawnSync } = require('child_process'), itemJs = path.join(LIB, 'support', 'item.js');
      ['check', 'run'].forEach(c => {
        const r = spawnSync(process.execPath, [itemJs, c, h.id].concat(c === 'check' ? ['--build', path.join(__dirname, 'build-index.js')] : []), { encoding: 'utf8' });
        const out = (r.stdout + r.stderr).trim();
        console.log(`item.js ${c} ${h.id}:\n${out.split('\n').map(l => '  ' + l).join('\n')}`);
        // the purpose sentence is the one thing left to write: not a failure here
        const left = out.split('\n').filter(l => /^\s+- /.test(l) && !/no purpose sentence$/.test(l));
        if (r.status && (c === 'run' || left.length)) process.exitCode = 1;
      });
    }
    console.log(`Next: ${cmd('save-item.js')} purpose ${h.id} "<one sentence from the preview above: what it shows and when to use it>", then ${cmd('build-index.js')}.`);
  };
  /* A file given as a path with / or \, a bare file name, a name, a number or a section id; a path whose \ the shell ate still matches.
     A visual script (sN_name.visual.js, NN-name.visual.js, <id>.visual.js) is found by any of those, or by its section file. */
  const findIn = (dir, given, exts) => {
    if (!fs.existsSync(dir)) stop(`no folder ${dir}`);
    const files = fs.readdirSync(dir).filter(f => exts.some(e => f.endsWith(e)));
    const base = f => f.replace(/\.visual(-\d+)?\.js$/, '').replace(/\.(py|jsx|html)$/, '');
    const g = String(given).trim().replace(/\\/g, '/').split('/').pop(), gb = base(g);
    const hit = files.find(f => f === g) || files.find(f => base(f) === gb) || files.find(f => base(f).replace(/^s?\d+[_-]/, '') === gb) ||
      (/^\d+$/.test(gb) ? files.find(f => Number((base(f).match(/^s?0*(\d+)[_-]/) || [])[1]) === Number(gb)) : null);
    if (!hit) stop(`no visual script "${given}" in ${dir}. There: ${files.join(', ') || '(none)'}`);
    return path.join(dir, hit);
  };
  const base = { purpose: 'WRITE one sentence: what the preview shows and when to use it', from: '' };
  const generic = genericWords();

  /* A project's visual script saved as a library item: its header on role-named columns and made-up rows (never the project's). */
  const saveVisual = (file, from) => {
    let f;
    try { f = libraryForm(fs.readFileSync(file, 'utf8')); } catch (e) { stop(`${path.basename(file)}: ${e.message}`); }
    const hd = I.CORE.header(fs.readFileSync(file, 'utf8'));
    if (/^AN-/.test(hd.from || '')) stop('an animation is saved by hand: save-item.js new animation, then copy the script in');
    const run = I.CORE.run(f.script, f.rows, I.themeTokens(), {});
    if (run.error) stop(`${path.basename(file)} fails on the made-up sample rows: ${run.error}`);
    const k = I.CORE.kindOf(run.out);
    if (k === 'none') stop(`${path.basename(file)} returns nothing to draw on the sample rows`);
    const type = k === 'html' ? (/<table\b/.test(String(run.out)) ? 'table' : 'hero card') : 'chart';
    const h = Object.assign({}, base, { id: nextId(PREFIX[type]), type, name: nameFor((hd.from || '').split(' ')[1]), from, data: f.note });
    if (f.recipe) h.recipe = f.recipe;
    const pinned = f.scripts.filter(u => I.LIBRARY_URLS.includes(u));
    f.scripts.filter(u => !pinned.includes(u)).forEach(u => console.log(`note: ${u} is not a pinned library file (support/item.js LIBRARIES); it was left out`));
    const typed = f.typed;
    if (typed.length) console.error(`WARNING: words in the script's strings that the library never uses (the project's?): ${typed.join(', ')}. Rewrite them as neutral wording; item.js check fails until you do.`);
    if (f.comments.length) console.error(`WARNING: words in its comments that the library never uses: ${f.comments.join(', ')}. Reword or delete those comments.`);
    return write(h, visualItem(h, theme, { script: f.script, rows: f.rows, scripts: pinned, maps: f.maps, js: /data-csv/.test(f.script) ? CSV_JS : '' }),
      typed.concat(f.originals), [`${I.summary(run)}`, `sample rows: ${ROWS} made-up rows, columns ${Object.keys(f.rows.sample[0]).join(', ')}`, `data note: ${f.note}`,
        'not copied: the project\'s columns, rows, labels and wording (made-up round values instead)'], true);
  };

  if (kind === 'slide') {
    let deckFile = opt('--deck'); const sid = opt('--slide');
    if (!deckFile || !sid) stop('slide needs --deck <deck folder or its presentation.html> --slide <slide id or number>');
    if (fs.existsSync(deckFile) && fs.statSync(deckFile).isDirectory()) deckFile = path.join(deckFile, 'presentation.html');   // a deck is a folder; presentation.html is built from its slides/
    if (!fs.existsSync(deckFile)) stop(`${deckFile} not found (use forward slashes)`);
    const deckHtml = fs.readFileSync(deckFile, 'utf8');
    const body = deckHtml.slice(deckHtml.indexOf('<!-- SLIDES:START -->'), deckHtml.indexOf('<!-- SLIDES:END -->'));
    const opens = [...body.matchAll(/<section\b[^>]*>/g)];
    const at = /^\d+$/.test(sid) ? opens[Number(sid) - 1] : opens.find(m => m[0].includes(`id="${sid}"`));
    if (!at) stop(`no slide "${sid}" in ${deckFile}. Ids: ${opens.map(m => (m[0].match(/id="([^"]*)"/) || [])[1]).join(', ')}`);
    const section = body.slice(at.index, body.indexOf('</section>', at.index) + '</section>'.length);
    // the rule (chart-scripts.md 14.2): a slide shows data only through boxes naming a library visual item
    if (/\bdata-echart\b/.test(section)) stop('the slide holds a static chart ([data-echart]); convert the deck first (node deck.js convert <deck>), then save the slide');
    const boxed = libraryBoxes(section);
    if (boxed.missing.length) stop(`a box on the slide names no library visual item (${boxed.missing.join(', ')}); save its visual first (chart --deck), then the slide`);
    const j = section.match(/<script type="application\/json">([\s\S]*?)<\/script>/);
    const option = j ? JSON.parse(j[1]) : null;
    const cat = option && [].concat(option.xAxis || [], option.yAxis || []).find(a => a && a.type === 'category' && Array.isArray(a.data));
    const time = !!cat && cat.data.filter(c => PERIOD.test(String(c))).length >= cat.data.length / 2;
    const kinds = option ? [...new Set([].concat(option.series || []).map(x => x.type))].join('-') : '';
    const plural = k => ({ bar: 'bars', line: 'line', scatter: 'dots', pie: 'pie', heatmap: 'grid' }[k] || k);
    const shapeName = option ? `${kinds.split('-').map(plural).join('-')}-by-${time ? 'month' : 'group'}` : '';
    // project words: the slide id, its chart's category labels and series names, its section name
    const words = [(at[0].match(/id="([^"]*)"/) || [])[1], (at[0].match(/data-section="([^"]*)"/) || [])[1]]
      .concat(cat ? cat.data.map(String) : [], option ? [].concat(option.series || []).map(x => x.name).filter(Boolean) : [], boxed.words)
      .filter(w => w && !PERIOD.test(w) && !generic.has(String(w).toLowerCase()));
    const layout = (section.match(/data-layout="([^"]*)"/) || [])[1] || '';
    let g = (opt('--group') || '').toUpperCase();
    if (!g) {
      g = option ? (time ? 'CH' : 'LV') : /section-divider/.test(section) ? 'FR' : /class="rows/.test(section) ? 'DE' : /<table/.test(section) ? 'CP' : 'LV';
      console.log(`Group ${g} chosen from the slide's shape (${option ? (time ? 'a time chart' : 'a chart by group') : 'no chart'}); pass --group to change.`);
    }
    if (!GROUPS.includes(g)) stop(`--group is one of ${GROUPS.join(' ')}`);
    const tail = /commentary/.test(layout) || /class="commentary"/.test(section) ? 'commentary' : /callout/.test(layout) || /class="callout/.test(section) ? 'callout' : 'slide';
    const first = boxed.ids[0] ? I.get(boxed.ids[0]).h.name : '';
    const h = Object.assign({}, base, { id: nextId(g), type: 'slide', name: nameFor(option ? `${shapeName}-${tail}` : first ? `${first}-${tail}` : `${layout || 'text'}-slide`), from: 'presentation' });
    // sentences become placeholders first; then each box is rewritten from its library item (its script, its sample rows)
    const html = I.markSpots(libraryBoxes(neutralHtml(section)).html.replace(/^<section\b([^>]*)>/, (all, a) =>
      `<section id="${h.name}" data-component="${h.id}"${a.replace(/\s*\bid="[^"]*"/, '')}>`));
    const kept = (html.match(/<script type="application\/json">([\s\S]*?)<\/script>/) || [])[1];
    const said = describeSlide(html, g, kept ? JSON.parse(kept) : null, layout);
    boxed.ids.forEach(id => said.push(`a box holding ${id} ${I.get(id).h.name}, on its library sample (the project's rows not copied)`));
    const sp = splitBoxes(h, html, 'spot');
    return writeFolder(h, Object.assign({ 'item.md': mdText(h), 'slide.html': FH(h, sp.html), 'sample.json': sampleJson(null, sp.rows) }, sp.files), { words, preview: said });
  }

  /* a deck's visual: slides/NN-name.visual.js (or .visual-2.js) */
  if (kind === 'chart' && !args.includes('--freeform') && opt('--deck')) {
    let deck = opt('--deck'); const sid = opt('--slide');
    if (!sid) stop('chart needs --deck <deck folder> --slide <slide file, name or number>');
    if (fs.existsSync(deck) && fs.statSync(deck).isFile()) deck = path.dirname(deck);
    return saveVisual(findIn(path.join(deck, 'slides'), sid, ['.visual.js', '.visual-2.js']), 'presentation');
  }

  if (kind === 'report-section') {
    const rep = opt('--report'), sec = opt('--section');
    if (!rep || !sec) stop('report-section needs --report <report folder> --section <sN_name.py, sN_name.visual.js, path or name> (forward slashes)');
    return saveVisual(findIn(path.join(rep, 'sections'), sec, ['.visual.js']), 'analysis');
  }

  if (kind === 'dashboard-section') {
    const dash = opt('--dashboard'), sec = opt('--section');
    if (!dash || !sec) stop('dashboard-section needs --dashboard <dashboard folder> --section <id, file or path> (forward slashes)');
    return saveVisual(findIn(path.join(dash, 'Src', 'Sections'), sec, ['.visual.js']), 'dashboard');
  }

  /* An item started by hand: a valid shell with the next free id, to fill. Hand-made items are listed in
     original-samples.txt: exempt from the saved-item rules, held to the hand-made rule instead. */
  if (kind === 'new') {
    const t = String(args[1] || '').replace(/-/g, ' ');
    const asked = { chart: 'chart', table: 'table', 'hero card': 'hero card', hero: 'hero card', animation: 'animation', text: 'text', masthead: 'masthead', shell: 'shell', control: 'control', nav: 'nav', motion: 'motion', slide: 'slide', theme: 'theme' }[t];
    if (!asked) stop('new <chart|table|hero-card|animation|motion|nav|control|text|masthead|shell|slide|theme|font-set|card-frame> --name <name> [--group XX for a slide] [--freeform d3|chartjs|plotly|vega-lite|svg for a chart in any library]');
    if (!opt('--name')) stop('new needs --name <short-descriptive-name>, such as bars-by-group-highlight');
    {   /* near-duplicates cannot be judged by a check: show the items of this type, most like the name first, before anything is written */
      const ty = asked === 'text' ? 'layout' : asked, words = s => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2);
      const want = new Set(words(opt('--name'))), score = i => words(`${i.h.name} ${i.h.purpose}`).filter(w => want.has(w)).length + 2 * words(i.h.name).filter(w => want.has(w)).length;
      const same = catalog().filter(i => i.h.type === ty).map(i => [score(i), i]).sort((x, y) => y[0] - x[0] || String(x[1].h.id).localeCompare(String(y[1].h.id))).slice(0, 12);
      if (same.length) { console.log('Same job? Change one of these instead:'); same.forEach(([, i]) => console.log(`- ${i.h.id} | ${i.h.name} | ${String(i.h.purpose || '').slice(0, 150)}`)); console.log(''); }
    }
    if (['text', 'masthead', 'shell', 'control', 'nav', 'motion', 'slide', 'theme', 'font-set', 'card-frame'].includes(asked)) {   // a folder item
      const ftype = asked === 'text' ? 'layout' : asked;
      let fid;
      if (asked === 'slide') { const g = (opt('--group') || '').toUpperCase(); if (!GROUPS.includes(g)) stop(`a slide needs --group ${GROUPS.join('|')}`); fid = nextId(g); } else fid = nextId(PREFIX[ftype]);
      const fh = { id: fid, type: ftype, name: nameFor(), purpose: 'WRITE one sentence: what it shows and when to use it', from: asked === 'slide' ? 'presentation' : 'design-library' };
      const made = newFolder(asked, fh, { group: (opt('--group') || '').toUpperCase(), from: opt('--from') });
      const f = path.join(LISTS, 'original-samples.txt');
      fs.writeFileSync(f, (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trimEnd() : '# Hand-made items') + ` ${fid}\n`);
      return writeFolder(fh, made.files, { preview: made.preview, verify: asked !== 'theme' });
    }
    const type = asked;
    let id;
    if (type === 'slide') { const g = (opt('--group') || '').toUpperCase(); if (!GROUPS.includes(g)) stop(`a slide needs --group ${GROUPS.join('|')}`); id = nextId(g); }
    else id = nextId(PREFIX[type]);
    const h = { id, type, name: nameFor(), purpose: 'WRITE one sentence: what it shows and when to use it', from: 'design-library' };
    const ex = sample(false), five = BASE.map((v, i) => ({ group: `Group ${LETTERS[i]}`, measure_a: v, measure_b: Math.round(v * 0.8 / 5) * 5 }));
    // a freeform chart (--freeform [d3|chartjs|plotly|vega-lite|svg]): its script returns a draw function
    const fi = args.indexOf('--freeform'), freeArg = fi === -1 ? null : (args[fi + 1] && !args[fi + 1].startsWith('--') ? args[fi + 1] : '');
    if (freeArg !== null && type !== 'chart') stop('--freeform is for a chart: new chart --freeform [d3|chartjs|plotly|vega-lite|svg] --name <name>');
    const freeLib = freeArg === null ? null : freeKey(freeArg);
    if (freeArg !== null && !freeLib) stop(`--freeform takes d3, chartjs, plotly, vega-lite or svg (no library), not "${freeArg}". Another library: add its row (with its pinned urls) to LIBRARIES in support/item.js, then start from --freeform svg`);
    let html, preview, visual = true;
    const pick = (cols, rows) => rows.map(r => Object.fromEntries(cols.map(c => [c, r[c]])));
    if (freeLib) {
      const row = I.LIBRARIES.find(l => l.name === FREEFORM[freeLib].library) || {};
      h.data = 'label (text, one); value (number, one)';
      html = visualItem(h, theme, { script: `${FREE_HEAD}\n\n${FREEFORM[freeLib].body}`.replace('const format = "short";\n', 'const format = "short";\n'), rows: { sample: pick(['group', 'measure_a'], five) }, scripts: row.urls || [] });
      preview = [`freeform chart: plain bars drawn with ${FREEFORM[freeLib].library} by the draw function the script returns; replace the drawing, the sample and the data note together`];
    } else if (type === 'chart') { h.data = 'label (text, one); value (number, one or more)'; html = visualItem(h, theme, { script: T_CHART, rows: { sample: pick(['group', 'measure_a'], five) } }); preview = ['chart shell: plain bars from a visual script, on made-up rows'];
    } else if (type === 'table') { h.data = 'label (text, one); value (number, one or more)'; html = visualItem(h, theme, { script: T_TABLE, rows: { sample: pick(['group', 'measure_a', 'measure_b'], five) }, js: CSV_JS }); preview = ['table shell: a panel with a CSV button, from a visual script'];
    } else if (type === 'hero card') {
      h.data = 'label (text, one); value (number, one); note (text, optional); status (text, optional)';
      html = visualItem(h, theme, { script: T_HERO, rows: { sample: five.slice(0, 3).map(r => ({ group: r.group, measure_a: r.measure_a * 1000, note: 'Note: what the figure is, against what' })) } });
      preview = ['hero card shell: one tile per row, from a visual script'];
    } else if (type === 'animation') {
      Object.assign(h, { data: 'label (text, one); value (number, one); plan (number, one)' });
      html = visualItem(h, theme, { script: T_ANIM, rows: { sample: [{ group: 'Group A', measure_a: 80, measure_b: 70 }, { group: 'Group B', measure_a: 65, measure_b: 70 }, { group: 'Group C', measure_a: 90, measure_b: 75 }] }, animate: true,
        css: `/* motion runs only under html.play (the engine adds it on load and on Replay); without it the final state shows */\n.play .grow { animation: grow .9s cubic-bezier(.2,.7,.2,1); }\n@keyframes grow { from { width: 0; } }` });
      preview = ['animation shell: tiles with a count-up and a bar that grows, from a visual script'];
    }
    // recordable as hand-made: exempt from dates, the 6-point cap and the denylist
    const f = path.join(LISTS, 'original-samples.txt');
    fs.writeFileSync(f, (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trimEnd() : '# Hand-made items') + ` ${id}\n`);
    return write(h, html, null, preview, visual);
  }

  if (kind === 'theme') {
    const h = Object.assign({}, base, { id: nextId('TH'), type: 'theme', name: nameFor('new-theme'), from: 'design-library' });
    const made = newFolder('theme', h, { from: opt('--from') || DEFAULT_THEME });
    const f = path.join(LISTS, 'original-samples.txt');
    fs.writeFileSync(f, (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trimEnd() : '# Hand-made items') + ` ${h.id}\n`);
    console.log(`New theme ${h.id} (${h.name}) is in items/themes/${h.id}-${h.name}/theme.css: edit its tokens there; a series token points at a colour token (--series-1: var(--navy)).`);
    return writeFolder(h, made.files, { preview: made.preview });
  }


  /* The purpose line of a saved item, set without opening the file. Only the header line changes. */
  if (kind === 'purpose') {
    const id = args[1], text = String(args[2] || '').trim();
    const it = catalog().find(i => i.h.id === id);
    if (!it) stop(`no item ${id}`);
    if (!text || /[\r\n]|-->/.test(text) || /^WRITE/.test(text) || !/[.!?]$/.test(text) || !/^Use for\b/.test(text)) stop('give one sentence in quotes, starting "Use for" and ending with a full stop');
    if (it.isPiece) { setMdLine(it, 'purpose', text); return console.log(`${id} purpose set. Next: ${cmd('build-index.js')}.`); }
    const raw = fs.readFileSync(it.file, 'utf8');
    if (it.file.endsWith('.visual.js')) {   // the top comment `// Use for <the rest of the sentence>`
      const nv = raw.replace(/^\/\/ (?:Use for|WRITE)\b[^\r\n]*/m, () => `// ${text}`);
      if (nv === raw && !/^\/\/ Use for\b/m.test(raw)) stop(`no "// Use for" line in ${it.rel}`);
      fs.writeFileSync(it.file, nv);
      return console.log(`${id} purpose set. Next: ${cmd('build-index.js')}.`);
    }
    const next = raw.replace(/(<!-- ITEM\r?\n(?:[^\n]*\n)*?)purpose:[^\r\n]*/, (m, a) => `${a}purpose: ${text}`);
    if (next === raw) stop(`no purpose line in ${it.rel}`);
    fs.writeFileSync(it.file, next);
    return console.log(`${id} purpose set. Next: ${cmd('build-index.js')}.`);
  }
  /* The recipe line of a saved chart, table or hero card: how to shape the data before it fills the slots. */
  if (kind === 'recipe') {
    const id = args[1], text = String(args[2] || '').trim();
    const it = catalog().find(i => i.h.id === id);
    if (!it) stop(`no item ${id}`);
    if (!it.h.data) stop(`${id} has no data note, so no recipe`);
    if (!text || /[\r\n]|-->/.test(text)) stop('give the recipe as one line in quotes');
    if (it.isPiece) { setMdLine(it, 'recipe', text, 'data'); return console.log(`${id} recipe set. Next: ${cmd('build-index.js')}.`); }
    const raw = fs.readFileSync(it.file, 'utf8').split('\r\n').join('\n');
    if (it.file.endsWith('.visual.js')) {   // the top comment `// recipe: ...`, after `// data:` when new
      const nv = /^\/\/ recipe:/m.test(raw) ? raw.replace(/^\/\/ recipe:[^\n]*/m, () => `// recipe: ${text}`) : raw.replace(/^(\/\/ data:[^\n]*)/m, (m, a) => `${a}\n// recipe: ${text}`);
      fs.writeFileSync(it.file, nv);
      return console.log(`${id} recipe set. Next: ${cmd('build-index.js')}.`);
    }
    // function replacers: a recipe holding "$1" or "$&" ("$0 to $1,200K") is written as typed, never as a regex group
    const next = /\nrecipe:[^\n]*/.test(raw.split('-->')[0]) ? raw.replace(/\nrecipe:[^\n]*/, () => `\nrecipe: ${text}`) : raw.replace(/(\ndata:[^\n]*)/, (m, a) => `${a}\nrecipe: ${text}`);
    fs.writeFileSync(it.file, next);
    return console.log(`${id} recipe set. Next: ${cmd('build-index.js')}.`);
  }
  /* A saved item's name, when the script's guess is wrong: the header, the file name, the title and a slide's section id. */
  if (kind === 'rename') {
    const id = args[1], it = catalog().find(i => i.h.id === id);
    if (!it || !args[2]) stop('rename <id> <new-name>');
    const n = slug(args[2]);
    if (n === it.h.name) return console.log(`${id} is already ${n}.`);
    if (names.includes(n)) stop(`the name "${n}" is already used in the library`);
    if (it.isPiece) { const to = renameFolder(it, n); return console.log(`${id} renamed to ${n} (${path.basename(to)}/). Next: ${cmd('build-index.js')}.`); }
    if (it.file.endsWith('.visual.js')) {   // line 1 `// <id> <name> (<type>), from: ...` and the file name; the old preview goes (the build writes the new one)
      const raw = fs.readFileSync(it.file, 'utf8'), first = raw.split('\n')[0];
      const dest = path.join(path.dirname(it.file), `${id}-${n}.visual.js`);
      fs.writeFileSync(dest, raw.replace(first, first.replace(`${id} ${it.h.name} (`, `${id} ${n} (`)));
      fs.unlinkSync(it.file);
      const pv = it.file.replace(/\.visual\.js$/, '.preview.html');
      if (fs.existsSync(pv)) fs.unlinkSync(pv);
      return console.log(`${id} renamed to ${n} (${path.basename(dest)}). Next: ${cmd('build-index.js')}.`);
    }
    let t = fs.readFileSync(it.file, 'utf8');
    t = t.replace(/(<!-- ITEM\r?\n(?:[^\n]*\n)*?)name:[^\r\n]*/, (m, a) => `${a}name: ${n}`).replace(`<title>${id} ${it.h.name}</title>`, `<title>${id} ${n}</title>`);
    if (it.h.type === 'slide') t = t.replace(`<section id="${it.h.name}" data-component="${id}"`, `<section id="${n}" data-component="${id}"`);
    const to = path.join(path.dirname(it.file), `${id}-${n}.html`);
    fs.writeFileSync(to, t);
    fs.unlinkSync(it.file);
    return console.log(`${id} renamed to ${n} (${path.basename(to)}). Next: ${cmd('build-index.js')}.`);
  }
  stop('first argument: slide | chart (--deck) | report-section | dashboard-section | theme | new | purpose | recipe | rename (see the top of this file)');
}
module.exports = { visualFromHtml, previewPage, FRAME_LIST, LIB, SKILL, I, TYPES, PREFIX, GROUPS, DEFAULT_THEME, ECHARTS, ENGINE, KIT_CSS, CHART_CSS, CHART_BLOCK, WRAP_CSS, HOST_CSS, PERIOD, LISTS, readHeader, header, items, catalog, nextId, themeOf, fontsOf, tokensBlock, deckCss,
  slideItem, kitItem, visualItem, libraryForm, themeItem, neutralChart, neutralHtml, hash, isCode, echartsWords, CSV_JS };
if (require.main === module) cli();
