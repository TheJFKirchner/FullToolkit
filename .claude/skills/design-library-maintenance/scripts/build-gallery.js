#!/usr/bin/env node

/**
 * Writes the library's gallery.html: one self-contained page, opened by double-click from disk (file://).
 * Called by build-index.js after its checks. No dependencies.
 *
 *   node build-gallery.js [--library <folder>] [--no-thumbs] [--force] [--only <ids>] [--jobs <n>] [--browser <path>]
 *     by itself: takes the pictures that are out of date (build-thumbs.js), then writes the page; nothing else is touched.
 *     --no-thumbs leaves the pictures as they are; the other switches go to build-thumbs.js.
 *   require('./build-gallery.js')({ S, items, order })   ->  { file, bytes }
 *     S      save-item.js (library folder, tokens, theme fonts, item.js as S.I)
 *     items  every item to show, in library order (type, then id): { file, rel, text, h }
 *     order  the type names, in the order the index lists them
 *
 * The page is a glass frame around true items. Each card shows a PICTURE of its item (support/thumbs/<id>.webp,
 * default theme, finished state, made by build-thumbs.js and retaken only when the item changes), loaded lazily.
 * The item itself runs only where it is asked for:
 *   - the pop-up: one iframe, made on click, in the chosen theme, with Replay;
 *   - a woken card: resting the pointer on a card (or Space on a focused card) swaps its picture for the live item,
 *     in the chosen theme, until the pointer leaves; at most WAKE_MAX at once;
 *   - "Live previews" on (remembered): every card near the screen runs its item, a few loading at a time, released
 *     when off screen, so themes can be compared across the grid;
 *   - a card with no picture yet shows its item live, as with live previews.
 * Only the top bar and the pop-up blur what is behind them; cards are a plain translucent fill.
 *
 * Messages to items (the item engine's protocol, unchanged): { theme } restyles, { replay: true } replays under
 * the autoplay rules, { replay: true, explicit: true } plays whatever the motion setting. From an item:
 * { escape: true } (Escape pressed inside it) closes the pop-up. Live cards and the pop-up load the item with
 * #grid, which leaves out the item's own Replay strip; the pop-up has its own Replay button.
 *
 * Links: gallery.html#open=CT-34, #theme=TH-02, #type=chart, #lib=ECharts, #sort=name, #q=bars, #mode=light, #live=1
 * (any combination joined with &) open the page in that state.
 */

const fs = require('fs');
const path = require('path');

/* JSON safe inside a <script> */
const js = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16));

/* The pictures step: build-thumbs.js in its own process (it drives a browser, which needs waiting; this stays synchronous).
   It never fails the build: no browser, or an item that will not draw, keeps the old pictures. */
function pictures(LIB) {
  const a = process.argv;
  if (a.includes('--no-thumbs')) return;
  const pass = [];
  ['--only', '--jobs', '--browser'].forEach(k => { const i = a.indexOf(k); if (i !== -1 && a[i + 1]) pass.push(k, a[i + 1]); });
  if (a.includes('--force')) pass.push('--force');
  const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'build-thumbs.js'), '--library', LIB, ...pass], { stdio: 'inherit', timeout: 20 * 60 * 1000 });
  if (r.error) console.log(`Pictures: not taken (${r.error.message}); kept the old pictures.`);
}

module.exports = function buildGallery({ S, items, order }) {
  const I = S.I;
  pictures(S.LIB);
  let thumbs = {};
  try { thumbs = JSON.parse(fs.readFileSync(path.join(S.LIB, 'support', 'thumbs', 'thumbs.json'), 'utf8')).items || {}; } catch (e) { /* no pictures yet: every card shows its item live */ }
  /* A theme's embedded font is held once (themes that share a font share one copy) and sent with its tokens. */
  const FONTS = {};
  const themes = items.filter(i => i.h.type === 'theme').map(i => {
    const f = S.fontsOf(i.h.id), key = f ? S.hash(f) : '';
    if (f) FONTS[key] = f;
    return { id: i.h.id, name: i.h.name, purpose: i.h.purpose, font: key,
      theme: JSON.parse(i.text.match(/<script type="application\/json" id="theme">([\s\S]*?)<\/script>/)[1]) };
  });
  const moves = i => i.h.type === 'animation' || /\bdata-animate\b/.test(i.text.replace(/<script id="item-engine">[\s\S]*?<\/script>/, ''));
  const data = items.map(i => {
    const o = { id: i.h.id, name: i.h.name, type: i.h.type, from: i.h.from || '', purpose: i.h.purpose || '', rel: i.rel, library: I.libraryOf(i) };
    if (moves(i)) o.moves = 1;
    if (i.h.data) { o.data = i.h.data; o.slots = (I.parseNote(i.h.data) || []).filter(s => !s.bad); }
    if (i.h.recipe) o.recipe = i.h.recipe;
    if (i.h.attaches) o.attaches = i.h.attaches;
    if (i.h.fits) o.fits = i.h.fits;
    if (i.h.type === 'slide') o.spots = I.spotsOf(I.blockOf(i.text));
    /* its picture, when there is one on disk (?v= makes a retaken picture show at once) */
    const t = thumbs[i.h.id];
    if (t && fs.existsSync(path.join(S.LIB, 'support', 'thumbs', t.file))) { o.pic = `support/thumbs/${t.file}?v=${t.fp.slice(0, 8)}`; o.pw = t.w; o.ph = t.h; }
    return o;
  });
  const libs = [...new Set(data.map(d => d.library))].sort((a, b) => (a === I.PLAIN_LIBRARY) - (b === I.PLAIN_LIBRARY) || a.localeCompare(b));
  const html = page({ themes, FONTS, data, order, libs, plain: I.PLAIN_LIBRARY, def: S.DEFAULT_THEME });
  const file = path.join(S.LIB, 'gallery.html');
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

function page({ themes, FONTS, data, order, libs, plain, def }) {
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
  --scrim: rgba(3, 5, 10, .58);
  --lib-echarts-bg: rgba(45, 212, 191, .16); --lib-echarts-fg: #7af0dc; --lib-echarts-line: rgba(45, 212, 191, .38);
  --lib-plain-bg: rgba(148, 163, 184, .14); --lib-plain-fg: #cbd5e1; --lib-plain-line: rgba(148, 163, 184, .30);
  --lib-other-bg: rgba(244, 114, 182, .16); --lib-other-fg: #f9a8d4; --lib-other-line: rgba(244, 114, 182, .38);
  --skel-a: rgba(255, 255, 255, .03); --skel-b: rgba(255, 255, 255, .09);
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
  --scrim: rgba(226, 232, 245, .55);
  --lib-echarts-bg: rgba(13, 148, 136, .12); --lib-echarts-fg: #0f766e; --lib-echarts-line: rgba(13, 148, 136, .35);
  --lib-plain-bg: rgba(71, 85, 105, .10); --lib-plain-fg: #334155; --lib-plain-line: rgba(71, 85, 105, .25);
  --lib-other-bg: rgba(219, 39, 119, .10); --lib-other-fg: #9d174d; --lib-other-line: rgba(219, 39, 119, .30);
  --skel-a: rgba(15, 23, 42, .03); --skel-b: rgba(15, 23, 42, .08);
}
* { box-sizing: border-box; }
html { background: var(--bg); }
body { margin: 0; min-height: 100vh; font: 14px/1.45 var(--font); color: var(--text); background: transparent; -webkit-font-smoothing: antialiased; }
/* backdrop: soft colour fields and a faint dot grid, on a fixed layer of its own */
body::before, body::after { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; }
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
/* blur only where it counts: the top bar (its dock layer blurs behind the filters too), the theme menu and the pop-up.
   Cards and the rest are a plain translucent fill. */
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
/* the Live previews switch */
.track { position: relative; width: 34px; height: 20px; border-radius: 999px; background: var(--line-2); flex: none; }
.track i { position: absolute; left: 3px; top: 3px; width: 14px; height: 14px; border-radius: 50%; background: var(--text-2); transition: transform .2s var(--ease); }
#live[aria-checked="true"] .track { background: var(--accent); }
#live[aria-checked="true"] .track i { transform: translateX(14px); background: var(--accent-ink); }
/* the quiet note under the theme menu: pictures stay in the default theme while live previews are off */
.tnote { flex-basis: 100%; display: flex; justify-content: flex-end; align-items: center; gap: 4px 10px; flex-wrap: wrap; margin: -4px 2px 0; font-size: 12.5px; color: var(--text-2); text-align: right; }
.tnote[hidden] { display: none; }
.tnote b { color: var(--text); font-weight: 650; }
.link { border: 0; padding: 0; background: none; color: var(--accent); font-weight: 650; font-size: inherit; text-decoration: underline; text-underline-offset: 3px; }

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
/* off-screen cards skip layout and paint (on the parts, not the card, so the hover layer is not clipped); their sizes
   are known (the preview's aspect ratio, the text block's remembered height), so nothing jumps */
.card .pv, .card .meta { content-visibility: auto; }
.card .meta { contain-intrinsic-size: auto 300px auto 92px; }   /* its content box: 108px tall less 16px of padding */
.card:hover, .card:focus-within { transform: translateY(-4px); }
.card:hover::before, .card:focus-within::before { opacity: 1; }
/* the preview: a picture of the item (default theme), or the item itself, on its own background; nothing drawn over it */
.pv { position: relative; aspect-ratio: 16 / 9; border-radius: var(--r-md); overflow: hidden; background: var(--pv-bg, #fff); box-shadow: 0 0 0 1px var(--line); isolation: isolate; }
.pv img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: contain; }
.pic .pv { background: var(--pic-bg, #fff); }
.pv iframe { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; border: 0; pointer-events: none; opacity: 0; transition: opacity .3s var(--ease); }
.ready .pv iframe { opacity: 1; }
/* a woken card says so beside its type, never over the item */
.lv { display: none; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: var(--lib-echarts-fg); white-space: nowrap; }
.lv::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ready.woke .lv { display: inline-flex; animation: fade-in .25s var(--ease); }
.ready.woke .lv ~ .motion { display: none; }
.ready.woke .pv { box-shadow: 0 0 0 2px var(--lib-echarts-line); }
.skel { position: absolute; inset: 0; z-index: 2; overflow: hidden; background: var(--pv-bg, #fff); transition: opacity .45s var(--ease), visibility 0s .45s; }
.skel::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, var(--skel-b) 50%, transparent 70%); transform: translateX(-100%); animation: shimmer 1.4s linear infinite; }
.ready .skel { opacity: 0; visibility: hidden; }
.ready .skel::after { animation: none; }
@keyframes shimmer { to { transform: translateX(100%); } }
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
dialog.pop[open] { display: flex; align-items: center; justify-content: center; padding: 24px; }
dialog.pop::backdrop { background: var(--scrim); -webkit-backdrop-filter: blur(8px) saturate(120%); backdrop-filter: blur(8px) saturate(120%); }
dialog.pop[open]::backdrop { animation: fade-in .3s var(--ease); }
dialog.pop[open] .panel { animation: pop-in .38s var(--ease); }
dialog.pop.closing::backdrop { animation: fade-out .22s var(--ease) forwards; }
dialog.pop.closing .panel { animation: pop-out .22s var(--ease) forwards; }
@keyframes fade-in { from { opacity: 0; } }
@keyframes fade-out { to { opacity: 0; } }
@keyframes pop-in { from { opacity: 0; transform: translateY(14px) scale(.955); } }
@keyframes pop-out { to { opacity: 0; transform: translateY(8px) scale(.97); } }
.panel { width: min(1500px, 100%); max-height: 100%; display: flex; flex-direction: column; border-radius: 24px; background: var(--glass-2); overflow: hidden; }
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
.stage iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.stage .skel { border-radius: 0; }
.stage.ready .skel { opacity: 0; visibility: hidden; animation: none; }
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
  .lw, #theme-btn .tl { display: none; }
  .right { flex-wrap: wrap; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; }
  .card:hover, .card:focus-within { transform: none; }
}
</style></head><body>
<a class="sr" href="#grid">Skip to the items</a>
<div class="dock">
<header class="bar glass blur">
  <div class="brand"><span class="logo" aria-hidden="true"></span><div><h1>Design library</h1><p class="sub" id="sub"></p></div></div>
  <div class="search">${ICON.search}<input id="q" type="search" placeholder="Search id, name or purpose" aria-label="Search by id, name or purpose" autocomplete="off" spellcheck="false"><kbd>/</kbd></div>
  <div class="right">
    <button type="button" class="btn" id="live" role="switch" aria-checked="false" title="On: every card runs its item, in the chosen theme (heavier). Off: pictures in the default theme; rest the pointer on a card to run it."><span class="tl">Live<span class="lw"> previews</span></span><span class="track" aria-hidden="true"><i></i></span></button>
    <button type="button" class="btn" id="theme-btn" popovertarget="themes" aria-haspopup="true" aria-expanded="false" aria-label="Item theme"><span class="tl">Theme</span><span class="swatch" id="theme-sw" aria-hidden="true"></span><span id="theme-name"></span>${ICON.chev}</button>
    <button type="button" class="btn icon" id="mode" aria-label="Switch the frame to light">${ICON.sun.replace('<svg', '<svg class="sun"')}${ICON.moon.replace('<svg', '<svg class="moon"')}</button>
  </div>
  <p class="tnote" id="tnote" hidden><span id="tnote-t"></span><button type="button" class="link" id="tnote-on">Turn on live previews</button></p>
</header>
<p class="sr" id="card-keys">Enter opens the item. Space shows it live in the card.</p>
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
<dialog class="pop" id="pop" aria-labelledby="p-name">
<div class="panel glass blur">
  <div class="phead">
    <div class="ptitle"><span class="id" id="p-id"></span><h2 id="p-name"></h2><span class="type" id="p-type"></span><span class="lib" id="p-lib"></span></div>
    <div class="ptools">
      <button type="button" class="btn" id="p-replay" aria-label="Replay the motion" hidden>${ICON.replay}<span class="wide" aria-hidden="true">Replay</span></button>
      <button type="button" class="btn" id="p-copy" aria-label="Copy the id">${ICON.copy}<span class="wide" id="p-copy-t">Copy id</span></button>
      <a class="btn" id="p-open" href="#" target="_blank" rel="noopener">${ICON.open}<span class="wide">Open by itself</span><span class="sr"> (new tab)</span></a>
      <span class="sep" aria-hidden="true"></span>
      <button type="button" class="btn icon" id="p-prev" aria-label="Previous item">${ICON.left}</button>
      <button type="button" class="btn icon" id="p-next" aria-label="Next item">${ICON.right}</button>
      <button type="button" class="btn icon" id="p-close" aria-label="Close">${ICON.close}</button>
    </div>
  </div>
  <div class="pbody">
    <div class="stagewrap"><div class="stage" id="p-stage"><div class="skel" aria-hidden="true"></div></div></div>
    <aside class="side" id="p-side" aria-label="About this item"></aside>
  </div>
</div>
</dialog>
<div class="toast glass" id="toast" role="status" aria-live="polite"></div>
<script>
(function () {
  'use strict';
  var THEMES = ${js(themes)};
  /* embedded theme fonts, once each; their licence is named inside each (themes/*.txt) */
  var FONTS = ${js(FONTS)};
  var ITEMS = ${js(data)};
  var ORDER = ${js(order)};
  var LIBS = ${js(libs)};
  var PLAIN = ${js(plain)};
  var DEF = ${js(def)};   /* the theme the pictures are taken in */

  var $ = function (s) { return document.querySelector(s); };
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function nice(n) { n = String(n || '').replace(/-/g, ' '); return n.charAt(0).toUpperCase() + n.slice(1); }
  function plural(t) { return t.charAt(0).toUpperCase() + t.slice(1) + 's'; }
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
    live: (fromHash('live') || get('live', '0')) === '1'
  };
  if (!THEMES.some(function (t) { return t.id === state.theme; })) state.theme = THEMES.length ? THEMES[0].id : '';
  if (state.mode !== 'light') state.mode = 'dark';
  if (state.type !== 'all' && !counts[state.type]) state.type = 'all';
  if (state.lib !== 'all' && LIBS.indexOf(state.lib) === -1) state.lib = 'all';
  if (['type', 'id', 'name', 'library'].indexOf(state.sort) === -1) state.sort = 'type';

  /* ---------- theme: sent to every live item, never applied to the frame ---------- */
  function theme() { return THEMES.filter(function (t) { return t.id === state.theme; })[0] || THEMES[0]; }
  function full(t) { return t.font ? Object.assign({}, t.theme, { fonts: FONTS[t.font] }) : t.theme; }
  function send(f, msg) { try { if (f && f.contentWindow) f.contentWindow.postMessage(msg, '*'); } catch (e) { /* not loaded yet */ } }
  function sendTheme(f) { var t = theme(); if (t) send(f, { theme: full(t) }); }
  function tok(t, name) { var v = t.theme.css[name]; return v || ''; }
  function swatch(t) { return t.theme.series.slice(0, 4).map(function (s) { return '<i style="background:' + esc(tok(t, s)) + '"></i>'; }).join(''); }
  function mini(t) {
    return '<span class="mini" style="background:' + esc(tok(t, '--paper')) + '"><span class="band" style="background:' + esc(tok(t, '--band')) + '"></span><span class="dots">' +
      t.theme.series.slice(0, 4).map(function (s, k) { return '<i style="height:' + [14, 9, 18, 12][k] + 'px;background:' + esc(tok(t, s)) + '"></i>'; }).join('') + '</span></span>';
  }

  /* ---------- cards: a picture of the item (lazy), or a skeleton until the item itself loads when it has none ---------- */
  var grid = $('#grid');
  ITEMS.forEach(function (it) {
    var el = document.createElement('div');
    el.className = 'card' + (it.pic ? ' pic' : ''); el.setAttribute('role', 'listitem'); el.setAttribute('data-i', it.i);
    el.innerHTML = '<div class="pv">' + (it.pic ? '<img src="' + esc(it.pic) + '" width="' + it.pw + '" height="' + it.ph + '" alt="" loading="lazy" decoding="async">' : '<div class="skel" aria-hidden="true"></div>') + '</div>' +
      '<div class="meta"><div class="mrow"><span class="id">' + esc(it.id) + '</span><span class="type">' + esc(it.type) + '</span>' + (it.pic ? '<span class="lv" title="Running live, in the chosen theme">Live</span>' : '') + (it.moves ? '<span class="motion" title="Moves">&#9654; moves</span>' : '') +
      '<span class="lib ' + libClass(it.library) + '">' + esc(it.library) + '</span></div>' +
      '<p class="nm" title="' + esc(it.name) + '">' + esc(nice(it.name)) + '</p><p class="pu">' + esc(it.purpose) + '</p></div>' +
      '<button type="button" class="hit"' + (it.pic ? ' aria-describedby="card-keys"' : '') + ' aria-label="' + esc('Open ' + it.id + ', ' + nice(it.name) + ', ' + it.type + ', ' + it.library) + '"></button>';
    var hit = el.querySelector('.hit');
    hit.addEventListener('click', function () { openItem(it); });
    it.el = el; it.pv = el.querySelector('.pv');
    if (it.pic) {
      /* hover to wake: the pointer resting on the card runs the item there; it goes back to the picture after a short grace */
      el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'touch') return; clearTimeout(it.restT); if (it.frame) return; clearTimeout(it.wakeT); it.wakeT = setTimeout(function () { wake(it); }, WAKE_MS); });
      el.addEventListener('pointerleave', function () { rest(it); });
      /* by keyboard: Space on the focused card wakes it (and puts it back); Enter opens it */
      hit.addEventListener('keydown', function (e) { if (e.key !== ' ' || e.repeat) return; e.preventDefault(); if (woken.indexOf(it) !== -1) unmount(it); else wake(it); });
      hit.addEventListener('keyup', function (e) { if (e.key === ' ') e.preventDefault(); });
      hit.addEventListener('blur', function () { rest(it); });
    }
    grid.appendChild(el);
  });

  /* ---------- live items in cards ----------
     A card runs its item (an iframe) only when: live previews are on and it is near the screen (a few load at a time,
     released once off screen); it has no picture yet (the same way); or it is woken (pointer resting on it, or Space;
     at most WAKE_MAX at once). Everything else is a picture. */
  var MAX_LIVE = 24, MAX_LOADING = 4, WAKE_MAX = 3, WAKE_MS = 450, GRACE_MS = 500, live = [], queue = [], loading = 0, woken = [];
  function gridLive(it) { return state.live || !it.pic; }
  function want(it) { if (it.frame || it.queued) return; it.queued = true; queue.push(it); pump(); }
  function pump() {
    queue.sort(function (a, b) { return (b.inView ? 1 : 0) - (a.inView ? 1 : 0); });
    while (loading < MAX_LOADING && queue.length) { var it = queue.shift(); it.queued = false; if (it.near && gridLive(it) && !it.frame) mount(it, false); }
  }
  function mount(it, woke) {   /* woke: asked for by the pointer or a key, so it loads at once, outside the queue */
    var f = document.createElement('iframe'), done = false, timer;
    function finish() { if (done) return; done = true; clearTimeout(timer); if (!woke) { loading--; pump(); } }
    if (!woke) loading++;
    it.finish = finish;
    f.title = it.id + ' live'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
    f.addEventListener('load', function () {
      if (it.frame !== f) return;
      sendTheme(f);
      setTimeout(function () { if (it.frame === f) it.el.classList.add('ready'); }, 140);   /* the theme lands before the picture or skeleton gives way */
      if (it.moves && (woke || it.inView)) send(f, { replay: true });
      finish();
    });
    timer = setTimeout(finish, 8000);
    f.src = it.rel + '#grid';
    it.frame = f; it.pv.appendChild(f);
    if (woke) { woken.push(it); it.el.classList.add('woke'); while (woken.length > WAKE_MAX) unmount(woken[0]); }
    else { live.push(it); trim(); }
  }
  function unmount(it) {
    clearTimeout(it.restT); clearTimeout(it.dropT);
    if (it.finish) it.finish();
    var f = it.frame, k;
    if ((k = live.indexOf(it)) !== -1) live.splice(k, 1);
    if ((k = woken.indexOf(it)) !== -1) woken.splice(k, 1);
    if (!f) return;
    it.frame = null; it.el.classList.remove('ready', 'woke');
    if (it.pic && !reduce.matches) setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 320);   /* fades back to the picture */
    else if (f.parentNode) f.parentNode.removeChild(f);
  }
  function trim() {
    if (live.length <= MAX_LIVE) return;
    live.slice().sort(function (a, b) { return (a.seenAt || 0) - (b.seenAt || 0); }).forEach(function (it) { if (live.length > MAX_LIVE && !it.near) unmount(it); });
  }
  function wake(it) { clearTimeout(it.wakeT); if (it.frame || dlg.open || gridLive(it)) return; mount(it, true); }
  function rest(it) { clearTimeout(it.wakeT); clearTimeout(it.restT); if (woken.indexOf(it) !== -1) it.restT = setTimeout(function () { unmount(it); }, GRACE_MS); }
  if ('IntersectionObserver' in window) {
    var near = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var it = ITEMS[+e.target.getAttribute('data-i')]; it.near = e.isIntersecting;
        if (it.near) { it.seenAt = performance.now(); clearTimeout(it.dropT); if (gridLive(it)) want(it); }
        else if (woken.indexOf(it) !== -1) unmount(it);
        else if (it.frame) { clearTimeout(it.dropT); it.dropT = setTimeout(function () { if (!it.near) unmount(it); }, 1500); }   /* released once off screen */
      });
    }, { rootMargin: '320px 0px' });
    /* moving items replay when most of their card is on screen; never loop */
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var it = ITEMS[+e.target.getAttribute('data-i')], was = it.inView; it.inView = e.isIntersecting; if (it.inView && !was && it.moves && it.frame && it.el.classList.contains('ready')) send(it.frame, { replay: true }); });
    }, { threshold: 0.6 });
    ITEMS.forEach(function (it) { near.observe(it.el); seen.observe(it.el); });
  } else ITEMS.forEach(function (it) { it.near = it.inView = true; if (gridLive(it)) want(it); });

  /* ---------- the Live previews switch (remembered) and the note under the theme menu ---------- */
  var liveBtn = $('#live');
  function setLive(on) {
    state.live = on; put('live', on ? '1' : '0');
    liveBtn.setAttribute('aria-checked', String(on));
    if (on) {
      woken.slice().forEach(function (it) { woken.splice(woken.indexOf(it), 1); it.el.classList.remove('woke'); live.push(it); });   /* woken cards stay, now as live previews */
      ITEMS.forEach(function (it) { if (it.near && !it.el.hidden) want(it); });
    } else live.slice().forEach(function (it) { if (it.pic) unmount(it); });
    note();
  }
  liveBtn.addEventListener('click', function () { setLive(!state.live); });
  $('#tnote-on').addEventListener('click', function () { setLive(true); liveBtn.focus(); });
  function note() {
    var t = theme(), d = THEMES.filter(function (x) { return x.id === DEF; })[0];
    var on = !state.live && !!t && !!d && t.id !== d.id && ITEMS.some(function (it) { return it.pic; });
    $('#tnote').hidden = !on;
    var hover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
    if (on) $('#tnote-t').innerHTML = 'Pictures show <b>' + esc(nice(d.name)) + '</b>. ' + (hover ? 'Rest the pointer on a card, or open it,' : 'Open a card') + ' to see <b>' + esc(nice(t.name)) + '</b>.';
  }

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
    document.documentElement.style.setProperty('--pv-bg', tok(t, '--paper'));
    $('#theme-sw').innerHTML = swatch(t);
    $('#theme-name').textContent = nice(t.name);
    tbtn.title = t.id + ' ' + t.name + ': ' + t.purpose; tbtn.setAttribute('aria-label', 'Item theme: ' + t.id + ' ' + nice(t.name));
    Array.prototype.forEach.call(tlist.children, function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-v') === t.id)); });
    ITEMS.forEach(function (it) { if (it.frame) sendTheme(it.frame); });   /* live cards; pictures keep the default theme */
    if (dlg.open && frame) { sendTheme(frame); $('#p-open').href = cur().rel + link(t); }
    note();
  }
  function link(t) { return '#theme=' + encodeURIComponent(JSON.stringify(full(t))); }

  /* ---------- frame light / dark ---------- */
  var modeBtn = $('#mode');
  function applyMode() {
    document.documentElement.setAttribute('data-mode', state.mode);
    modeBtn.setAttribute('aria-label', state.mode === 'dark' ? 'Switch the frame to light' : 'Switch the frame to dark');
    modeBtn.title = modeBtn.getAttribute('aria-label') + ' (items keep their theme)';
  }
  modeBtn.addEventListener('click', function () { state.mode = state.mode === 'dark' ? 'light' : 'dark'; put('mode', state.mode); applyMode(); });

  /* ---------- pop-up ---------- */
  /* one iframe, made when the pop-up opens and removed when it closes */
  var dlg = $('#pop'), frame = null, stage = $('#p-stage'), side = $('#p-side'), list = [], at = 0, opener = null;
  function cur() { return list[at]; }
  function slotRow(s) { return '<li><code>' + esc(s.name) + '</code><span class="tag">' + esc(s.kind) + '</span><span class="tag k">' + esc(s.count) + '</span></li>'; }
  function details(it) {
    var h = '<section><h3>Purpose</h3><p>' + esc(it.purpose) + '</p></section>';
    if (it.slots && it.slots.length) h += '<section><h3>Data it needs</h3><ul class="slots">' + it.slots.map(slotRow).join('') + '</ul></section>';
    else if (it.data) h += '<section><h3>Data it needs</h3><p><code>' + esc(it.data) + '</code></p></section>';
    else if (it.spots && it.spots.length) h += '<section><h3>Spots to fill</h3><div class="spots">' + it.spots.map(function (s) { return '<span class="tag k">' + esc(s) + '</span>'; }).join('') + '</div></section>';
    else h += '<section><h3>Data it needs</h3><p class="soft">' + (it.type === 'theme' ? 'None: a theme is a set of tokens every item takes.' : 'None: no data slots to fill.') + '</p></section>';
    if (it.recipe) h += '<section><h3>Recipe</h3><p>' + esc(it.recipe) + '</p></section>';
    h += '<section><h3>Details</h3><dl class="facts">' +
      '<dt>Library</dt><dd><span class="lib ' + libClass(it.library) + '" style="margin-left:0">' + esc(it.library) + '</span></dd>' +
      '<dt>Type</dt><dd>' + esc(it.type) + '</dd>' +
      (it.attaches ? '<dt>Moves</dt><dd>' + esc(it.attaches) + '</dd>' : '') +
      (it.fits ? '<dt>Fits</dt><dd>' + esc(it.fits) + '</dd>' : '') +
      '<dt>From</dt><dd>' + esc(it.from || '?') + '</dd>' +
      '<dt>Name</dt><dd><code>' + esc(it.name) + '</code></dd>' +
      '<dt>File</dt><dd><code>' + esc(it.rel) + '</code></dd></dl></section>';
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
    $('#p-open').href = it.rel + link(theme());   /* opens in the theme the pop-up shows, font included */
    $('#p-prev').disabled = $('#p-next').disabled = list.length < 2;
    var fill = function () { side.innerHTML = details(it); side.scrollTop = 0; side.classList.remove('swap'); };
    if (first || reduce.matches) fill(); else { side.classList.add('swap'); setTimeout(fill, 160); }
    stage.classList.remove('ready');
    if (!frame) { frame = document.createElement('iframe'); stage.insertBefore(frame, stage.firstChild); }
    frame.title = it.id + ' ' + nice(it.name);
    frame.onload = function () {
      if (cur() !== it) return;
      sendTheme(frame);
      if (it.moves) send(frame, { replay: true, explicit: true });   /* opening it is the request: plays even under reduced motion */
      setTimeout(function () { if (cur() === it) stage.classList.add('ready'); }, 120);
    };
    frame.src = it.rel + '#grid';
  }
  function openItem(it) {
    list = shown.slice(); at = list.indexOf(it);
    if (at === -1) { list = [it]; at = 0; }
    opener = it;
    woken.slice().forEach(unmount);   /* the pop-up is the live one now */
    show(true);
    if (!dlg.open) { dlg.classList.remove('closing'); dlg.showModal(); }
    $('#p-close').focus();
  }
  var closing = false;
  function close() {
    if (!dlg.open || closing) return;
    if (reduce.matches) { dlg.close(); return; }
    closing = true; dlg.classList.add('closing');
    setTimeout(function () { closing = false; dlg.classList.remove('closing'); dlg.close(); }, 210);
  }
  dlg.addEventListener('close', function () {
    if (frame) { frame.onload = null; frame.parentNode.removeChild(frame); frame = null; }
    var it = cur() || opener;
    if (it && !it.el.hidden) { it.el.querySelector('.hit').focus({ preventScroll: true }); it.el.scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' }); }
  });
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.classList.contains('pop')) close(); });
  function step(d) { if (list.length < 2) return; at = (at + d + list.length) % list.length; show(false); }
  $('#p-prev').addEventListener('click', function () { step(-1); });
  $('#p-next').addEventListener('click', function () { step(1); });
  $('#p-close').addEventListener('click', close);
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
  var dt = THEMES.filter(function (x) { return x.id === DEF; })[0];
  if (dt) document.documentElement.style.setProperty('--pic-bg', tok(dt, '--paper'));   /* behind a picture: the default theme's paper */
  liveBtn.setAttribute('aria-checked', String(state.live));
  applyMode(); applyTheme(); apply(false);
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
  const S = require('./save-item.js');
  const order = Object.keys(S.TYPES);
  const rank = id => { const g = S.GROUPS.indexOf(id.split('-')[0]); return (g === -1 ? 99 : g) * 1000 + Number(id.split('-')[1]); };
  const all = S.items().filter(i => i.h.id);
  const items = order.flatMap(t => all.filter(i => i.h.type === t).sort((a, b) => rank(a.h.id) - rank(b.h.id) || a.h.id.localeCompare(b.h.id)));
  const g = module.exports({ S, items, order });
  console.log(`Wrote gallery.html (${Math.round(g.bytes / 1024)} KB, ${items.length} items) in ${S.LIB}.`);
}
