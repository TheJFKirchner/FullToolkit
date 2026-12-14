#!/usr/bin/env node

/**
 * Writes the library's gallery.html: one self-contained page, opened by double-click from disk (file://).
 * Called by build-index.js after its checks. No dependencies, no browser.
 *
 *   node build-gallery.js [--out <file>]     by itself: writes the page (default <library>/gallery.html); nothing else is touched
 *   require('./build-gallery.js')({ S, items, order, react })   ->  { file, bytes }
 *     S      build-parts.js (library folder, tokens, theme fonts, item.js as S.I)
 *     items  every item to show, in library order (type, then id): { file, rel, text, h }. A piece (themes, shells, mastheads,
 *            navs, motions ...) carries its page as text (pieces.js previewOf) and folderRel names the item; a theme also carries
 *            theme ({ css, series }) and fonts (its theme-fonts.css). A .jsx item has react: true.
 *     order  the type names, in the order the index lists them
 *     react  { dashboard, deck }: the one page each that draws every .jsx item of that kind (support/react-draw.js buildAll), or null
 *
 * Every picture is inside the page: no previews folder, no server. Each card's iframe and the pop-up's take their item's page as
 * srcdoc: a .visual.js item's page (build-parts.js previewPage, its engine loaded from support/item-engine.js), a piece's page, or
 * for a .jsx item the one page of its kind with window.__ITEM set to its id. Links in a page ("../support/...") are rewritten to
 * the library folder, the gallery's own (item.js pageAt). The engine reads #grid and #theme= from window.__itemHash there.
 *
 * The page is a frame around true items: every card runs its item live (an iframe, in the chosen theme), but only
 * the cards on or near the screen, and only a few at once:
 *   - a card starts when it has been near the screen for a moment (a fast scroll past starts nothing), from a queue
 *     that loads a couple at a time, when the page is idle;
 *   - a card is released shortly after it leaves the screen; at most about one screenful is alive (columns x rows
 *     that fit the window), so a normal desktop window holds 8 to 12;
 *   - until its item is ready a card shows a still placeholder at the preview's exact size (id and type on a tile
 *     in the theme's paper), so nothing moves when the item fades in.
 *   - the pop-up: one iframe, made only once the open animation has finished (opacity and transform only, about
 *     180 ms), shown over a still placeholder and faded in when ready, removed on close. Previous / next swap the
 *     item without replaying the animation. While it is open the grid starts nothing and drops cards still loading.
 * Nothing blurs what is behind it except the thin sticky top bar; the pop-up and its scrim are plain translucent
 * fills, and the coloured backdrop is one still, composited layer.
 *
 * Messages to items (the item engine's protocol, unchanged): { theme } restyles, { replay: true } replays under
 * the autoplay rules, { replay: true, explicit: true } plays whatever the motion setting. From an item:
 * { escape: true } (Escape pressed inside it) closes the pop-up. Live cards and the pop-up load the item with
 * #grid, which leaves out the item's own Replay strip; the pop-up has its own Replay button.
 *
 * Links: gallery.html#open=CT-34, #theme=TH-02, #frame=<card frame name> (hero cards, tables), #fontset=<font set name>, #type=chart, #lib=ECharts, #sort=name, #q=bars, #mode=light
 * (any combination joined with &) open the page in that state.
 */

const fs = require('fs');
const path = require('path');

/* JSON safe inside a <script> */
const js = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16));

/* A visual script's header (.claude/reference/design-library/writing-a-chart.md): every line down to the first that is not blank, a // comment or a const holding a JSON value.
   Lines 1 and 2 of a copy (provenance, data note) are not in the item's own script, so the header is only its consts and any recipe, loads or maps comments. */
function visualOf(i) {
  const m = i.text.replace(/<script id="item-engine">[\s\S]*?<\/script>/, '').match(/<script type="text\/x-visual">\n?([\s\S]*?)<\/script>/);
  if (!m) return '';
  const out = [];
  for (const line of m[1].replace(/\r\n?/g, '\n').split('\n')) {
    const t = line.trim();
    if (t && !/^\/\//.test(t) && !/^const\s+[\w$]+\s*=\s*(["'[\d-]|null\b)/.test(t)) break;
    out.push(line.replace(/\s+$/, ''));
  }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  return out.join('\n');
}

module.exports = function buildGallery({ S, items, order, out, react }) {
  const I = S.I;
  /* A theme's embedded font is held once (themes that share a font share one copy) and sent with its tokens. */
  const FONTS = {};
  const themes = items.filter(i => i.h.type === 'theme').map(i => {
    const f = i.fonts !== undefined ? i.fonts.replace(/^\/\*[^\n]*\*\/\n/, '') : S.fontsOf(i.h.id), key = f ? S.hash(f) : '';
    if (f) FONTS[key] = f;
    return { id: i.h.id, name: i.h.name, purpose: i.h.purpose, font: key, pair: i.h.fonts || '',
      theme: i.theme || JSON.parse(i.text.match(/<script type="application\/json" id="theme">([\s\S]*?)<\/script>/)[1]) };
  });
  /* Card frames and font sets: the items themselves, css sent to a live item as a theme's tokens are (frame.css, fonts.css) */
  const cssOf = (t, file) => i => ({ id: i.h.id, name: i.h.name, purpose: i.h.purpose, css: I.bodyOf((i.piece && i.piece.read(file)) || '').trim() });   // without its top comment lines
  const frames = items.filter(i => i.h.type === 'card-frame').map(cssOf('card-frame', 'frame.css'));
  const fontsets = items.filter(i => i.h.type === 'font-set').map(cssOf('font-set', 'fonts.css'));
  const moves = i => i.h.type === 'animation' || /\bdata-animate\b/.test(i.text.replace(/<script id="item-engine">[\s\S]*?<\/script>/, ''));
  /* each item's page, as the gallery opens it (links from the library folder); the engine from support/item-engine.js, not inline */
  const inline = `<script id="item-engine">\n${S.ENGINE}\n</script>`;
  const docOf = i => i.react ? null : I.pageAt(i.src !== undefined ? S.previewPage(i).split(inline).join('<script src="../support/item-engine.js"></script>') : i.text, '');
  const DOCS = items.map(docOf);
  const REACT = { dashboard: (react && react.dashboard) || null, deck: (react && react.deck) || null };
  const data = items.map(i => {
    const o = { id: i.h.id, name: i.h.name, type: i.h.type, from: i.h.from || '', purpose: i.h.purpose || '', src: i.src !== undefined || i.react ? i.rel : '', folder: i.react ? '' : i.itemRel || '', library: I.libraryOf(i) };
    if (i.react) o.react = i.h.type === 'slide' ? 'deck' : 'dashboard';
    if (moves(i)) o.moves = 1;
    if (i.h.data) { o.data = i.h.data; o.slots = (I.parseNote(i.h.data) || []).filter(s => !s.bad); }
    if (i.h.recipe) o.recipe = i.h.recipe;
    const vs = visualOf(i);   // a converted item: its preview is the item's own page drawing its visual script; the pop-up lists the header
    if (vs) { o.visual = 1; o.header = vs; }
    if (i.h.fits) o.fits = i.h.fits;
    if (i.h.acts) o.acts = i.h.acts;
    if ((i.h.type === 'hero card' || i.h.type === 'table') && i.h.frames) o.frames = i.h.frames;
    if (i.h.type === 'slide' && !i.react) o.spots = I.spotsOf(I.blockOf(i.text));
    return o;
  });
  const libs = [...new Set(data.map(d => d.library))].sort((a, b) => (a === I.PLAIN_LIBRARY) - (b === I.PLAIN_LIBRARY) || a.localeCompare(b));
  const html = page({ themes, frames, fontsets, FONTS, data, order, libs, plain: I.PLAIN_LIBRARY, DOCS, REACT });
  const file = out || path.join(S.LIB, 'gallery.html');
  fs.writeFileSync(file, html);
  return { file, bytes: Buffer.byteLength(html) };
};

const ICON = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>',
  chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  empty: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8.5 8.5l5 5M13.5 8.5l-5 5"/></svg>'
};

function page({ themes, frames, fontsets, FONTS, data, order, libs, plain, DOCS, REACT }) {
  return `<!doctype html>
<html lang="en" data-mode="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Design library</title>
<meta name="color-scheme" content="dark light">
<style>
/* The frame's own colours: never the items' tokens. Items keep their theme and their own background. */
:root {
  --font: "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif;
  --mono: "Cascadia Mono", "Cascadia Code", Consolas, "SF Mono", Menlo, monospace;
  --ease: cubic-bezier(.2, .8, .2, 1);
  --r-lg: 20px; --r-md: 14px; --r-sm: 10px;
}
html[data-mode="dark"] {
  color-scheme: dark;
  --bg: #070a12;
  --blob-1: rgba(99, 102, 241, .42); --blob-2: rgba(20, 184, 166, .30); --blob-3: rgba(217, 70, 239, .22); --blob-4: rgba(56, 189, 248, .18);
  --dots: rgba(255, 255, 255, .06);
  --glass: rgba(22, 28, 45, .52); --glass-2: rgba(30, 38, 60, .62); --glass-hi: rgba(255, 255, 255, .07);
  --card: rgba(26, 32, 52, .74); --solid: rgba(24, 30, 48, .9);
  --line: rgba(255, 255, 255, .10); --line-2: rgba(255, 255, 255, .18);
  --text: #eef1f8; --text-2: #a9b3c8; --text-3: #8591a8;
  --accent: #a5b4fc; --accent-ink: #0b1020; --accent-bg: rgba(129, 140, 248, .20); --accent-line: rgba(165, 180, 252, .55);
  --focus: #c7d2fe;
  --shadow: 0 18px 50px -18px rgba(0, 0, 0, .75), 0 2px 8px rgba(0, 0, 0, .3);
  --shadow-hi: 0 26px 60px -20px rgba(0, 0, 0, .85), 0 0 0 1px rgba(165, 180, 252, .35), 0 0 36px -8px rgba(129, 140, 248, .45);
  --scrim: rgba(3, 5, 10, .72);
  /* the pop-up's glass look, with no real blur: a near-opaque gradient fill (no blur, so what is behind must not show), a light inner edge, a soft shadow */
  --panel-a: rgba(34, 42, 66, .985); --panel-b: rgba(18, 23, 38, .99); --panel-edge: rgba(255, 255, 255, .09);
  --panel-shadow: 0 30px 80px -20px rgba(0, 0, 0, .8), 0 0 0 1px rgba(255, 255, 255, .08);
  --lib-echarts-bg: rgba(45, 212, 191, .16); --lib-echarts-fg: #7af0dc; --lib-echarts-line: rgba(45, 212, 191, .38);
  --lib-plain-bg: rgba(148, 163, 184, .14); --lib-plain-fg: #cbd5e1; --lib-plain-line: rgba(148, 163, 184, .30);
  --lib-other-bg: rgba(244, 114, 182, .16); --lib-other-fg: #f9a8d4; --lib-other-line: rgba(244, 114, 182, .38);
}
html[data-mode="light"] {
  color-scheme: light;
  --bg: #e9edf6;
  --blob-1: rgba(99, 102, 241, .30); --blob-2: rgba(20, 184, 166, .24); --blob-3: rgba(236, 72, 153, .18); --blob-4: rgba(56, 189, 248, .22);
  --dots: rgba(15, 23, 42, .06);
  --glass: rgba(255, 255, 255, .55); --glass-2: rgba(255, 255, 255, .72); --glass-hi: rgba(255, 255, 255, .7);
  --card: rgba(255, 255, 255, .66); --solid: rgba(255, 255, 255, .92);
  --line: rgba(15, 23, 42, .09); --line-2: rgba(15, 23, 42, .16);
  --text: #0f172a; --text-2: #3f4b60; --text-3: #5b667a;
  --accent: #4338ca; --accent-ink: #ffffff; --accent-bg: rgba(79, 70, 229, .12); --accent-line: rgba(67, 56, 202, .45);
  --focus: #4338ca;
  --shadow: 0 18px 44px -20px rgba(30, 41, 80, .35), 0 2px 6px rgba(30, 41, 80, .08);
  --shadow-hi: 0 26px 56px -22px rgba(30, 41, 80, .45), 0 0 0 1px rgba(67, 56, 202, .30), 0 0 30px -10px rgba(99, 102, 241, .45);
  --scrim: rgba(22, 30, 50, .42);
  --panel-a: rgba(255, 255, 255, .99); --panel-b: rgba(240, 244, 251, .985); --panel-edge: rgba(255, 255, 255, .9);
  --panel-shadow: 0 30px 80px -24px rgba(15, 23, 42, .5), 0 0 0 1px rgba(15, 23, 42, .1);
  --lib-echarts-bg: rgba(13, 148, 136, .12); --lib-echarts-fg: #0f766e; --lib-echarts-line: rgba(13, 148, 136, .35);
  --lib-plain-bg: rgba(71, 85, 105, .10); --lib-plain-fg: #334155; --lib-plain-line: rgba(71, 85, 105, .25);
  --lib-other-bg: rgba(219, 39, 119, .10); --lib-other-fg: #9d174d; --lib-other-line: rgba(219, 39, 119, .30);
}
* { box-sizing: border-box; }
html { background: var(--bg); }
body { margin: 0; min-height: 100vh; font: 14px/1.45 var(--font); color: var(--text); background: transparent; -webkit-font-smoothing: antialiased; }
/* backdrop: soft colour fields and a faint dot grid, each a still fixed layer of its own (will-change keeps it
   composited, so it is painted once and scrolling never repaints it; nothing on it animates) */
body::before, body::after { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; will-change: transform; contain: strict; }
body::before {
  background:
    radial-gradient(42vw 42vw at 8% 4%, var(--blob-1), transparent 70%),
    radial-gradient(38vw 38vw at 96% 12%, var(--blob-2), transparent 70%),
    radial-gradient(46vw 40vw at 78% 104%, var(--blob-3), transparent 70%),
    radial-gradient(36vw 36vw at 18% 92%, var(--blob-4), transparent 70%),
    var(--bg);
}
body::after { background-image: radial-gradient(var(--dots) 1px, transparent 1.4px); background-size: 22px 22px; -webkit-mask-image: linear-gradient(to bottom, #000, transparent 85%); mask-image: linear-gradient(to bottom, #000, transparent 85%); }
.glass { background: var(--glass); border: 1px solid var(--line); box-shadow: var(--shadow), inset 0 1px 0 var(--glass-hi); }
/* Real blur only behind the sticky top bar (its dock layer, below) and the small theme menu. Cards, the pop-up and
   its scrim are plain translucent fills: a blur under anything that animates or scrolls is redrawn every frame. */
.blur { -webkit-backdrop-filter: blur(22px) saturate(160%); backdrop-filter: blur(22px) saturate(160%); }
.empty.glass, .toast.glass { background: var(--solid); }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* ---------- dock: title bar and filters ---------- */
.dock { position: sticky; top: 0; z-index: 10; padding: 12px 24px 0; }
/* cards scrolling up pass under a soft fade, not a hard edge above the bar */
.dock::before { content: ""; position: absolute; inset: 0 0 -22px; z-index: -1; pointer-events: none; background: color-mix(in srgb, var(--bg) 45%, transparent); -webkit-backdrop-filter: blur(18px) saturate(140%); backdrop-filter: blur(18px) saturate(140%); -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 26px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 26px), transparent); }
.bar { display: flex; align-items: center; gap: 12px 18px; flex-wrap: wrap; padding: 10px 12px 10px 14px; border-radius: var(--r-lg); }
.brand { display: flex; align-items: center; gap: 12px; margin-right: auto; min-width: 0; }
.logo { width: 38px; height: 38px; border-radius: 11px; flex: none; position: relative; background: conic-gradient(from 200deg, #818cf8, #2dd4bf, #f472b6, #818cf8); box-shadow: 0 6px 18px -6px rgba(129, 140, 248, .7); }
.logo::after { content: ""; position: absolute; inset: 9px; border-radius: 5px; background: var(--bg); opacity: .85; box-shadow: inset 6px 0 0 -3px rgba(255,255,255,.0); }
.logo::before { content: ""; position: absolute; z-index: 1; left: 14px; right: 14px; top: 14px; bottom: 14px; border-radius: 2px; background: linear-gradient(135deg, #a5b4fc, #5eead4); }
h1 { margin: 0; font-size: 17px; font-weight: 650; letter-spacing: -.01em; }
.sub { margin: 1px 0 0; font-size: 12.5px; color: var(--text-2); white-space: nowrap; }
.search { position: relative; flex: 1 1 320px; max-width: 520px; display: flex; align-items: center; }
.search svg { position: absolute; left: 13px; color: var(--text-3); pointer-events: none; }
.search input { width: 100%; height: 42px; padding: 0 44px 0 40px; border-radius: 12px; border: 1px solid var(--line); background: var(--glass-2); color: var(--text); outline: none; transition: border-color .2s, box-shadow .2s, background-color .4s; }
.search input::placeholder { color: var(--text-3); }
.search input:focus { border-color: var(--accent-line); box-shadow: 0 0 0 4px var(--accent-bg); }
.search input::-webkit-search-cancel-button { filter: grayscale(1); opacity: .6; }
.search kbd { position: absolute; right: 10px; font: 600 11px var(--mono); color: var(--text-3); border: 1px solid var(--line-2); border-radius: 6px; padding: 2px 7px; pointer-events: none; transition: opacity .2s; }
.search input:focus ~ kbd, .search input:not(:placeholder-shown) ~ kbd { opacity: 0; }
.right { display: flex; align-items: center; gap: 8px; }
.btn { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 14px; border-radius: 11px; border: 1px solid var(--line); background: var(--glass-2); color: var(--text); font-weight: 600; font-size: 13.5px; white-space: nowrap; text-decoration: none; transition: background-color .2s, border-color .2s, transform .15s var(--ease), color .2s; }
.btn:hover { border-color: var(--line-2); background: var(--accent-bg); }
.btn:active { transform: scale(.97); }
.btn.icon { width: 40px; padding: 0; justify-content: center; }
.btn.pri { background: var(--accent); color: var(--accent-ink); border-color: transparent; }
.btn.pri:hover { filter: brightness(1.08); background: var(--accent); }
.btn[disabled] { opacity: .45; cursor: default; }
.tl { font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--text-3); }
.swatch { display: inline-flex; align-items: center; gap: 0; height: 20px; padding: 0 4px; border-radius: 6px; box-shadow: 0 0 0 1px var(--line-2); }
.swatch i { width: 8px; height: 8px; border-radius: 50%; margin: 0 1.5px; }
#mode .moon { display: none; } html[data-mode="light"] #mode .sun { display: none; } html[data-mode="light"] #mode .moon { display: block; }

.filters { margin-top: 8px; padding: 8px 14px; border-radius: var(--r-lg); display: flex; flex-direction: column; gap: 6px; }
.frow { display: flex; align-items: center; gap: 10px 14px; flex-wrap: wrap; min-width: 0; }
.lab { font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--text-3); width: 58px; flex: none; }
.chips { display: flex; gap: 6px; flex-wrap: wrap; min-width: 0; }
.chip { display: inline-flex; align-items: center; gap: 7px; height: 31px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text-2); font-size: 13px; font-weight: 600; transition: background-color .2s, color .2s, border-color .2s, transform .15s var(--ease); }
.chip:hover { color: var(--text); border-color: var(--line-2); background: var(--glass-hi); }
.chip:active { transform: scale(.96); }
.chip[aria-pressed="true"] { background: var(--accent); border-color: transparent; color: var(--accent-ink); }
.chip .n { font: 600 11px var(--mono); opacity: .75; }
.spacer { flex: 1; }
.sort { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; color: var(--text-2); }
.sort select { height: 32px; border-radius: 9px; border: 1px solid var(--line); background: var(--glass-2); padding: 0 28px 0 10px; color: var(--text); appearance: none; -webkit-appearance: none; background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 15px) 50%, calc(100% - 10px) 50%; background-size: 5px 5px; background-repeat: no-repeat; }
.count { font-size: 12.5px; color: var(--text-2); font-variant-numeric: tabular-nums; min-width: 110px; text-align: right; }
.count b { color: var(--text); font-weight: 650; }

/* ---------- grid ---------- */
main { padding: 22px 24px 70px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }
/* a card: plain translucent fill, no blur behind it. Only transform and opacity animate: the raised look on hover is
   a layer of its own (::before) that fades in. */
.card { position: relative; display: flex; flex-direction: column; border-radius: var(--r-lg); padding: 10px; background: var(--card); border: 1px solid var(--line); box-shadow: var(--shadow), inset 0 1px 0 var(--glass-hi); transition: transform .28s var(--ease); }
.card::before { content: ""; position: absolute; inset: -1px; border-radius: inherit; pointer-events: none; box-shadow: var(--shadow-hi); opacity: 0; transition: opacity .28s var(--ease); }
.card[hidden] { display: none; }
/* No content-visibility on cards: measured, laying out and painting each card as it scrolls in cost more on a slow
   machine than laying out all of them once. */
.card:hover, .card:focus-within { transform: translateY(-4px); }
.card:hover::before, .card:focus-within::before { opacity: 1; }
/* the preview: the item itself, in the chosen theme, on its own background; nothing drawn over it. Until it is
   ready, a still placeholder of the same size: the id and type on a tile in the theme's paper (no shimmer). */
.pv { position: relative; aspect-ratio: 16 / 9; border-radius: var(--r-md); overflow: hidden; background: var(--pv-bg, #fff); box-shadow: 0 0 0 1px var(--line); isolation: isolate; }
.pv iframe, .stage iframe { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; border: 0; opacity: .01; transition: opacity .25s var(--ease); }   /* .01, not 0: drawn (so ready to show) but unseen */
.pv iframe { pointer-events: none; }
.ready .pv iframe, .stage.ready iframe { opacity: 1; }
.ph { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; color: var(--pv-muted, #5b6770);
  background: linear-gradient(150deg, color-mix(in srgb, var(--pv-band, #002d72) 9%, var(--pv-bg, #fff)), color-mix(in srgb, var(--pv-band, #002d72) 3%, var(--pv-bg, #fff))); }
.ph b { font: 650 15px var(--mono); letter-spacing: .03em; color: var(--pv-ink, #1f2a37); opacity: .8; }
.ph span { font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.stage .ph b { font-size: 22px; }
.stage .ph span { font-size: 13px; }
.meta { padding: 12px 6px 4px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.mrow { display: flex; align-items: center; gap: 8px; min-width: 0; }
.id { font: 650 12px var(--mono); color: var(--accent); background: var(--accent-bg); padding: 3px 7px; border-radius: 6px; letter-spacing: .02em; white-space: nowrap; }
.type { font-size: 11px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: var(--text-3); white-space: nowrap; }
.lib { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 9px; border-radius: 999px; font-size: 11.5px; font-weight: 650; white-space: nowrap; border: 1px solid var(--lib-plain-line); background: var(--lib-plain-bg); color: var(--lib-plain-fg); }
.lib::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.lib.echarts { border-color: var(--lib-echarts-line); background: var(--lib-echarts-bg); color: var(--lib-echarts-fg); }
.lib.other { border-color: var(--lib-other-line); background: var(--lib-other-bg); color: var(--lib-other-fg); }
.nm { margin: 0; font-size: 15px; font-weight: 650; letter-spacing: -.005em; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pu { margin: 0; font-size: 12.5px; color: var(--text-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.9em; }
.motion { font-size: 11px; font-weight: 650; color: var(--text-3); white-space: nowrap; }
.hit { position: absolute; inset: 0; z-index: 2; border: 0; padding: 0; background: transparent; border-radius: var(--r-lg); }
.hit:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.empty { margin: 40px auto 0; max-width: 460px; padding: 36px 28px; border-radius: var(--r-lg); text-align: center; }
.empty[hidden] { display: none; }
.empty svg { width: 40px; height: 40px; color: var(--accent); stroke-width: 1.6; }
.empty h2 { margin: 10px 0 4px; font-size: 18px; }
.empty p { margin: 0 0 18px; color: var(--text-2); }

/* ---------- theme menu ---------- */
.menu { position: fixed; inset: auto; margin: 0; padding: 8px; width: 290px; border-radius: 16px; color: var(--text); background: var(--glass-2); }
.menu:popover-open { animation: menu-in .22s var(--ease); }
@keyframes menu-in { from { opacity: 0; transform: translateY(-6px) scale(.98); } }
.menu h3 { margin: 4px 8px 8px; font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--text-3); }
.opt { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 10px; border: 0; border-radius: 10px; background: transparent; text-align: left; transition: background-color .15s; }
.opt:hover, .opt:focus-visible { background: var(--accent-bg); }
.opt[aria-checked="true"] { background: var(--accent-bg); box-shadow: inset 0 0 0 1px var(--accent-line); }
.opt .t { display: flex; flex-direction: column; min-width: 0; }
.opt .t b { font-size: 13.5px; font-weight: 650; }
.opt .t span { font: 600 11px var(--mono); color: var(--text-3); }
.mini { width: 54px; height: 34px; border-radius: 7px; flex: none; position: relative; overflow: hidden; box-shadow: 0 0 0 1px var(--line-2); }
.mini .band { position: absolute; left: 0; right: 0; top: 0; height: 9px; }
.mini .dots { position: absolute; left: 6px; bottom: 6px; display: flex; gap: 3px; align-items: flex-end; }
.mini .dots i { width: 6px; border-radius: 1px; }

/* ---------- pop-up ---------- */
dialog.pop { padding: 0; border: 0; margin: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none; background: transparent; color: var(--text); display: none; }
dialog.pop.warm:not([open]) { display: flex; align-items: center; justify-content: center; padding: 24px; position: fixed; inset: 0; z-index: -1; opacity: .01; pointer-events: none; }
dialog.pop[open] { display: flex; align-items: center; justify-content: center; padding: 24px; }
/* the scrim: a plain translucent layer (no blur). The open and close animations move only opacity and transform,
   so the compositor runs them alone; the live item is made only after the open animation has finished. */
dialog.pop::backdrop { background: var(--scrim); }
dialog.pop.opening::backdrop { animation: fade-in .18s var(--ease); }
dialog.pop.opening .panel { animation: pop-in .18s var(--ease); }
/* closing: the dialog is closed at once (so the page's own restyle happens before the animation, not at its end)
   and stays drawn, unblocking nothing, while it fades out with a scrim of its own */
dialog.pop.closing:not([open]) { display: flex; align-items: center; justify-content: center; padding: 24px; position: fixed; inset: 0; z-index: 100; background: var(--scrim); pointer-events: none; animation: fade-out .15s var(--ease) forwards; }
dialog.pop.closing .panel { animation: pop-out .15s var(--ease) forwards; }
@keyframes fade-in { from { opacity: 0; } }
@keyframes fade-out { to { opacity: 0; } }
@keyframes pop-in { from { opacity: 0; transform: translateY(10px) scale(.975); } }
@keyframes pop-out { to { opacity: 0; transform: translateY(6px) scale(.985); } }
.panel { width: min(1500px, 100%); max-height: 100%; display: flex; flex-direction: column; border-radius: 24px; overflow: hidden; border: 1px solid var(--line);
  background: linear-gradient(160deg, var(--panel-a), var(--panel-b)); box-shadow: var(--panel-shadow), inset 0 1px 0 var(--panel-edge); }
.opening .panel, .closing .panel { will-change: transform, opacity; }
.phead { display: flex; align-items: center; gap: 12px 16px; flex-wrap: wrap; padding: 14px 16px 12px 20px; border-bottom: 1px solid var(--line); }
.ptitle { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-right: auto; min-width: 0; }
.ptitle h2 { margin: 0; font-size: 19px; font-weight: 650; letter-spacing: -.01em; }
.ptitle .id { font-size: 13px; }
.ptitle .lib { margin-left: 0; }
.ptools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ptools .sep { width: 1px; height: 26px; background: var(--line-2); margin: 0 2px; }
.pbody { display: grid; grid-template-columns: minmax(0, 1fr) 330px; min-height: 0; flex: 1; }
.stagewrap { padding: 18px; display: flex; align-items: center; justify-content: center; min-width: 0; min-height: 0; }
.stage { position: relative; width: min(100%, calc((100dvh - 190px) * 16 / 9)); aspect-ratio: 16 / 9; border-radius: 16px; overflow: hidden; background: var(--pv-bg, #fff); box-shadow: 0 0 0 1px var(--line-2), 0 24px 60px -24px rgba(0, 0, 0, .6); isolation: isolate; }
.side { border-left: 1px solid var(--line); padding: 18px 20px 20px; overflow: auto; display: flex; flex-direction: column; gap: 18px; transition: opacity .25s var(--ease); }
.side.swap { opacity: 0; }
.side h3 { margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--text-3); }
.side p { margin: 0; color: var(--text); font-size: 14px; }
.side .soft { color: var(--text-2); }
.slots { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.slots li { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 7px 10px; border-radius: 10px; background: var(--glass-hi); border: 1px solid var(--line); }
.slots code { font: 650 12.5px var(--mono); color: var(--text); margin-right: auto; }
.tag { font-size: 11px; font-weight: 650; padding: 2px 7px; border-radius: 6px; background: var(--accent-bg); color: var(--accent); }
.tag.k { background: transparent; color: var(--text-2); box-shadow: inset 0 0 0 1px var(--line-2); }
.spots { display: flex; flex-wrap: wrap; gap: 6px; }
.code { margin: 0; padding: 9px 11px; border-radius: 10px; background: var(--glass-hi); border: 1px solid var(--line); font: 12px/1.55 var(--mono); color: var(--text); white-space: pre; overflow-x: auto; }
.facts { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; margin: 0; font-size: 13.5px; }
.facts dt { color: var(--text-3); font-weight: 600; }
.facts dd { margin: 0; color: var(--text); min-width: 0; overflow-wrap: anywhere; }
.facts code { font: 12px var(--mono); }
.hint { margin-top: auto; font-size: 12px; color: var(--text-3); }
.hint kbd { font: 600 11px var(--mono); border: 1px solid var(--line-2); border-radius: 5px; padding: 1px 6px; color: var(--text-2); }
.note { font-size: 12px; color: var(--text-2); }
.toast { position: fixed; left: 50%; bottom: 28px; z-index: 50; transform: translate(-50%, 20px); opacity: 0; padding: 10px 16px; border-radius: 12px; font-weight: 600; pointer-events: none; transition: opacity .25s var(--ease), transform .25s var(--ease); }
.toast.on { opacity: 1; transform: translate(-50%, 0); }

@media (max-width: 1100px) {
  .pbody { grid-template-columns: 1fr; overflow: auto; }
  .side { border-left: 0; border-top: 1px solid var(--line); }
  .stage { width: 100%; }
}
@media (max-width: 720px) {
  .dock { position: relative; padding: 10px 12px 0; }
  .dock::before { display: none; }
  main { padding: 16px 12px 50px; }
  .bar { padding: 10px; }
  .search { order: 3; flex-basis: 100%; max-width: none; }
  .search kbd { display: none; }
  .lab { width: auto; }
  .chips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
  .count { min-width: 0; }
  .grid { grid-template-columns: 1fr; gap: 14px; }
  dialog.pop[open] { padding: 8px; }
  .panel { border-radius: 18px; }
  .phead { padding: 12px; }
  .stagewrap { padding: 10px; }
  .btn .wide { display: none; }
  .btn:has(.wide) { width: 40px; padding: 0; justify-content: center; }
  .ptools { gap: 6px; }
  .ptools .sep { display: none; }
  .ptitle h2 { font-size: 17px; }
}
@media (max-width: 560px) {
  #theme-btn .tl { display: none; }
  .right { flex-wrap: wrap; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; }
  .card:hover, .card:focus-within { transform: none; }
}
</style></head><body>
<a class="sr" href="#grid">Skip to the items</a>
<div class="dock">
<header class="bar glass">
  <div class="brand"><span class="logo" aria-hidden="true"></span><div><h1>Design library</h1><p class="sub" id="sub"></p></div></div>
  <div class="search">${ICON.search}<input id="q" type="search" placeholder="Search id, name or purpose" aria-label="Search by id, name or purpose" autocomplete="off" spellcheck="false"><kbd>/</kbd></div>
  <div class="right">
    <button type="button" class="btn" id="theme-btn" popovertarget="themes" aria-haspopup="true" aria-expanded="false" aria-label="Item theme"><span class="tl">Theme</span><span class="swatch" id="theme-sw" aria-hidden="true"></span><span id="theme-name"></span>${ICON.chev}</button>
    <button type="button" class="btn" id="frame-btn" popovertarget="frames" aria-haspopup="true" aria-expanded="false" hidden><span id="frame-name"></span>${ICON.chev}</button>
    <button type="button" class="btn" id="fontset-btn" popovertarget="fontsets" aria-haspopup="true" aria-expanded="false" hidden><span id="fontset-name"></span>${ICON.chev}</button>
    <button type="button" class="btn icon" id="mode" aria-label="Switch the frame to light">${ICON.sun.replace('<svg', '<svg class="sun"')}${ICON.moon.replace('<svg', '<svg class="moon"')}</button>
  </div>
</header>
<section class="filters glass" aria-label="Filters">
  <div class="frow"><span class="lab" id="lab-type">Type</span><div class="chips" id="types" role="group" aria-labelledby="lab-type"></div></div>
  <div class="frow"><span class="lab" id="lab-lib">Library</span><div class="chips" id="libs" role="group" aria-labelledby="lab-lib"></div>
    <span class="spacer"></span>
    <label class="sort">Sort <select id="sort"><option value="type">Type</option><option value="id">Id</option><option value="name">Name</option><option value="library">Library</option></select></label>
    <span class="count" id="count" aria-live="polite"></span></div>
</section>
</div>
<main>
<div class="grid" id="grid" role="list" aria-label="Items"></div>
<div class="empty glass" id="empty" hidden>${ICON.empty}<h2>Nothing matches</h2><p id="empty-why">No item fits this search and these filters.</p><button type="button" class="btn pri" id="reset">Clear search and filters</button></div>
</main>
<div class="menu glass blur" id="themes" popover role="dialog" aria-label="Item theme"><h3>Item theme</h3><div id="theme-list" role="radiogroup" aria-label="Item theme"></div></div>
<div class="menu glass blur" id="frames" popover role="dialog" aria-label="Card frame"><h3>Card frame (hero cards, tables)</h3><div id="frame-list" role="radiogroup" aria-label="Card frame"></div></div>
<div class="menu glass blur" id="fontsets" popover role="dialog" aria-label="Font set"><h3>Font set</h3><div id="fontset-list" role="radiogroup" aria-label="Font set"></div></div>
<dialog class="pop" id="pop" aria-labelledby="p-name">
<div class="panel">
  <div class="phead">
    <div class="ptitle"><span class="id" id="p-id"></span><h2 id="p-name"></h2><span class="type" id="p-type"></span><span class="lib" id="p-lib"></span></div>
    <div class="ptools">
      <button type="button" class="btn" id="p-replay" aria-label="Replay the motion" hidden>${ICON.replay}<span class="wide" aria-hidden="true">Replay</span></button>
      <button type="button" class="btn" id="p-copy" aria-label="Copy the id">${ICON.copy}<span class="wide" id="p-copy-t">Copy id</span></button>
      <button type="button" class="btn" id="p-open">${ICON.open}<span class="wide">Open by itself</span><span class="sr"> (new tab)</span></button>
      <span class="sep" aria-hidden="true"></span>
      <button type="button" class="btn icon" id="p-prev" aria-label="Previous item">${ICON.left}</button>
      <button type="button" class="btn icon" id="p-next" aria-label="Next item">${ICON.right}</button>
      <button type="button" class="btn icon" id="p-close" aria-label="Close">${ICON.close}</button>
    </div>
  </div>
  <div class="pbody">
    <div class="stagewrap"><div class="stage" id="p-stage"><div class="ph" aria-hidden="true"><b id="p-ph-id"></b><span id="p-ph-type"></span></div></div></div>
    <aside class="side" id="p-side" aria-label="About this item"></aside>
  </div>
</div>
</dialog>
<div class="toast glass" id="toast" role="status" aria-live="polite"></div>
<script>
(function () {
  'use strict';
  var THEMES = ${js(themes)};
  var FRAMES = ${js(frames)}, FONTSETS = ${js(fontsets)};
  /* embedded theme fonts, once each; their licence is named inside each (themes/*.txt) */
  var FONTS = ${js(FONTS)};
  var ITEMS = ${js(data)};
  var ORDER = ${js(order)};
  var LIBS = ${js(libs)};
  var PLAIN = ${js(plain)};
  /* every item's page (DOCS, by item), and the one page per kind that draws every .jsx item (REACT) */
  var DOCS = ${js(DOCS)};
  var REACT = ${js(REACT)};

  var $ = function (s) { return document.querySelector(s); };
  /* an item's page, with what its engine reads put first: hash (#grid in a card or the pop-up; #theme=... when opened by itself)
     and, for a .jsx item, its id (the one page of its kind draws that item) */
  function docOf(it, hash) {
    var d = it.react ? REACT[it.react] : DOCS[it.i];
    if (!d) d = '<!doctype html><html><head></head><body style="font:15px system-ui;padding:24px">' + esc(it.id) + ': no picture (the library check named why).</body></html>';
    var pre = '<script>window.__itemHash = ' + JSON.stringify(hash) + ';' + (it.react ? ' window.__ITEM = ' + JSON.stringify(it.id) + ';' : '') + '<\\/script>';
    var k = d.search(/<head[^>]*>/i);
    if (k === -1) return pre + d;
    k = d.indexOf('>', k) + 1;
    return d.slice(0, k) + pre + d.slice(k);
  }
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function nice(n) { n = String(n || '').replace(/-/g, ' '); return n.charAt(0).toUpperCase() + n.slice(1); }
  function plural(t) { if (t === 'layout') t = 'text box'; return t.charAt(0).toUpperCase() + t.slice(1) + 's'; }
  function libClass(l) { return l === 'ECharts' ? 'echarts' : l === PLAIN ? 'plain' : 'other'; }
  function get(k, d) { try { var v = localStorage.getItem('design-library-' + k); return v === null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem('design-library-' + k, v); } catch (e) { /* works without storage */ } }
  function fromHash(k) { var m = location.hash.match(new RegExp('[#&]' + k + '=([^&]*)')); if (!m) return null; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }

  ITEMS.forEach(function (it, i) { it.i = i; it.hay = (it.id + ' ' + it.name + ' ' + nice(it.name) + ' ' + it.purpose).toLowerCase(); });
  var counts = {}; ITEMS.forEach(function (it) { counts[it.type] = (counts[it.type] || 0) + 1; });
  var TYPES = ORDER.filter(function (t) { return counts[t]; });
  var state = {
    theme: fromHash('theme') || get('theme', THEMES.length ? THEMES[0].id : ''),
    mode: fromHash('mode') || get('mode', 'dark'),
    type: fromHash('type') || get('type', 'all'),
    lib: fromHash('lib') || get('lib', 'all'),
    sort: fromHash('sort') || get('sort', 'type'),
    q: fromHash('q') || '',
    frame: fromHash('frame') || get('frame', ''),
    fontset: fromHash('fontset') || get('fontset', '')
  };
  if (!FRAMES.some(function (f) { return f.name === state.frame; })) state.frame = FRAMES.length ? FRAMES[0].name : '';   /* the first frame on load */
  if (!FONTSETS.some(function (f) { return f.name === state.fontset; })) state.fontset = '';   /* '' keeps the theme's own font */
  if (!THEMES.some(function (t) { return t.id === state.theme; })) state.theme = THEMES.length ? THEMES[0].id : '';
  if (state.mode !== 'light') state.mode = 'dark';
  if (state.type !== 'all' && !counts[state.type]) state.type = 'all';
  if (state.lib !== 'all' && LIBS.indexOf(state.lib) === -1) state.lib = 'all';
  if (['type', 'id', 'name', 'library'].indexOf(state.sort) === -1) state.sort = 'type';

  /* ---------- theme: sent to every live item, never applied to the frame ---------- */
  function theme() { return THEMES.filter(function (t) { return t.id === state.theme; })[0] || THEMES[0]; }
  function full(t) { return t.font ? Object.assign({}, t.theme, { fonts: FONTS[t.font] }) : t.theme; }
  function send(f, msg) { try { if (f && f.contentWindow) f.contentWindow.postMessage(msg, '*'); } catch (e) { /* not loaded yet */ } }
  function frameOf(name) { return FRAMES.filter(function (f) { return f.name === name; })[0]; }
  function setOf(name) { return FONTSETS.filter(function (f) { return f.name === name; })[0]; }
  /* the font set an item wears: the picked one, else the pairing (a theme's fonts: line) of the selected theme; a theme's own tile wears its own pairing */
  function wornSet(pin, id) {
    if (state.fontset) return setOf(state.fontset);
    var tid = pin === 'theme' ? id : state.theme, th = THEMES.filter(function (x) { return x.id === tid; })[0];
    return th && th.pair ? FONTSETS.filter(function (x) { return x.id === th.pair; })[0] : undefined;
  }
  function sendTheme(f) {
    var t = theme(), fr = frameOf(state.frame), fs = wornSet(f.pin, f.itemId);
    if (t) send(f, { theme: full(t) });
    if (fr && f.pin !== 'card-frame') send(f, { frame: { name: fr.name, css: fr.css } });   /* a hero card wears it; any other item ignores it; a card frame keeps its own */
    if (f.pin !== 'font-set') send(f, { fontset: fs ? fs.css : '' });   /* a font set keeps its own fonts */
  }
  /* once the page's thread is free again: an item runs on this page's own thread, so that is when it has finished
     drawing (in the theme just sent); a fade started earlier would stutter */
  function whenIdle(cb) { setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(cb, { timeout: 400 }); else setTimeout(cb, 80); }, 60); }
  function tok(t, name) { var v = t.theme.css[name]; return v || ''; }
  function swatch(t) { return t.theme.series.slice(0, 4).map(function (s) { return '<i style="background:' + esc(tok(t, s)) + '"></i>'; }).join(''); }
  function mini(t) {
    return '<span class="mini" style="background:' + esc(tok(t, '--paper')) + '"><span class="band" style="background:' + esc(tok(t, '--band')) + '"></span><span class="dots">' +
      t.theme.series.slice(0, 4).map(function (s, k) { return '<i style="height:' + [14, 9, 18, 12][k] + 'px;background:' + esc(tok(t, s)) + '"></i>'; }).join('') + '</span></span>';
  }

  /* ---------- cards: a still placeholder (id and type, in the theme's paper) until the item itself is ready ---------- */
  var grid = $('#grid');
  ITEMS.forEach(function (it) {
    var el = document.createElement('div');
    el.className = 'card'; el.setAttribute('role', 'listitem'); el.setAttribute('data-i', it.i);
    el.innerHTML = '<div class="pv"><div class="ph" aria-hidden="true"><b>' + esc(it.id) + '</b><span>' + esc(it.type) + '</span></div></div>' +
      '<div class="meta"><div class="mrow"><span class="id">' + esc(it.id) + '</span><span class="type">' + esc(it.type) + '</span>' + (it.moves ? '<span class="motion" title="Moves">&#9654; moves</span>' : '') +
      '<span class="lib ' + libClass(it.library) + '">' + esc(it.library) + '</span></div>' +
      '<p class="nm" title="' + esc(it.name) + '">' + esc(nice(it.name)) + '</p><p class="pu">' + esc(it.purpose) + '</p></div>' +
      '<button type="button" class="hit" aria-label="' + esc('Open ' + it.id + ', ' + nice(it.name) + ', ' + it.type + ', ' + it.library) + '"></button>';
    el.querySelector('.hit').addEventListener('click', function () { openItem(it); });
    it.el = el; it.pv = el.querySelector('.pv');
    grid.appendChild(el);
  });

  /* ---------- live items in cards ----------
     Every item is its own page (most load ECharts), and every iframe of this page runs on the page's own thread, so
     a card runs its item only when it is near the screen, and only a few start at once:
     - a card joins the queue once it has been near the screen for SETTLE_MS and the page has stopped scrolling for as
       long (a scroll past starts nothing, and a scroll is never slowed by an item loading);
     - the queue starts at most MAX_LOADING at a time, when the page is idle, cards on screen first;
     - at most CAP are alive: about a screenful (columns x rows that fit below the top bar), worked out from the window;
     - a card that leaves the screen is released after RELEASE_MS (and at once when a card on screen needs its place);
     - while the pop-up is open nothing starts, and cards still loading are dropped; all resumes after it closes. */
  var CAP = 12, MAX_LOADING = 2, SETTLE_MS = 180, RELEASE_MS = 800, live = [], loading = 0, paused = false, pumpT = 0, scrolledAt = -1e9;
  window.addEventListener('scroll', function () { scrolledAt = performance.now(); }, { passive: true });
  function capacity() {
    var cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    var first = shown[0] || ITEMS[0], cardH = first && first.el.offsetHeight || 300, gap = parseFloat(getComputedStyle(grid).rowGap) || 20;
    var dock = document.querySelector('.dock'), top = dock && getComputedStyle(dock).position === 'sticky' ? dock.offsetHeight : 0;
    var rows = Math.max(1, Math.ceil((window.innerHeight - top) / (cardH + gap)));
    CAP = Math.max(Math.min(4, ITEMS.length), Math.min(cols * rows, 15));
  }
  function schedule() {   /* runs the queue when the page is idle (or soon), once */
    if (pumpT) return;
    var run = function () { pumpT = 0; pump(); };
    pumpT = window.requestIdleCallback ? requestIdleCallback(run, { timeout: 250 }) : setTimeout(run, 40);
  }
  function want(it) { if (!it.frame) { it.wanted = true; schedule(); } }
  function pump() {
    if (paused || dlg.open) return;
    var now = performance.now(), h = window.innerHeight, wait = 0;
    if (now - scrolledAt < SETTLE_MS) { setTimeout(schedule, SETTLE_MS - (now - scrolledAt) + 10); return; }   /* nothing starts while the page is scrolling */
    var c = ITEMS.filter(function (it) {
      if (!it.wanted || it.frame || !it.near || it.el.hidden) return false;
      var left = SETTLE_MS - (now - it.nearAt); if (left > 0) { wait = wait ? Math.min(wait, left) : left; return false; }
      return true;
    });
    if (wait) setTimeout(schedule, wait + 10);
    if (!c.length) return;
    c.forEach(function (it) { var r = it.el.getBoundingClientRect(); it.dist = r.bottom < 0 ? -r.bottom : r.top > h ? r.top - h : 0; });
    c.sort(function (a, b) { return (b.inView ? 1 : 0) - (a.inView ? 1 : 0) || a.dist - b.dist || a.i - b.i; });
    while (loading < MAX_LOADING && c.length) {
      if (live.length >= CAP) {   /* make room: a live card that has left the screen, else (for a card in view) one only near it */
        var spare = live.filter(function (x) { return !x.near; })[0] || (c[0].inView && live.filter(function (x) { return !x.inView; })[0]);
        if (!spare) break;
        unmount(spare);
      }
      mount(c.shift());
    }
  }
  function mount(it) {
    var f = document.createElement('iframe'), done = false, timer;
    function finish() { if (done) return; done = true; clearTimeout(timer); loading--; schedule(); }
    loading++; it.wanted = false; it.finish = finish;
    f.pin = it.type; f.itemId = it.id; f.title = it.id + ' live'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
    f.addEventListener('load', function () {
      if (it.frame !== f) return;
      sendTheme(f);
      whenIdle(function () { if (it.frame === f) it.el.classList.add('ready'); });   /* the item has drawn in the theme before it fades in */
      if (it.moves && it.inView) send(f, { replay: true });
      finish();
    });
    timer = setTimeout(finish, 8000);
    f.srcdoc = docOf(it, '#grid');
    it.frame = f; it.pv.appendChild(f); live.push(it);
  }
  function unmount(it) {
    clearTimeout(it.dropT);
    if (it.finish) { it.finish(); it.finish = null; }
    var k = live.indexOf(it); if (k !== -1) live.splice(k, 1);
    if (!it.frame) return;
    var f = it.frame; it.frame = null; it.el.classList.remove('ready');
    f.parentNode.removeChild(f);
  }
  function pauseGrid() {   /* the pop-up is the one live item now: nothing starts, cards still loading are dropped */
    paused = true;
    live.slice().forEach(function (it) { if (!it.el.classList.contains('ready')) { unmount(it); it.wanted = true; } });
  }
  function resumeGrid() { paused = false; ITEMS.forEach(function (it) { if (it.near && !it.frame) it.wanted = true; }); schedule(); }
  if ('IntersectionObserver' in window) {
    /* near: on screen or a quarter of a screen from it */
    var near = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var it = ITEMS[+e.target.getAttribute('data-i')], was = it.near; it.near = e.isIntersecting;
        if (it.near && !was) { it.nearAt = performance.now(); clearTimeout(it.dropT); want(it); }
        else if (!it.near) { it.wanted = false; if (it.frame) { clearTimeout(it.dropT); it.dropT = setTimeout(function () { if (!it.near) unmount(it); }, RELEASE_MS); } }
      });
    }, { rootMargin: '25% 0px' });
    /* in view: most of the card on screen. Such cards load first, and moving items replay then (never loop) */
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var it = ITEMS[+e.target.getAttribute('data-i')], was = it.inView; it.inView = e.isIntersecting; if (it.inView && !it.frame) want(it); if (it.inView && !was && it.moves && it.frame && it.el.classList.contains('ready')) send(it.frame, { replay: true }); });
    }, { threshold: 0.6 });
    ITEMS.forEach(function (it) { near.observe(it.el); seen.observe(it.el); });
  } else ITEMS.forEach(function (it) { it.near = it.inView = true; it.nearAt = 0; want(it); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { capacity(); schedule(); }, 200); });

  /* ---------- filters, search, sort ---------- */
  var typesEl = $('#types'), libsEl = $('#libs'), qEl = $('#q'), sortEl = $('#sort');
  function chip(box, value, label, n, cur, on) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.setAttribute('data-v', value); b.setAttribute('aria-pressed', String(value === cur));
    b.innerHTML = esc(label) + ' <span class="n">' + n + '</span>';
    b.addEventListener('click', function () { on(value); });
    box.appendChild(b);
  }
  chip(typesEl, 'all', 'All', ITEMS.length, state.type, setType);
  TYPES.forEach(function (t) { chip(typesEl, t, plural(t), counts[t], state.type, setType); });
  chip(libsEl, 'all', 'All', ITEMS.length, state.lib, setLib);
  LIBS.forEach(function (l) { chip(libsEl, l, l, ITEMS.filter(function (it) { return it.library === l; }).length, state.lib, setLib); });
  function press(box, v) { Array.prototype.forEach.call(box.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); }); }
  function setType(v) { state.type = v; put('type', v); press(typesEl, v); apply(true); }
  function setLib(v) { state.lib = v; put('lib', v); press(libsEl, v); apply(true); }
  sortEl.value = state.sort;
  sortEl.addEventListener('change', function () { state.sort = sortEl.value; put('sort', state.sort); apply(true); });
  qEl.value = state.q;
  var qt; qEl.addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(function () { state.q = qEl.value; apply(true); }, 110); });
  qEl.addEventListener('keydown', function (e) { if (e.key === 'Escape' && qEl.value) { e.preventDefault(); qEl.value = ''; state.q = ''; apply(true); } });
  $('#reset').addEventListener('click', function () { qEl.value = ''; state.q = ''; state.type = 'all'; state.lib = 'all'; put('type', 'all'); put('lib', 'all'); press(typesEl, 'all'); press(libsEl, 'all'); apply(true); qEl.focus(); });

  function fits(it) {
    if (state.type !== 'all' && it.type !== state.type) return false;
    if (state.lib !== 'all' && it.library !== state.lib) return false;
    var words = state.q.toLowerCase().split(/\\s+/).filter(Boolean);
    return words.every(function (w) { return it.hay.indexOf(w) !== -1; });
  }
  var BY = {
    type: function (a, b) { return a.i - b.i; },
    id: function (a, b) { return a.id.localeCompare(b.id, 'en', { numeric: true }); },
    name: function (a, b) { return a.name.localeCompare(b.name) || a.i - b.i; },
    library: function (a, b) { return (a.library === PLAIN) - (b.library === PLAIN) || a.library.localeCompare(b.library) || a.i - b.i; }
  };
  var shown = [], sortedAs = 'type';
  function rects() { var m = new Map(), h = window.innerHeight; shown.forEach(function (it) { var r = it.el.getBoundingClientRect(); if (r.bottom > -200 && r.top < h + 200) m.set(it, r); }); return m; }
  /* moving a card keeps its live preview where the browser can (moveBefore); elsewhere the preview reloads */
  function place(el) { if (grid.moveBefore) grid.moveBefore(el, null); else grid.appendChild(el); }
  function apply(animate) {
    var flip = animate && !reduce.matches, before = flip ? rects() : null;
    if (sortedAs !== state.sort) { ITEMS.slice().sort(BY[state.sort]).forEach(function (it) { place(it.el); }); sortedAs = state.sort; }
    var order = ITEMS.slice().sort(BY[state.sort]);
    shown = order.filter(fits);
    ITEMS.forEach(function (it) { it.el.hidden = shown.indexOf(it) === -1; });
    var n = shown.length;
    $('#count').innerHTML = n === ITEMS.length ? '<b>' + n + '</b> items' : '<b>' + n + '</b> of ' + ITEMS.length + ' items';
    $('#empty').hidden = n > 0;
    if (!n) $('#empty-why').textContent = state.q ? 'Nothing fits \\u201c' + state.q + '\\u201d with these filters.' : 'No item fits these filters.';
    if (flip) {
      var h = window.innerHeight;
      shown.forEach(function (it) {
        var r = it.el.getBoundingClientRect();
        if (r.bottom < -50 || r.top > h + 50) return;
        var b = before.get(it);
        if (b) { var dx = b.left - r.left, dy = b.top - r.top; if (dx || dy) it.el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
        else it.el.animate([{ opacity: 0, transform: 'translateY(14px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)', delay: 40 });
      });
    }
  }

  /* ---------- theme menu ---------- */
  var menu = $('#themes'), tbtn = $('#theme-btn'), tlist = $('#theme-list');
  THEMES.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'opt'; b.setAttribute('role', 'radio'); b.setAttribute('data-v', t.id); b.title = t.purpose;
    b.innerHTML = mini(t) + '<span class="t"><b>' + esc(nice(t.name)) + '</b><span>' + esc(t.id) + '</span></span>';
    b.addEventListener('click', function () { state.theme = t.id; put('theme', t.id); applyTheme(); if (menu.hidePopover) menu.hidePopover(); tbtn.focus(); });
    tlist.appendChild(b);
  });
  tlist.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var bs = Array.prototype.slice.call(tlist.children), k = bs.indexOf(document.activeElement);
    e.preventDefault(); bs[(k + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
  });
  if (menu.showPopover) {
    menu.addEventListener('toggle', function (e) {
      var open = e.newState === 'open';
      tbtn.setAttribute('aria-expanded', String(open));
      if (open) {
        var r = tbtn.getBoundingClientRect();
        menu.style.top = (r.bottom + 8) + 'px';
        menu.style.left = Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, r.right - menu.offsetWidth)) + 'px';
        var on = tlist.querySelector('[aria-checked="true"]'); if (on) on.focus();
      }
    });
  }
  function applyTheme() {
    var t = theme(); if (!t) return;
    var root = document.documentElement.style;   /* the placeholders take the theme's paper, ink and band */
    root.setProperty('--pv-bg', tok(t, '--paper')); root.setProperty('--pv-ink', tok(t, '--ink')); root.setProperty('--pv-muted', tok(t, '--muted')); root.setProperty('--pv-band', tok(t, '--band'));
    $('#theme-sw').innerHTML = swatch(t);
    $('#theme-name').textContent = nice(t.name);
    tbtn.title = t.id + ' ' + t.name + ': ' + t.purpose; tbtn.setAttribute('aria-label', 'Item theme: ' + t.id + ' ' + nice(t.name));
    Array.prototype.forEach.call(tlist.children, function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === t.id)); });
    ITEMS.forEach(function (it) { if (it.frame) sendTheme(it.frame); });   /* every live card */
    if (dlg.open && frame) sendTheme(frame);
  }
  function link(t) {
    var ty = cur() && cur().type, fs = wornSet(ty, cur() && cur().id);   /* a card frame or a font set is opened on its own frame or fonts */
    if (ty === 'card-frame') return '#theme=' + encodeURIComponent(JSON.stringify(full(t))) + (fs ? '&fontset=' + encodeURIComponent(fs.css) : '');
    if (ty === 'font-set') return '#theme=' + encodeURIComponent(JSON.stringify(full(t))) + (state.frame ? '&frame=' + encodeURIComponent(state.frame) : '');
    return '#theme=' + encodeURIComponent(JSON.stringify(full(t))) + (state.frame ? '&frame=' + encodeURIComponent(state.frame) : '') + (fs ? '&fontset=' + encodeURIComponent(fs.css) : '');
  }

  /* ---------- frame and font set menus: the theme menu's way (a list, a choice sent to every live item) ---------- */
  function pickMenu(id, btnId, listId, list, key, none) {
    var m = $('#' + id), btn = $('#' + btnId), ul = $('#' + listId), opts = (none ? [{ id: '', name: none, purpose: 'The theme\u2019s paired font set, or its own font when it has none' }] : []).concat(list);
    opts.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.setAttribute('role', 'radio'); b.setAttribute('data-v', o.id ? o.name : ''); b.title = o.purpose;
      b.innerHTML = '<span class="t"><b>' + esc(nice(o.name)) + '</b><span>' + esc(o.id) + '</span></span>';
      b.addEventListener('click', function () { if (b.disabled) return; state[key] = o.id ? o.name : ''; put(key, state[key]); applyPicks(); if (m.hidePopover) m.hidePopover(); btn.focus(); });
      ul.appendChild(b);
    });
    ul.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var bs = Array.prototype.slice.call(ul.children).filter(function (x) { return !x.disabled; }), k = bs.indexOf(document.activeElement);
      e.preventDefault(); bs[(k + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
    });
    if (m.showPopover) m.addEventListener('toggle', function (e) {
      var open = e.newState === 'open';
      btn.setAttribute('aria-expanded', String(open));
      if (open) {
        markFits();
        var r = btn.getBoundingClientRect();
        m.style.top = (r.bottom + 8) + 'px';
        m.style.left = Math.max(8, Math.min(window.innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px';
        var on = ul.querySelector('[aria-checked="true"]'); if (on) on.focus();
      }
    });
  }
  /* a frame the open hero card does not list in its header (frames:) is greyed out for it; in the grid a card that does not list it keeps the first frame */
  function fitsFrame(it, name) {
    var f = it && it.frames; if (!f || f === 'any') return true;
    return f.split(/[;,]/).map(function (x) { return x.trim(); }).indexOf(name) !== -1;
  }
  function markFits() {
    var it = dlg.open && list.length ? cur() : null, hero = it && (it.type === 'hero card' || it.type === 'table');
    Array.prototype.forEach.call($('#frame-list').children, function (b) {
      var no = !!hero && !fitsFrame(it, b.getAttribute('data-v'));
      b.disabled = no; b.setAttribute('aria-disabled', String(no));
      b.style.opacity = no ? '.45' : ''; b.title = no ? 'Not listed in this card\u2019s frames: it keeps the first frame' : (frameOf(b.getAttribute('data-v')) || {}).purpose || '';
    });
  }
  function applyPicks() {
    var fr = frameOf(state.frame), fs = setOf(state.fontset), th = theme();
    $('#frame-name').textContent = 'Frame: ' + (fr ? nice(fr.name) : '');
    $('#fontset-name').textContent = 'Font: ' + (fs ? nice(fs.name) : th && th.pair ? 'theme pairing' : 'theme');
    Array.prototype.forEach.call($('#frame-list').children, function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === state.frame)); });
    Array.prototype.forEach.call($('#fontset-list').children, function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === state.fontset)); });
    var heroes = state.type === 'all' || state.type === 'hero card' || state.type === 'table';
    $('#frame-btn').hidden = !FRAMES.length || !heroes;
    $('#fontset-btn').hidden = !FONTSETS.length;
    ITEMS.forEach(function (it) { if (it.frame) sendTheme(it.frame); });
    if (dlg.open && frame) sendTheme(frame);
  }
  pickMenu('frames', 'frame-btn', 'frame-list', FRAMES, 'frame', '');
  pickMenu('fontsets', 'fontset-btn', 'fontset-list', FONTSETS, 'fontset', 'Theme pairing');

  /* ---------- frame light / dark ---------- */
  var modeBtn = $('#mode');
  function applyMode() {
    document.documentElement.setAttribute('data-mode', state.mode);
    modeBtn.setAttribute('aria-label', state.mode === 'dark' ? 'Switch the frame to light' : 'Switch the frame to dark');
    modeBtn.title = modeBtn.getAttribute('aria-label') + ' (items keep their theme)';
  }
  modeBtn.addEventListener('click', function () { state.mode = state.mode === 'dark' ? 'light' : 'dark'; put('mode', state.mode); applyMode(); });

  /* ---------- pop-up ----------
     The open animation runs alone: the item's iframe is made only once it has finished (two frames after opening
     when motion is reduced), over a still placeholder, and fades in when ready. Previous / next swap the item in
     place; closing removes the iframe. */
  var dlg = $('#pop'), panel = dlg.querySelector('.panel'), frame = null, stage = $('#p-stage'), side = $('#p-side'), list = [], at = 0, opener = null;
  var opened = false, token = 0, loadT, STEP_MS = 120;
  function cur() { return list[at]; }
  function slotRow(s) { return '<li><code>' + esc(s.name) + '</code><span class="tag">' + esc(s.kind) + '</span><span class="tag k">' + esc(s.count) + '</span></li>'; }
  function details(it) {
    var h = '<section><h3>Purpose</h3><p>' + esc(it.purpose) + '</p></section>';
    if (it.slots && it.slots.length) h += '<section><h3>Data it needs</h3><ul class="slots">' + it.slots.map(slotRow).join('') + '</ul></section>';
    else if (it.data) h += '<section><h3>Data it needs</h3><p><code>' + esc(it.data) + '</code></p></section>';
    else if (it.spots && it.spots.length) h += '<section><h3>Spots to fill</h3><div class="spots">' + it.spots.map(function (s) { return '<span class="tag k">' + esc(s) + '</span>'; }).join('') + '</div></section>';
    else h += '<section><h3>Data it needs</h3><p class="soft">' + (it.type === 'theme' ? 'None: a theme is a set of tokens every item takes.' : 'None: no data slots to fill.') + '</p></section>';
    if (it.header) h += '<section><h3>Script header: the columns it reads</h3><pre class="code">' + esc(it.header) + '</pre></section>';
    if (it.recipe) h += '<section><h3>Recipe</h3><p>' + esc(it.recipe) + '</p></section>';
    h += '<section><h3>Details</h3><dl class="facts">' +
      '<dt>Library</dt><dd><span class="lib ' + libClass(it.library) + '" style="margin-left:0">' + esc(it.library) + '</span></dd>' +
      '<dt>Type</dt><dd>' + esc(it.type) + '</dd>' +
      (it.visual ? '<dt>Form</dt><dd>Visual script, drawn from its sample rows</dd>' : '') +
      (it.fits ? '<dt>Fits</dt><dd>' + esc(it.fits) + '</dd>' : '') +
      (it.acts ? '<dt>Acts on</dt><dd>' + esc(it.acts) + '</dd>' : '') +
      '<dt>Name</dt><dd><code>' + esc(it.name) + '</code></dd>' +
      '<dt>' + (it.folder && it.folder.slice(-1) === '/' ? 'Folder' : 'File') + '</dt><dd><code>' + esc(it.folder || it.src) + '</code></dd></dl></section>';
    if (it.moves && reduce.matches) h += '<p class="note">Motion is reduced on this device: previews show their end state; opening an item or pressing Replay plays it.</p>';
    h += '<p class="hint"><kbd>&larr;</kbd> <kbd>&rarr;</kbd> previous / next &middot; <kbd>Esc</kbd> close</p>';
    return h;
  }
  function show(first) {
    var it = cur();
    $('#p-id').textContent = it.id;
    $('#p-name').textContent = nice(it.name);
    $('#p-type').textContent = it.type;
    var pl = $('#p-lib'); pl.className = 'lib ' + libClass(it.library); pl.textContent = it.library;
    $('#p-replay').hidden = !it.moves;
    $('#p-copy-t').textContent = 'Copy id';
    $('#p-prev').disabled = $('#p-next').disabled = list.length < 2;
    var fill = function () { side.innerHTML = details(it); side.scrollTop = 0; side.classList.remove('swap'); };
    if (first || reduce.matches) fill(); else { side.classList.add('swap'); setTimeout(fill, 160); }
    drop();
    $('#p-ph-id').textContent = it.id; $('#p-ph-type').textContent = it.type;
    /* stepping inside an open pop-up: no animation to wait for; a short pause so holding an arrow key loads only where it stops */
    if (!first && opened) loadT = setTimeout(load, STEP_MS);
  }
  function load() {
    var it = cur(), my = ++token;
    frame = document.createElement('iframe');
    frame.pin = it.type; frame.itemId = it.id; frame.title = it.id + ' ' + nice(it.name);
    frame.onload = function () {
      if (my !== token) return;
      sendTheme(frame);
      if (it.moves) send(frame, { replay: true, explicit: true });   /* opening it is the request: plays even under reduced motion */
      whenIdle(function () { if (my === token) stage.classList.add('ready'); });   /* it has drawn in the theme before it fades in */
    };
    frame.srcdoc = docOf(it, '#grid');
    stage.appendChild(frame);
  }
  function drop() {   /* back to the placeholder */
    token++; clearTimeout(loadT); stage.classList.remove('ready');
    if (frame) { frame.onload = null; frame.parentNode.removeChild(frame); frame = null; }
  }
  /* calls back once the open animation has finished: on its animationend, or two frames on when motion is reduced */
  function afterOpen(cb) {
    var done = false, t;
    function go() { if (done) return; done = true; clearTimeout(t); panel.removeEventListener('animationend', end); cb(); }
    function end(e) { if (e.target === panel) go(); }
    if (reduce.matches) { requestAnimationFrame(function () { requestAnimationFrame(go); }); return; }
    panel.addEventListener('animationend', end);
    t = setTimeout(go, 500);   /* in case the animation never runs (a hidden tab) */
  }
  function openItem(it) {
    list = shown.slice(); at = list.indexOf(it);
    if (at === -1) { list = [it]; at = 0; }
    opener = it;
    if (dlg.open) { show(false); return; }
    if (gone) gone();   /* opened again while the last one was still fading out */
    pauseGrid();
    show(true);
    opened = false;
    dlg.classList.remove('closing'); dlg.classList.add('opening');
    dlg.showModal();
    $('#p-close').focus();
    afterOpen(function () { dlg.classList.remove('opening'); if (!dlg.open) return; opened = true; if (!closing) load(); });
  }
  var closing = false, closeT, gone = null;
  function close() {
    if (!dlg.open) return;
    if (reduce.matches) { dlg.close(); return; }
    closing = true; dlg.classList.remove('opening'); dlg.classList.add('closing');
    dlg.close();
  }
  dlg.addEventListener('close', function () {
    /* the iframe goes once the pop-up has faded out (or a frame after closing at once), so its teardown never holds up a frame */
    opened = false; token++; clearTimeout(loadT);
    var f = frame; frame = null;
    if (f) f.onload = null;
    clearTimeout(closeT);
    gone = function () { gone = null; clearTimeout(closeT); closing = false; dlg.classList.remove('closing'); stage.classList.remove('ready'); if (f && f.parentNode) f.parentNode.removeChild(f); };
    if (closing) closeT = setTimeout(gone, 160); else requestAnimationFrame(function () { if (gone) closeT = setTimeout(gone, 0); });
    var it = cur() || opener;
    if (it && !it.el.hidden) { it.el.querySelector('.hit').focus({ preventScroll: true }); it.el.scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' }); }
    setTimeout(resumeGrid, 250);   /* the grid picks up again once the close has settled */
  });
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.classList.contains('pop')) close(); });
  function step(d) { if (list.length < 2) return; at = (at + d + list.length) % list.length; show(false); }
  $('#p-prev').addEventListener('click', function () { step(-1); });
  $('#p-next').addEventListener('click', function () { step(1); });
  $('#p-close').addEventListener('click', close);
  /* Open by itself: the item's page in a new tab, in the theme the pop-up shows (font included); written into the tab, so its
     links resolve from this page's folder */
  $('#p-open').addEventListener('click', function () {
    var w = window.open('', '_blank');
    if (!w) { toast('The browser blocked the new tab'); return; }
    w.document.open(); w.document.write(docOf(cur(), link(theme()))); w.document.close();
  });
  $('#p-replay').addEventListener('click', function () { send(frame, { replay: true, explicit: true }); });
  var toastEl = $('#toast'), tt;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { toastEl.classList.remove('on'); }, 1600); }
  function copyText(text) {
    function fallback() { var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;'; dlg.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } dlg.removeChild(t); return ok; }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
    return Promise.resolve(fallback());
  }
  $('#p-copy').addEventListener('click', function () {
    var id = cur().id;
    copyText(id).then(function (ok) { $('#p-copy-t').textContent = ok ? 'Copied' : 'Copy failed'; toast(ok ? id + ' copied' : 'Could not copy: select the id by hand'); setTimeout(function () { $('#p-copy-t').textContent = 'Copy id'; }, 1600); });
  });
  /* Escape pressed while focus is inside the item: its engine passes the key up */
  window.addEventListener('message', function (e) { if (dlg.open && frame && e.source === frame.contentWindow && e.data && e.data.escape) close(); });
  document.addEventListener('keydown', function (e) {
    var a = document.activeElement, typing = a && (a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.tagName === 'TEXTAREA');
    if (dlg.open) {
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && a !== frame && !typing && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
      return;   /* the item keeps its own keys: Tab into it to drive its steps */
    }
    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); qEl.focus(); qEl.select(); }
  });

  /* ---------- start ---------- */
  $('#sub').textContent = ITEMS.length + ' items \\u00b7 ' + TYPES.length + ' types \\u00b7 ' + THEMES.length + ' themes';
  applyMode(); applyTheme(); apply(false); applyPicks(); capacity();
  /* lay the pop-up out and draw it once, unseen, when the page is idle: the first open then costs no more than the
     others (its first layout, text shaping and drawing otherwise land in the click and the animation) */
  function warm() {
    if (dlg.open || !ITEMS.length) return;
    if (loading) { setTimeout(warm, 500); return; }   /* after the first cards have loaded */
    list = [shown[0] || ITEMS[0]]; at = 0; show(true);
    dlg.classList.add('warm');   /* drawn for a few frames at 1% opacity, under the page, so its first paint is done too */
    setTimeout(function () { dlg.classList.remove('warm'); }, 200);
  }
  if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 3000 }); else setTimeout(warm, 1500);
  /* for links and checks: #open=<id> opens that item */
  function openFromHash() {
    var oh = fromHash('open'), k = oh && ITEMS.filter(function (x) { return x.id === oh; })[0];
    if (!k) return;
    if (k.el.hidden) { state.type = 'all'; state.lib = 'all'; state.q = ''; qEl.value = ''; press(typesEl, 'all'); press(libsEl, 'all'); apply(false); }
    openItem(k);
  }
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
})();
</script>
</body></html>
`;
}

/* By itself: the same items and order build-index.js passes (type, then id; slides by group). */
if (require.main === module) {
  const S = require('./build-parts.js');
  const order = Object.keys(S.TYPES);
  const rank = id => { const g = S.GROUPS.indexOf(id.split('-')[0]); return (g === -1 ? 99 : g) * 1000 + Number(id.split('-')[1]); };
  const I = S.I;
  /* a piece's page, drawn from its files; .jsx items show "no picture" (they are drawn by build-index.js only) */
  const piece = p => { const text = I.previewOf(p);
    return { file: p.file, rel: p.rel, folderRel: p.folderRel, itemRel: p.itemRel, text, h: p.h, piece: p,
      theme: p.kind === 'theme' ? I.parseThemeCss(p.read('theme.css')) : null, fonts: p.kind === 'theme' && p.has('theme-fonts.css') ? p.read('theme-fonts.css') : '' }; };
  const all = I.visualItems().filter(i => i.h.id).concat(I.pieces(true).map(piece), I.jsxItems().filter(r => r.h.id));
  const items = order.flatMap(t => all.filter(i => i.h.type === t).sort((a, b) => rank(a.h.id) - rank(b.h.id) || a.h.id.localeCompare(b.h.id)));
  const k = process.argv.indexOf('--out');
  const g = module.exports({ S, items, order, out: k !== -1 && process.argv[k + 1] ? path.resolve(process.argv[k + 1]) : undefined });
  console.log(`Wrote ${path.basename(g.file)} (${Math.round(g.bytes / 1024)} KB, ${items.length} items) in ${S.LIB}.`);
}
