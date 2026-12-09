#!/usr/bin/env node

/**
 * The shared pieces build-index.js and build-gallery.js write from: where the library is, the item engine every preview
 * carries, the kit and chart styles, host.css, and the preview page of a .visual.js item. A module only; it saves nothing.
 * Items go into the library by hand (file copies and edits); build-index.js checks them and names every missed step.
 *
 * The library: --library <folder>, else design-library beside the .claude folder this skill sits in.
 * The lists that describe a library sit in <library>/support/: retired-ids.txt, original-samples.txt, project-words.txt, ids-seen.txt.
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
const LISTS = path.join(LIB, 'support');   // the lists that describe this library live in it: retired-ids.txt, original-samples.txt, project-words.txt, ids-seen.txt
const I = require(path.join(LIB, 'support', 'item.js'));

const ECHARTS = 'https://cdn.jsdelivr.net/npm/echarts@6.1.0/dist/echarts.min.js';
const TYPES = I.TYPES;
const PREFIX = { chart: 'CT', table: 'TB', 'hero card': 'HC', animation: 'AN', layout: 'LY', masthead: 'MH', shell: 'SH', control: 'CL', nav: 'NV', motion: 'MO', effect: 'FX', theme: 'TH', 'font-set': 'FS', 'card-frame': 'CF' };
const GROUPS = ['FR', 'EX', 'LV', 'CH', 'CP', 'BD', 'UN', 'DE', 'BK'];
const DEFAULT_THEME = I.DEFAULT_THEME;

/* ---------- header (the comment a preview page opens with) ---------- */
/* data: the data note (charts, tables, hero cards), recipe: how to shape the data first, when it needs it. support/using-items.md. */
const header = h => `<!-- ITEM\nid: ${h.id}\ntype: ${h.type}\nname: ${h.name}\npurpose: ${h.purpose}\nfrom: ${h.from}\n${h.data ? `data: ${h.data}\n` : ''}${h.recipe ? `recipe: ${h.recipe}\n` : ''}-->`;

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

/* ---------- a visual's file and its generated preview (references/piece-folders.md, "A visual: one file") ---------- */
const PREVIEW_FRAME = {"chart": "html, body { margin: 0; height: 100%; overflow: hidden; background: var(--paper); color: var(--ink); font-family: var(--body-font); }\n.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 36px; display: flex; flex-direction: column; gap: 10px; }\n.fit h2 { margin: 0; font: var(--heading-weight) 24px var(--heading-font); color: var(--navy); }\n.fit p { margin: 0; font-size: 15px; color: var(--muted); }\n.chart { position: relative; flex: 1; min-height: 0; }\n.source { display: none; }", "kit": "html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }\n.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 14px; }\n.chart { position: relative; flex: 1; min-height: 0; }\n.source { display: none; }\n.fit > p.basis { margin: 0; font-size: 11px; font-weight: 600; line-height: 1.5; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }", "animation": "html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }\n.fit { width: 960px; height: 540px; transform-origin: 0 0; box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 14px; }\n.chart { position: relative; flex: 1; min-height: 0; }\n.source { display: none; }"};
/* The preview page of a .visual.js item: the old self-contained page (engine, tokens, kit, the item's css, script and sample rows). Written by build-index.js. */
function previewPage(it) {
  const h = it.h, pg = I.visualPage(h, it.script, it.ex), kind = h.type === 'chart' ? 'chart' : h.type === 'animation' ? 'animation' : 'kit';
  const own = `<style id="item-css">\n${pg.css}\n</style>`;
  const head = kind === 'chart' ? `<style id="frame">\n${PREVIEW_FRAME.chart}\n</style>\n<style id="chart-css">\n${CHART_BLOCK()}\n</style>\n${own}${pg.libs}`
    : `<style id="kit-css">\n${KIT_CSS}\n</style>\n<style id="frame">\n${PREVIEW_FRAME[kind]}\n</style>\n${own}`;
  const html = page(h, themeOf(), head, pg.body + (pg.js && kind !== 'chart' ? `\n<script id="item-js">\n${pg.js}\n</script>` : ''), h.type === 'animation');
  return html.replace('<!doctype html>\n', '<!doctype html>\n<!-- generated: do not edit, do not copy -->\n');
}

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

/* a short fingerprint of a text (the gallery keys theme fonts by it) */
const crypto = require("crypto");
const hash = w => crypto.createHash('sha256').update(String(w).trim().toLowerCase()).digest('hex').slice(0, 16);

module.exports = { previewPage, FRAME_LIST, LIB, SKILL, I, TYPES, PREFIX, GROUPS, DEFAULT_THEME, ECHARTS, ENGINE, KIT_CSS, CHART_CSS, CHART_BLOCK, WRAP_CSS, HOST_CSS, LISTS, header, themeOf, fontsOf, tokensBlock, deckCss, hash };
