#!/usr/bin/env node

/**
 * Hands one library item to a project, as a small copy. No dependencies. the design-plus skill's references/use-an-item.md;
 * visual items (a visual script in their block): its references/writing-a-picture.md. Lives in <library>/support/; the items are in
 * <library>/items/<type folder>/. Commands as run from the library folder:
 *
 *   node support/item.js <id> [<id> ...] [--json]      an item's own block (or visual script), data note, recipe, scoped CSS and script (never the engine);
 *                                              an item holding boxes (slide, layout, masthead): html with each box emptied, and visuals: [{ spot, id, script, data }]
 *   node support/item.js script <id> --file <source> [--spot <spot>] [--data <rows.csv|rows.json>] [--col <slot>=<column>[,<column>]] ...
 *                           [--format <slot>=<spec>] [--json]
 *                                              a visual item's script (or the box in --spot) with its header filled (MANUAL:, info:, note: lines on stderr)
 *   node support/item.js script <new id> --from <old.visual.js> [--spot <spot>] [--file <source>] [--data <rows>] [--col ...]
 *                                              a swap: keeps file and every *_file, carries the slots (and formats) the new item has
 *   node support/item.js run <id|file.visual.js> [<id> ...] [--spot <spot>] [--data <rows>] [--theme <TH id>]
 *                                              runs a visual script in Node: one line per script (per box of an item holding boxes; for a folder item each
 *                                              <spot>.visual.js on its sample.json rows), what it returned and its checks
 *   node support/item.js check <id> [<id> ...] [--build <build-index.js>]  the build's checks for those items only; writes nothing (a folder item: its folder checks)
 *   node support/item.js users <id>            every item that refers to that id (a box, boxes: line, fonts:, frames:, on_item), or "nothing uses <id>"
 *   node support/item.js files <id> [--json]   a folder item's files a tool copies (all but item.md, sample.json, preview.html), as paths from the library folder
 *   node support/item.js shot <id> [--out <file.png>] [--theme <TH id>] [--browser <path>]
 *                                              a headless Chrome or Edge picture of the item, to look at (its page and the .png in the temporary folder)
 *   A .jsx item (items/<hero-cards|tables|layout|controls|slides>/<id>-<name>.jsx): check runs its file's checks, then draws it
 *   from its sample with the starter's tool (support/react-draw.js; a slide in the deck frame) and names any drawing error; shot
 *   pictures it. Both write their page and picture in the system's temporary folder (design-library-pages/), never in the library.
 *   node support/item.js theme <TH id> [--json] [--fonts]
 *                                              the theme's tokens as a :root block (--fonts adds its embedded font)
 *
 * Folder items (themes, shells, mastheads, controls, navs, motions, slide effects, slides, layouts, text boxes) are read by pieces.js: `files`, `check`, `run`, `shot` and `theme` answer
 * for them; every other command here (--json, script) is for the one-file items, and for a folder item says so and names `files <id>`.
 * Also a module: require('<library>/support/item.js') gives pieces, pieceOf, previewOf, filesOf, runPiece, visualItems and get, items, themeOf, copyOf, scriptOf, runOne, loadRows, parseNote, scopeCss, parse, serialize.
 * A visual drawing with another library (D3 ...): --json gives scripts (the pinned library files a page loads once, from LIBRARIES below).
 */

const fs = require('fs');
const path = require('path');
const CORE = require('./host-runtime.js');   // the runtime's core (no DOM): header, run, checks, lint, format

/* ---------- the library on disk: <library>/items/<type folder>/<id>-<name>.html (charts, tables, hero cards, animations),
   <library>/items/<type folder>/<id>-<name>/ (the other nine type folders: themes, font-sets, card-frames, shells, mastheads, controls, nav, slides, layout;
   support/pieces.js). Only the four one-file types are read by items() and get(). ---------- */
const LIB = path.resolve(__dirname, '..');   // support/ sits inside the library folder
const TYPES = { slide: 'slides', chart: 'charts', table: 'tables', 'hero card': 'hero-cards', animation: 'animations', motion: 'motion', effect: 'effects', layout: 'layout', masthead: 'mastheads', shell: 'shells', control: 'controls', nav: 'nav', theme: 'themes', 'font-set': 'font-sets', 'card-frame': 'card-frames' };
const TYPE_OF_DIR = Object.fromEntries(Object.entries(TYPES).map(([t, d]) => [d, t]));
const FOLDER_DIRS = ['slides', 'layout', 'mastheads', 'shells', 'controls', 'nav', 'motion', 'effects', 'themes', 'font-sets', 'card-frames'];
const DEFAULT_THEME = 'TH-01';
function readHeader(text) {
  const m = text.match(/<!-- ITEM\n([\s\S]*?)-->/);
  if (!m) return null;
  const h = {};
  m[1].split('\n').forEach(l => { const k = l.match(/^(\w+):\s*(.*)$/); if (k) h[k[1]] = k[2].trim(); });
  return h;
}
/* ---------- a visual file: items/<type folder>/<id>-<name>.visual.js (the design-plus skill's references/add-an-item.md) ----------
   Top comments: line 1 as a project copy reads it ("// <id> <name>, copied from the design library. Edit freely."), so a plain file
   copy is recognised by every tool; Use for; data, recipe, loads, maps (the pinned library files and maps it needs), frames, fits;
   from: (the skill it came from). The type is its type folder. Then the consts, the named exports (css, sample, and the extras:
   keyHtml, basisLine, motionJs, wrapHtml) and the default export. The tools read it as the old one-file
   page: virtualText() builds that page's text (no engine, tokens or kit), so every check and print works on it. */
const BASIS = 'What is measured, the period and the basis. Sample values.';
const CHART_TITLE = 'Heading: what is measured, the period';
const HEAD_KEYS = ['data', 'recipe', 'frames', 'fits'];
/* line 1 names the id and the name; what follows them ("copied from the design library. Edit freely." in every item today) is free */
const LINE_ONE = /^([A-Z]{2}-\d{2,}) ([^\s,]+)(?:[,\s].*)?$/;
/* line 2 is the purpose, as written (any words), unless it is a "key: value" line; a "Use for ..." line further down also counts */
const TOP_KEY = /^(data|recipe|frames|fits|loads|maps|from|kind|options|settings|places|acts|sits|boxes|fonts|sample|suggested frame):/;
function splitVisual(text) {
  const lines = text.split('\r\n').join('\n').split('\n'), head = [], body = [], names = [];
  let i = 0;
  while (i < lines.length && (/^\/\//.test(lines[i]) || !lines[i].trim())) head.push(lines[i++]);
  while (i < lines.length) {
    const m = /^export const (\w+)\s*=/.exec(lines[i]);
    if (!m) { body.push(lines[i++]); continue; }
    names.push(m[1]);
    if (/;\s*$/.test(lines[i])) { i++; continue; }   // one line
    while (i < lines.length && !/^(`|\]|\})?;$/.test(lines[i])) i++;   // to its closing line: `; ]; or };
    i++;
  }
  return { head, script: body.join('\n').replace(/^\s*\n/, '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '') + '\n', names };
}
/* type: what the type folder holds (a visual's line 1 names only its id and name) */
function visualHeader(head, type) {
  const h = {};
  head.forEach((l, i) => {
    const t = l.replace(/^\/\/\s?/, '').trim(); let m;
    if (i === 0 && (m = /^([A-Z]{2}-\d{2,}) (\S+) \(([^)]+)\), from: (.*)$/.exec(t))) { h.id = m[1]; h.name = m[2]; h.type = m[3]; h.from = m[4].trim(); }   // the form before line 1 matched a copy's
    else if (i === 0 && (m = LINE_ONE.exec(t))) { h.id = m[1]; h.name = m[2]; if (type) h.type = type; }
    else if (!h.purpose && ((i === 1 && t && !TOP_KEY.test(t)) || /^(?:Use for|WRITE)\b/.test(t))) h.purpose = t;   // line 2: the purpose, as written
    else if ((m = /^(\w+):\s*(.*)$/.exec(t)) && HEAD_KEYS.includes(m[1])) h[m[1]] = m[2].trim();
  });
  return h;
}
/* the values of the named exports, by running the file with "export const" as "const" (nothing runs but the consts) */
function visualExports(text, names) {
  const src = text.replace(/^export const /gm, 'const ').replace(/^export default\s*/m, 'var __default = ');
  return new Function('"use strict";\n' + src + '\nreturn {' + names.map(n => `${n}: ${n}`).join(', ') + '};')();
}
/* the page's pieces from a visual file: the markup of the box and what sits round it (wrap, key, basis), the css, the item's own js */
function visualPage(h, script, ex) {
  const css = String(ex.css || '').trim(), w = ex.wrapHtml || {};
  const libs = LIBRARIES.filter(l => l.urls && (l.uses || []).some(r => r.test(script + css))).flatMap(l => l.urls).map(u => `\n<script src="${u}"></script>`).join('')
    + mapsOfScript(script).map(m => `\n<script src="../support/maps/${m}.js"></script>`).join('');
  const before = w.before !== undefined ? w.before : h.type === 'chart' ? `<h2>${CHART_TITLE}</h2>` : '';
  const box = w.box !== undefined ? w.box : h.type === 'chart' ? ' class="chart"' : '';
  const rows = ex.sample && !Array.isArray(ex.sample) ? ex.sample : { sample: ex.sample || [] };
  const body = `<div class="fit">\n${before ? before + '\n' : ''}<!-- ITEM:START -->\n<div${box} data-visual>\n<script type="text/x-visual">\n${script.replace(/<\/script/gi, '<\\/script')}</script>\n<script type="application/json" data-rows>${JSON.stringify(rows)}</script>\n</div>\n${ex.keyHtml ? ex.keyHtml.trim() + '\n' : ''}<p class="basis${w.basisClass ? ' ' + w.basisClass : ''}">${ex.basisLine || BASIS}</p>\n<!-- ITEM:END -->${w.after ? '\n' + w.after : ''}\n</div>`;
  return { css, libs, body, js: String(ex.motionJs || '').trim() };
}
const itemComment = h => `<!-- ITEM\n${['id', 'type', 'name', 'purpose', 'frames', 'data', 'recipe', 'fits'].filter(k => h[k]).map(k => `${k}: ${h[k]}`).join('\n')}\n-->`;
function virtualText(h, pg, animate) {
  return `<!doctype html>\n${itemComment(h)}\n<html lang="en">\n<head>\n<style id="item-css">\n${pg.css}\n</style>${pg.libs}\n</head>\n<body${animate ? ' data-animate' : ''}>\n${pg.body}\n${pg.js ? `<script id="item-js">\n${pg.js}\n</script>\n` : ''}</body>\n</html>\n`;
}
/* No preview is ever written in the library: gallery.html holds every item's page inside itself, and check and shot write
   theirs in a temporary folder (tempPage). A page's links to the library ("../support/...", "../items/...", written as if
   from a folder one below the library) are rewritten for where the page is opened (pageAt). */
const previewName = h => `${h.id}-${h.name}.html`;
const pageAt = (html, base) => String(html).replace(/(\b(?:src|href)\s*=\s*")\.\.\//g, `$1${base}`);
const libUrl = () => 'file:///' + encodeURI(LIB.split(path.sep).join('/').replace(/^\//, '')) + '/';
function tempPage(name, html) {
  const dir = path.join(require('os').tmpdir(), 'design-library-pages');
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, name);
  fs.writeFileSync(f, pageAt(html, libUrl()));
  return f;
}
/* Every one-file item: { file, rel (from the library folder: items/<type folder>/<file>), text, h (its header) }.
   A .visual.js item also has src (the file), ex (its named exports) and script. The folder types are not here: pieces() has them. */
function items() {
  const out = [];
  Object.values(TYPES).forEach(dir => {
    if (FOLDER_DIRS.includes(dir)) return;
    const base = `items/${dir}`, d = path.join(LIB, base);
    if (!fs.existsSync(d)) return;
    fs.readdirSync(d).filter(f => f.endsWith('.visual.js') || (f.endsWith('.html') && !f.endsWith('.preview.html'))).sort().forEach(f => {
      const file = path.join(d, f);
      const text = fs.readFileSync(file, 'utf8').split('\r\n').join('\n');   // a git checkout may give CRLF
      if (!f.endsWith('.visual.js')) return out.push({ file, rel: `${base}/${f}`, text, h: readHeader(text) || {} });
      const sp = splitVisual(text), h = visualHeader(sp.head, TYPE_OF_DIR[dir]);
      let ex = {}, bad = '', top = {}, page = '';
      try { ex = visualExports(text, sp.names); } catch (e) { bad = e.message; }
      /* a malformed file is read all the same, its fault in bad: the build reports it as this item's problem, never stops */
      try { top = CORE.header(sp.head.join('\n') + '\nconst file = null;'); page = virtualText(h, visualPage(h, sp.script, ex), h.type === 'animation'); } catch (e) { bad = bad || e.message; }
      // loads, maps: what its own // loads: and // maps: lines say (build-index.js checks them against what it draws)
      out.push({ file, rel: `${base}/${f}`, src: text, ex, bad, script: sp.script, h, loads: top.loads, maps: top.maps, text: page });
    });
  });
  return out;
}
/* The charts, tables, hero cards and animations only: the one-file items the build still writes. */
const visualItems = () => items().filter(i => !FOLDER_DIRS.includes(TYPES[i.h.type]));
/* ---------- .jsx items: hero cards, tables, text boxes, controls and slides ----------
   Each is one file, items/<type folder>/<id>-<name>.jsx, and nothing else holds that id. Its top comment lines are its header
   (line 1 "// <id> <name>, copied from the design library ...", "// Use for ...", then "<key>: <value>" lines: data, frames,
   recipe ...), it exports its made-up sample, its css (export const css), and a default Preview, and its outer element carries
   data-lib="<id>" (a slide: <Slide layout="<id>">).
   jsxItems(): every .jsx as { file, rel, itemRel, jsx, text: '', h, react: true }. */
const REACT_DIRS = { 'hero-cards': 'hero card', tables: 'table', layout: 'layout', controls: 'control', slides: 'slide' };
const JSX_LINE_ONE = /^\/\/ ([A-Z]{2}-\d{2,}) ([^\s,]+)(?:[,\s]|$)/;   // line 1 names the id and the name; the words after them are free
const JSX_KEYS = ['data', 'recipe', 'frames', 'fits', 'kind', 'options', 'settings', 'places', 'acts', 'sits', 'boxes'];
function reactHeader(text, type) {
  const h = { type };
  const lines = text.split('\r\n').join('\n').split('\n');
  for (let i = 0; i < lines.length && /^\/\//.test(lines[i]); i++) {
    const t = lines[i].replace(/^\/\/\s?/, '').trim(); let m;
    if (i === 0 && (m = JSX_LINE_ONE.exec(lines[i]))) { h.id = m[1]; h.name = m[2]; }
    else if (!h.purpose && ((i === 1 && t && !TOP_KEY.test(t)) || /^Use for\b/.test(t))) h.purpose = t;   // line 2: the purpose, as written
    else if ((m = /^(\w+):\s*(.*)$/.exec(t)) && JSX_KEYS.includes(m[1]) && h[m[1]] === undefined) h[m[1]] = m[2].trim();
  }
  return h;
}
function jsxItems() {
  const out = [];
  Object.entries(REACT_DIRS).forEach(([dir, type]) => {
    const d = path.join(LIB, 'items', dir);
    if (!fs.existsSync(d)) return;
    fs.readdirSync(d).filter(f => /\.jsx$/.test(f)).sort().forEach(f => {
      const file = path.join(d, f), jsx = fs.readFileSync(file, 'utf8').split('\r\n').join('\n');
      out.push({ file, rel: `items/${dir}/${f}`, itemRel: `items/${dir}/${f}`, jsx, text: '', h: reactHeader(jsx, type), react: true });
    });
  });
  return out;
}
const jsxOf = id => jsxItems().find(r => r.h.id === id) || null;
/* a .jsx item's own css (export const css = `...`;), as its text */
const jsxCss = t => { const m = /^export const css = `([\s\S]*?)`;[ \t]*$/m.exec(String(t || '')); return m ? m[1].replace(/\\([\\`$])/g, '$1').trim() : ''; };
/* draws a .jsx item (react-draw.js) into a page in the temporary folder: { html, error }, error null when it drew with no page error */
function drawReact(r, opts = {}) {
  const D = require('./react-draw.js');
  const html = D.build(LIB, r.file, r.h.type === 'slide' ? 'deck' : 'dashboard');
  const out = tempPage(`${r.h.id}-${r.h.name}.html`, html);
  return { html: out, error: D.drawError(out, browsers(opts.browser)) };
}
function themeOf(id = DEFAULT_THEME) {   // { css, series } from the theme folder's theme.css
  return P.pieceTheme(id);
}
/* A theme's embedded font faces (the inside of its <style id="theme-fonts">), or '' when it has none. Held only in the theme item. */
function fontsOf(id = DEFAULT_THEME) {
  const p = P.pieceOf(id);
  return p && p.kind === 'theme' && p.has('theme-fonts.css') ? p.read('theme-fonts.css') : '';
}
const tokensBlock = theme => `<style id="tokens">:root {\n${Object.entries(theme.css).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n  --series: ${theme.series.join(' ')};\n}</style>`;
const S = { items, themeOf, fontsOf, tokensBlock };

/* ---------- a small HTML tree: enough for item blocks ---------- */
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
const escText = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = s => escText(s).replace(/"/g, '&quot;');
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
const textOf = n => (typeof n === 'string' ? n : n.comment ? '' : n.raw !== undefined ? '' : (n.children || []).map(textOf).join(''));

/* ---------- the data note: "data: label (text, one); value (number, one or more)" ---------- */
const SLOT = /^([a-z][a-z0-9_-]*) \((text|number|figure), (one|one or more|optional|any|figure)\)$/;   // as host-runtime.js parseNote
function parseNote(line) {
  if (!line) return null;
  const slots = line.split(';').map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(SLOT); return m ? { name: m[1], kind: m[2], count: m[3] } : { bad: s }; });
  return slots;
}

/* ---------- items ---------- */
const all = () => S.items();
function get(id) {
  const it = all().find(i => i.h.id === id);
  if (!it && P.pieceOf(id)) throw new Error(`${id} is a folder item (${P.pieceOf(id).folderRel}): node support/item.js files ${id} lists its files`);
  if (!it) throw new Error(`no item ${id}`);
  return it;
}
const blockOf = text => { const a = text.indexOf('<!-- ITEM:START -->'), b = text.indexOf('<!-- ITEM:END -->'); return a === -1 || b === -1 ? '' : text.slice(a + 19, b).trim(); };
const compactJson = html => html.replace(/(<script type="application\/(?:json|draw\+json)"[^>]*>)([\s\S]*?)(<\/script>)/g, (m, a, j, b) => { try { return a + JSON.stringify(JSON.parse(j)) + b; } catch (e) { return m; } });
/* Every selector of an item's own CSS, prefixed with [data-item="<id>"], so two items never share a class by accident. */
function scopeCss(css, id) {
  const pre = `[data-item="${id}"]`;
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // keyframe names are global: each takes the item id, so two items never share one
  [...new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]))].filter(k => !k.startsWith(id)).forEach(k => {
    css = css.replace(new RegExp(`@keyframes\\s+${k}\\b`, 'g'), `@keyframes ${id}-${k}`)
      .replace(new RegExp(`(animation(?:-name)?\\s*:[^;}]*?)\\b${k}\\b`, 'g'), `$1${id}-${k}`);
  });
  let out = '', i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open === -1) break;
    const sel = css.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
    const body = css.slice(open + 1, j - 1);
    if (/^@(media|supports)/.test(sel)) out += `${sel} {\n${scopeCss(body, id)}}\n`;
    else if (/^@/.test(sel)) out += `${sel} {${body}}\n`;
    else out += sel.split(/,(?![^(]*\))/).map(s => s.trim()).map(s => (/^(html)?\.play\b/.test(s) ? s.replace(/^(html)?\.play/, `${pre}.play`)   // an animation plays when its wrapper has .play
      : /^(html|body|:root)\b/.test(s) ? s.replace(/^(\S+)/, `$1 ${pre}`) : `${pre} ${s}`)).join(', ') + ` {${body}}\n`;
    i = j;
  }
  return out.trim();
}
/* What a project copies: the block in its wrapper, the data note and recipe, the item's own CSS (scoped) and script. */
function copyOf(it) {
  const h = it.h, id = h.id;
  const css = ((it.text.match(/<style id="item-css">([\s\S]*?)<\/style>/) || [])[1] || '').trim();
  const js = ((it.text.match(/<script id="item-js">([\s\S]*?)<\/script>/) || [])[1] || '').trim();
  const block = compactJson(blockOf(it.text));
  const out = { id, type: h.type, name: h.name, purpose: h.purpose, library: libraryOf(it), data: parseNote(h.data) || [], dataLine: h.data || '', recipe: h.recipe || '', css: css ? scopeCss(css, id) : '', js };
  if (h.type === 'animation') {   // what it moves and where it fits; its script runs once per copy, inside that copy (host-motion.js)
    if (js) out.js = `ItemMotion.attach('${id}', function (document, window, ItemEngine, addEventListener) {\n${js}\n});`;
  }
  if (isVisual(block)) {   // a visual item: its script and what goes beside it; no html
    const v = visualParts(block), maps = mapsOfScript(v.script), scripts = scriptsOf(it);
    const top = [`// ${id} ${h.name}, copied from the design library. Edit freely.`];
    if (h.data) top.push(`// data: ${h.data}`);
    if (h.recipe) top.push(`// recipe: ${h.recipe}`);
    if (scripts.length) top.push(`// loads: ${scripts.join(' ')}`);
    if (maps.length) top.push(`// maps: ${maps.join(' ')}`);
    let body = v.script;
    const rawCss = it.ex && it.ex.css ? String(it.ex.css).trim() : '';
    if (rawCss) { const at = body.search(/^export default\b/m); const blk = `export const css = \`\n${rawCss.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\n\`;\n\n`; body = at === -1 ? body + blk : body.slice(0, at) + blk + body.slice(at); }
    return Object.assign(out, { script: top.join('\n') + '\n' + body, key: v.key, basis: v.basis, scripts, maps });
  }
  const maps = mapsOf(block);
  if (maps.length) out.maps = maps;   // the support/maps/<name>.js files a page loads once, before host-runtime.js draws   // a freeform item: its own draw function, and the library files a page loads once
  let html = block;
  if (holdsBoxes(block)) {   // boxes inside a slide, layout or masthead: each box's script apart, the box emptied in the html
    const { tree, boxes } = boxesOf(block, id);
    out.visuals = boxes.map(b => boxCopy(b, it));
    boxes.forEach(b => {
      const n = b.node, cls = attr(n, 'class');
      n.attrs = [].concat(cls !== null ? [['class', cls]] : [], b.ownSpot ? [['data-spot', b.ownSpot]] : [], [['data-item', b.id], ['data-visual-file', '']]);
      n.children = [];
    });
    html = serialize(tree);
  }
  if (h.type === 'slide') { out.html = html; out.spots = spotsOf(html); }
  else if (h.type === 'theme') { out.html = ''; }
  else out.html = `<div data-item="${id}">\n${html}\n</div>`;
  return out;
}
const spotsOf = html => { const s = []; walk(parse(html), n => { const v = attr(n, 'data-spot'); if (v) s.push(v); }); return s; };

/* ---------- which outside drawing library an item uses, read from the item itself ----------
   One row per library: `uses` is tested on what a project copies (the block, the item's own CSS and script),
   `loads` on the item's script tags (every item loads the ECharts CDN for the engine, so that tag alone means nothing).
   An item matching no row is plain HTML/CSS. To recognise another library, add a row here; build-index.js shows it
   in the index lines and the gallery, and `--json` carries it.
   `urls`: the pinned script files a freeform item may load for that library, in load order. They are the
   only outside files the build allows besides the ECharts CDN, and `--json` lists the ones an item loads as `scripts` (a host page
   carries each once). A row without urls needs nothing loaded (ECharts comes with every page; SVG is the browser's own). */
const LIBRARIES = [
  { name: 'ECharts', uses: [/\bdata-echart\b/, /\becharts\.(init|getInstanceByDom|graphic)\b/] },
  { name: 'D3', uses: [/\bd3\.(select|selectAll|create|scale\w*|axis\w*|line|area|arc|pie|stack|geo\w*|force\w*)\b/], loads: [/\/d3(@[\d.]+)?(\/dist)?\/d3(\.min)?\.js/i],
    urls: ['https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js'] },
  { name: 'Plotly', uses: [/\bPlotly\.(newPlot|react|plot)\b/], loads: [/plotly[\w.-]*\.js/i],
    urls: ['https://cdn.jsdelivr.net/npm/plotly.js-dist-min@2.35.2/plotly.min.js'] },
  { name: 'Chart.js', uses: [/\bnew\s+Chart\s*\(/], loads: [/\/chart\.js(@[\d.]+)?\//i],
    urls: ['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js'] },
  { name: 'Vega-Lite', uses: [/\bvegaEmbed\s*\(/], loads: [/vega-embed/i],
    urls: ['https://cdn.jsdelivr.net/npm/vega@5.30.0/build/vega.min.js', 'https://cdn.jsdelivr.net/npm/vega-lite@5.21.0/build/vega-lite.min.js', 'https://cdn.jsdelivr.net/npm/vega-embed@6.26.0/build/vega-embed.min.js'] },
  { name: 'SVG', uses: [/['"]http:\/\/www\.w3\.org\/2000\/svg['"]/] }   // drawn by hand in the draw function: nothing to load
];
const LIBRARY_URLS = LIBRARIES.flatMap(l => l.urls || []);
/* The library script files an item loads (its <script src> tags that are a LIBRARIES url), in the table's order. */
function scriptsOf(it) {
  const srcs = [...it.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*"([^"]*)"/g)].map(m => m[1]);
  return LIBRARY_URLS.filter(u => srcs.includes(u));
}
/* The maps an item draws ("map": "<name>" in its chart JSON, for a map series or geo) that the library ships as
   support/maps/<name>.js: a page carries each once, before host-runtime.js, which registers it. Another map is one more file there. */
const MAPS_DIR = path.join(LIB, 'support', 'maps');
function mapsOf(block) {
  const names = [...String(block || '').matchAll(/"map"\s*:\s*"([\w-]+)"/g)].map(m => m[1]);
  return [...new Set(names)].filter(n => fs.existsSync(path.join(MAPS_DIR, n + '.js')));
}
const mapFile = name => path.join(MAPS_DIR, name + '.js');
const PLAIN_LIBRARY = 'HTML/CSS';
function libraryOf(it) {
  if (it.react) return /<Chart\b|from ["']echarts["']/.test(it.jsx) ? 'ECharts' : PLAIN_LIBRARY;   // a React-only item: ECharts when it draws a <Chart>
  const own = [blockOf(it.text), (it.text.match(/<style id="item-css">([\s\S]*?)<\/style>/) || [])[1] || '', (it.text.match(/<script id="item-js">([\s\S]*?)<\/script>/) || [])[1] || ''].join('\n');
  const srcs = [...it.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*"([^"]*)"/g)].map(m => m[1]);
  const hits = LIBRARIES.filter(l => (l.uses || []).some(r => r.test(own)) || (l.loads || []).some(r => srcs.some(s => r.test(s)))).map(l => l.name);
  // a visual script: another library when it uses one; else ECharts when it returns an option, plain HTML when it builds h.html
  const block = blockOf(it.text);
  if (isVisual(block) && !hits.length) return /\bh\.html\s*`/.test(own) ? PLAIN_LIBRARY : 'ECharts';
  // boxes inside the item: ECharts when any box's script does not build h.html
  if (holdsBoxes(block) && !hits.length) return boxesOf(block).boxes.some(b => !/\bh\.html\s*`/.test(b.script)) ? 'ECharts' : PLAIN_LIBRARY;
  return hits.length ? hits.join(' + ') : PLAIN_LIBRARY;
}
/* ---------- boxes: every [data-visual] element in a block, with its spot (its own data-spot or its nearest holder's), the item
   whose script it holds (data-item, else the item itself), its script as written and its sample rows ---------- */
function boxesOf(block, ownId) {
  const tree = parse(block || ''), boxes = [];
  const go = (n, spot) => {
    if (typeof n !== 'object' || n.comment) return;
    const s = attr(n, 'data-spot') || spot;
    if (n.tag !== '#root' && attr(n, 'data-visual') !== null) {
      const kids = elements(n), x = kids.find(k => k.tag === 'script' && attr(k, 'type') === 'text/x-visual'), r = kids.find(k => k.tag === 'script' && attr(k, 'data-rows') !== null);
      let rows = null, rowsError = null;
      if (r) { try { rows = JSON.parse(r.raw); } catch (e) { rowsError = e.message; } }
      boxes.push({ node: n, spot: s || null, ownSpot: attr(n, 'data-spot'), id: attr(n, 'data-item') || ownId || null, kids, rows, rowsError,
        script: x ? x.raw.replace(/^\s*\n/, '').replace(/\s+$/, '') + '\n' : '' });
      return;
    }
    (n.children || []).forEach(c => go(c, s));
  };
  go(tree, null);
  return { tree, boxes };
}
/* A visual item: its block IS one box (then an optional key and basis line): charts, tables, hero cards, animations, text boxes.
   An item that holds boxes (a slide, a layout with a chart spot, a masthead's period): boxes inside other markup. */
function isVisual(block) {
  if (!/<script type="text\/x-visual"/.test(block || '')) return false;
  const { tree, boxes } = boxesOf(block);
  return boxes.length === 1 && boxes[0].node === elements(tree)[0];
}
const holdsBoxes = block => /<script type="text\/x-visual"/.test(block || '') && !isVisual(block);
/* What a project copies for one box: { spot, id, script (lines 1 and 2 of the item it names, as copyOf), data, dataLine, recipe, scripts, maps } */
function boxCopy(b, it) {
  let src = it;
  if (b.id && b.id !== it.h.id) { try { src = get(b.id); } catch (e) { src = null; } }
  const h = src ? src.h : {}, id = b.id || it.h.id, scripts = src ? scriptsOf(src) : [], maps = mapsOfScript(b.script);
  const top = [`// ${id} ${h.name || 'unknown'}, copied from the design library. Edit freely.`];
  if (h.data) top.push(`// data: ${h.data}`);
  if (h.recipe) top.push(`// recipe: ${h.recipe}`);
  if (scripts.length) top.push(`// loads: ${scripts.join(' ')}`);
  if (maps.length) top.push(`// maps: ${maps.join(' ')}`);
  return { spot: b.spot, id, script: top.join('\n') + '\n' + b.script, data: parseNote(h.data) || [], dataLine: h.data || '', recipe: h.recipe || '', scripts, maps };
}
/* ---------- visual items: <div class="chart" data-visual> holding script[type="text/x-visual"] and script[data-rows] ---------- */
/* the block's script (as written, no lines added), its sample rows ({ sample: [...] }), its key and basis line */
function visualParts(block) {
  const out = { script: '', rows: null, rowsError: null, key: '', basis: '' };
  walk(parse(block || ''), n => {
    if (n.tag === 'script' && attr(n, 'type') === 'text/x-visual') out.script = n.raw.replace(/^\s*\n/, '').replace(/\s+$/, '') + '\n';
    else if (n.tag === 'script' && attr(n, 'data-rows') !== null) { try { out.rows = JSON.parse(n.raw); } catch (e) { out.rowsError = e.message; } }
    else if (hasClass(n, 'key') && !out.key) out.key = serialize(n);
    else if (n.tag === 'p' && hasClass(n, 'basis')) out.basis = textOf(n).replace(/\s+/g, ' ').trim();
  });
  return out;
}
/* the support/maps/<name>.js files a visual script draws: map: "<name>" in its option */
const mapsOfScript = s => [...new Set([...String(s || '').matchAll(/["']?\bmap["']?\s*:\s*["']([\w-]+)["']/g)].map(m => m[1]))].filter(n => fs.existsSync(path.join(MAPS_DIR, n + '.js')));

/* ---------- old-form chart JSON, read only by the deck's convert command ---------- */
/* All objects marked "slot" in an old-form chart option, with their parent array and index. */
function marks(o) {
  const out = [];
  const go = (x, parent, key) => {
    if (Array.isArray(x)) return x.forEach((v, i) => go(v, x, i));
    if (!x || typeof x !== 'object') return;
    if (typeof x.slot === 'string') out.push({ obj: x, parent, key });
    Object.keys(x).forEach(k => go(x[k], x, k));
  };
  go(o, null, null);
  return out;
}
const slotNames = spec => spec.split(':')[0].split(',').map(s => s.trim().replace(/^=/, ''));   // "=value": follows the value slot's first column

/* ---------- slide spots: data-spot on each chart and each piece of text ---------- */
const SPOT = /^(kicker|headline|chart|bullets|text|figure|table|footnote)(-\d+)?$/;
const hasClass = (n, c) => (' ' + (attr(n, 'class') || '') + ' ').includes(` ${c} `);
const skip = n => /^(script|style)$/.test(n.tag) || (n.tag === 'aside' && hasClass(n, 'notes'));
/* Marks every chart and piece of visible text in a slide that is not marked yet, numbering repeats (bullets, bullets-2). */
function markSpots(html) {
  const tree = parse(html), count = {};
  walk(tree, n => { const v = attr(n, 'data-spot'); if (v) { const k = v.replace(/-\d+$/, ''); count[k] = Math.max(count[k] || 0, +(v.match(/-(\d+)$/) || [0, 1])[1]); } });
  const name = k => { count[k] = (count[k] || 0) + 1; return count[k] === 1 ? k : `${k}-${count[k]}`; };
  const visit = n => elements(n).forEach(c => {
    if (skip(c) || attr(c, 'data-spot')) return;
    let k = null;
    if (hasClass(c, 'chart') && attr(c, 'data-echart') !== null) k = 'chart';
    else if (hasClass(c, 'kicker')) k = 'kicker';
    else if (/^(h1|h2|blockquote)$/.test(c.tag) && !count.headline) k = 'headline';   // a quote slide's quote is its headline
    else if (hasClass(c, 'footnote')) k = 'footnote';
    else if (/^(ul|ol)$/.test(c.tag)) k = 'bullets';
    else if (c.tag === 'table') k = 'table';
    else if (/(^|\s)(stat-value|row-key|text-[3-9]xl)(\s|$)/.test(attr(c, 'class') || '')) k = 'figure';
    else if (c.children.some(x => typeof x === 'string' && x.trim())) k = 'text';
    if (k) setAttr(c, 'data-spot', name(k)); else visit(c);
  });
  visit(tree);
  return serialize(tree);
}

/* ---------- checks build-index.js runs ---------- */
function slideProblems(html) {
  const out = [], tree = parse(html), seen = {};
  walk(tree, n => {
    if (skip(n)) return false;
    const v = attr(n, 'data-spot');
    if (v) { if (!SPOT.test(v)) out.push(`data-spot="${v}" is not one of kicker, headline, chart, bullets, text, figure, table, footnote (with -2, -3 for repeats)`); if (seen[v]) out.push(`data-spot="${v}" is used twice`); seen[v] = 1; }
    if (hasClass(n, 'chart') && attr(n, 'data-echart') !== null && !/^chart(-\d+)?$/.test(v || '')) out.push('a chart without data-spot="chart"');
    if (v) return false;   // everything inside a spot belongs to it
    const loose = n.children.find(x => typeof x === 'string' && x.trim());
    if (loose && n.tag !== '#root') out.push(`text outside a spot: "${loose.trim().slice(0, 40)}"`);
  });
  if (!seen.headline) out.push('no data-spot="headline"');
  return out;
}
/* ---------- rows from a file ---------- */
function csvRows(file) {   // a CSV's rows, every cell as text
  const t = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  if (/\.json$/i.test(file)) return JSON.parse(t);
  const lines = t.split(/\r?\n/).filter(l => l.trim());
  const cells = l => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const head = cells(lines[0]);
  return lines.slice(1).map(l => { const c = cells(l), r = {}; head.forEach((h, i) => { r[h] = c[i] === undefined ? '' : c[i]; }); return r; });
}
/* Rows for a visual script: a CSV with the row-value rule (number, null, else text), or a JSON list of records.
   Over 10,000 rows stops: a visual reads a prepared table. */
const ROW_LIMIT = 10000;
function loadRows(file, name = file) {
  const rows = /\.json$/i.test(file) ? JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) : csvRows(file).map(r => { const o = {}; Object.keys(r).forEach(k => { o[k] = CORE.cellValue(r[k]); }); return o; });
  if (!Array.isArray(rows)) throw new Error(`${name} is not a list of records`);
  if (rows.length > ROW_LIMIT) throw new Error(`${name} has ${rows.length.toLocaleString('en-US')} rows; a visual reads a prepared table: aggregate it in Python`);
  return rows;
}
const columnsOf = rows => [...new Set((rows || []).slice(0, 200).flatMap(r => (r && typeof r === 'object' ? Object.keys(r) : [])))];
/* The sample wording the checks warn on outside the library: support/wording.json "sample". */
function sampleWords() { try { return JSON.parse(fs.readFileSync(path.join(LIB, 'support', 'wording.json'), 'utf8')).sample || []; } catch (e) { return []; } }
/* The text in an item's sample rows (labels, notes): a project's script or basis line still holding it is flagged. */
function sampleTexts(it) {
  const v = visualParts(blockOf(it.text)), out = new Set();
  Object.values(v.rows || {}).forEach(rows => (Array.isArray(rows) ? rows : []).forEach(r => Object.values(r || {}).forEach(x => { if (typeof x === 'string' && x.trim().length >= 4 && /[a-z]{2}/i.test(x)) out.add(x.trim()); })));
  /* and the item's own sample words in its script: a heading (h1 to h4), a caption (class="cap") and an axis or panel name
     (name: "..."), written to be replaced: a copy still holding one is flagged */
  const hd = CORE.header(v.script), body = v.script.split('\n').slice(hd.lines).join('\n');
  const own = t => { t = String(t).replace(/\s+/g, ' ').trim(); if (t.length >= 4 && /[a-z]{2}/i.test(t) && /\s/.test(t)) out.add(t); };
  [/<h[1-4][^>]*>([^<$]*)/g, /class="cap"[^>]*>([^<$]*)/g, /\b(?:name|text):\s*"([^"]*)"/g].forEach(re => { for (const m of body.matchAll(re)) own(m[1]); });
  /* and the words in its header's *_text consts (a series or axis name moved up out of the body), on the same terms */
  Object.values(hd.texts || {}).forEach(t => { if (typeof t === 'string') own(t); });
  /* a text box's sentences are sample wording: each run of three or more words between its figures */
  if (it.h.type === 'layout') CORE.stringsOf(body).forEach(s => s.text.replace(/<[^>]*>/g, '|').split('|').forEach(p => { const t = p.replace(/\s+/g, ' ').trim(); if (t.split(' ').length >= 3 && /[a-z]{2}/i.test(t)) out.add(t); }));
  return [...out];
}
/* a theme's tokens for a run in Node: the theme folder's theme.css when there is one (series from its --series-N tokens), else the old item */
const themeTokens = id => { let t = null; try { t = P.pieceTheme(id || DEFAULT_THEME); } catch (e) { t = null; } return CORE.tokens(t || themeOf(id || DEFAULT_THEME)); };

/* ---------- script: a visual item's script with its header filled ---------- */
const MONEY = /(paid|amount|cost|allowed|charge|spend|revenue|premium|price|dollar|pmpm|billed|payment|expense|sales|budget|reserve|ibnr)/i;
/* a format for some columns: money words with values of 1,000 or more: $short; values all between -1 and 1 with share, rate or pct in the name: .1%; else "," */
function guessFormat(cols, rows) {
  const all = (rows || []).flatMap(r => cols.map(c => r && r[c])).filter(v => v != null), name = cols.join(' ');
  const vals = all.filter(v => typeof v === 'number' && isFinite(v));
  if (!vals.length && all.length) return { spec: 'text', why: `${cols.join(', ')}: text values` };
  if (!vals.length) return { spec: ',', why: 'no values to go by' };
  if (MONEY.test(name) && Math.max(...vals.map(Math.abs)) >= 1000) return { spec: '$short', why: `money word in ${cols.join(', ')}, values of 1,000 or more` };
  if (/(share|rate|pct)/i.test(name) && vals.every(v => v >= -1 && v <= 1)) return { spec: '.1%', why: `share, rate or pct in ${cols.join(', ')}, values between -1 and 1` };
  return { spec: ',', why: `${cols.join(', ')}: plain numbers` };
}
/* the slot a format const formats: <slot>_format its slot; a bare format the value slot, or, in an item with no value slot
   (a text box, a masthead's period), its first figure slot */
function formatSlot(name, note) {
  if (name !== 'format') return name.slice(0, -7);
  const keys = note.filter(s => s.name).map(s => s.name.replace(/-/g, '_'));
  if (keys.includes('value')) return 'value';
  const fig = note.find(s => s.name && (s.count === 'figure' || s.kind === 'figure'));
  return fig ? fig.name.replace(/-/g, '_') : 'value';
}
const lit = v => (v === null || v === undefined ? 'null' : Array.isArray(v) ? `[${v.map(x => JSON.stringify(x)).join(', ')}]`
  : typeof v === 'object' ? `{${Object.keys(v).map(k => `${JSON.stringify(k)}: ${JSON.stringify(v[k])}`).join(', ')}}` : JSON.stringify(v));
const CONST_LINE = /^(\s*const\s+([A-Za-z_$][\w$]*)\s*=\s*)("(?:[^"\\]|\\.)*"|\[[^\]]*\]|\{[^}]*\}|-?\d[\d.eE+-]*|null)(\s*;?)(\s*\/\/.*)?$/;
/* The script to fill: a visual item's, or (spot) one box of an item that holds boxes: { script, data, recipe, id }. */
function scriptBase(it, spot, notes) {
  const c = copyOf(it), id = it.h.id;
  if (c.script !== undefined) {
    if (spot) notes.push(`--spot ${spot}: ${id} is one visual; ignored`);
    return { script: c.script, data: c.data, recipe: c.recipe, id };
  }
  const vs = c.visuals || [];
  if (!vs.length) throw new Error(`${id} is not a visual item yet (no visual script in its block); it cannot be added`);
  const spots = vs.map(v => v.spot || '(none)').join(', ');
  const v = spot ? vs.find(x => x.spot === spot) : vs.length === 1 ? vs[0] : null;
  if (!v) throw new Error(spot ? `${id} has no box in spot "${spot}" (its boxes: ${spots})` : `${id} holds ${vs.length} boxes (spots: ${spots}): give --spot <spot>`);
  return { script: v.script, data: v.data, recipe: v.recipe, id: v.id };
}
/* A swap: what the old script's header carries over to the new item. Keeps file and every *_file;
   each slot the new item also has, and its format; the new item's other slots come from --col, else a MANUAL line. */
function carryFrom(from, base, notes, info) {
  if (!fs.existsSync(from)) throw new Error(`no file ${from} (--from names the old .visual.js)`);
  const text = fs.readFileSync(from, 'utf8'), hd = CORE.header(text), note = base.data.filter(s => s.name), out = { file: hd.file, files: {}, cols: {}, formats: {}, texts: {}, carried: [] };
  if (hd.file == null) throw new Error(`${from} has no const file`);
  Object.keys(hd.consts).filter(k => /_file$/.test(k)).forEach(k => { out.files[k] = hd.consts[k]; });
  const hasText = CORE.header(base.script).texts || {};   // the words (*_text) the new script also has
  Object.keys(hd.texts || {}).filter(k => k in hasText).forEach(k => { out.texts[k] = hd.texts[k]; out.carried.push(k); });
  note.forEach(s => {
    const k = s.name.replace(/-/g, '_'), v = hd.consts[k];
    if (v == null || (Array.isArray(v) && !v.length) || typeof v === 'object' && !Array.isArray(v)) return;
    const list = [].concat(v), many = s.count === 'one or more' || s.count === 'any';
    if (!many && list.length > 1) notes.push(`${k}: ${base.id} takes one column; kept ${list[0]} (left ${list.slice(1).join(', ')})`);
    out.cols[k] = many ? list : [list[0]];
    out.carried.push(k);
  });
  const slotKeys = note.map(s => s.name.replace(/-/g, '_')), takes = Object.keys(CORE.header(base.script).formats || {});
  Object.keys(hd.formats).forEach(k => {   // only a format the new script has, for a slot carried or one that is no slot (axis_format)
    const slot = formatSlot(k, note);
    if (takes.includes(k) && (out.carried.includes(slot) || !slotKeys.includes(slot))) { out.formats[k] = hd.formats[k]; out.carried.push(k); }
  });
  info.push(`carried from ${path.basename(from)}: file${Object.keys(out.files).length ? ', ' + Object.keys(out.files).join(', ') : ''}${out.carried.length ? ', ' + out.carried.join(', ') : ''}`);
  return { carry: out, dir: path.dirname(path.resolve(from)) };
}
/* o: { file: the source, rows: its rows (or null: columns not checked), cols: { slot: [columns] }, formats: { slot: spec },
   spot: the box to fill in an item that holds boxes, from: an old .visual.js whose header carries over (a swap) }.
   Gives { script, manual, info, notes }; a column not in the source, or a bad --col or --format, throws (the CLI prints STOP:). */
function scriptOf(it, o) {
  const manual = [], info = [], notes = [], given = {}, userCols = Object.keys(o.cols || {}).map(k => k.replace(/-/g, '_'));
  const c = scriptBase(it, o.spot, notes), id = c.id;
  let carry = null;
  if (o.from) {
    const r = carryFrom(o.from, c, notes, info);
    carry = r.carry;
    if (!o.file) o = Object.assign({}, o, { file: carry.file });
    if (!o.rows && /\.\w+$/.test(o.file)) { const p = findSource(r.dir, o.file); if (p) o = Object.assign({}, o, { rows: loadRows(p, o.file) }); }
    const files = Object.fromEntries(Object.entries(carry.files).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, [v]]));
    o = Object.assign({}, o, { cols: Object.assign({}, carry.cols, files, o.cols || {}) });
  }
  if (!o.file) throw new Error('script needs --file <source>: a data file, a table the section returns, or the section id (or --from <old.visual.js>)');
  const note = c.data.filter(s => s.name), key = s => s.name.replace(/-/g, '_'), many = s => s.count === 'one or more' || s.count === 'any';
  const src = o.file, cols = o.rows ? columnsOf(o.rows) : null;
  if (!o.rows) info.push(`no --data: the columns are not checked against ${src}`);
  Object.entries(o.cols || {}).forEach(([k, v]) => {
    const name = k.replace(/-/g, '_');
    if (/_file$/.test(name)) { given[name] = v.join(','); return; }   // a second source: --col plan_file=data/plan.csv
    const s = note.find(x => key(x) === name);
    if (!s) { notes.push(`${k} is not a slot of ${id} (its slots: ${note.map(x => x.name).join(', ')}); ignored`); return; }
    if (!many(s) && v.length > 1) throw new Error(`${s.name} takes one column; give one (--col ${s.name}=<column>)`);
    // a column carried by a swap may come from a second source: noted, never a stop
    if (cols) v.forEach(col => { if (!cols.includes(col)) { if (carry && !userCols.includes(name)) notes.push(`${name}: carried column "${col}" is not in ${src} (its columns: ${cols.join(', ')})`); else throw new Error(`column "${col}" is not in ${src} (its columns: ${cols.join(', ')})`); } });
    given[name] = many(s) ? v : v[0];
  });
  if (carry) Object.entries(carry.formats).forEach(([k, v]) => { if ((o.formats || {})[k] === undefined && (o.formats || {})[formatSlot(k, c.data)] === undefined) given['@' + k] = v; });
  Object.entries(o.formats || {}).forEach(([k, v]) => { if (!CORE.specOk(v)) throw new Error(`--format ${k}=${v}: not a number format (",", "$,", "$cents", "short", "$short", ".1%", "month", "text", "{v} days", "+" before any)`); });
  const hd = CORE.header(c.script), lines = c.script.split('\n');
  const colsOf = slot => { const v = given[slot]; return v == null ? [] : [].concat(v); };
  for (let i = 0; i < hd.lines; i++) {
    const m = CONST_LINE.exec(lines[i]);
    if (!m) continue;
    const name = m[2];
    let value, comment = m[5] || '';
    if (name === 'file') value = src;
    else if (/_file$/.test(name)) {
      value = given[name] !== undefined ? given[name] : null;
      if (value === null) { comment = `   // MANUAL: ${name}: give its source (--col ${name}=<file>)`; manual.push(`${name}: give its source`); }
    } else if (name === 'format' || /_format$/.test(name)) {
      const slot = formatSlot(name, note), asked = (o.formats || {})[slot] !== undefined ? o.formats[slot] : (o.formats || {})[name];
      const cs = colsOf(slot), own = c => ((o.formats || {})[c] !== undefined ? o.formats[c] : undefined);   // --format <column>=<spec>: that column's own
      if (asked !== undefined) value = asked;
      else if (given['@' + name] !== undefined) value = given['@' + name];   // carried by a swap
      else if (cs.length > 1 || cs.some(c => own(c) !== undefined)) {
        /* each column its own guess (or its --format); one spec when they agree, else a { column: spec } map */
        const gs = cs.map(c => (own(c) !== undefined ? { spec: own(c), why: 'given' } : guessFormat([c], o.rows)));
        value = gs.every(g => g.spec === gs[0].spec) ? gs[0].spec : Object.fromEntries(cs.map((c, i) => [c, gs[i].spec]));
        cs.forEach((c, i) => { if (gs[i].why !== 'given') info.push(`${name} for ${c}: "${gs[i].spec}" (${gs[i].why}); --format ${c}=<spec> to choose`); });
      } else { const g = guessFormat(cs, o.rows); value = g.spec; if (cs.length) info.push(`${name}: "${g.spec}" (${g.why}); --format ${slot}=<spec> to choose`); }
    } else if (/_text$/.test(name)) {   // words shown on the picture, never a column: the item's own words, or the old script's on a swap
      if (!carry || carry.texts[name] === undefined) continue;
      value = carry.texts[name];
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
    lines[i] = m[1] + lit(value) + ';' + comment;
  }
  // a swap keeps every *_file of the old script: one the new header lacks goes under const file
  if (carry) {
    const have = Object.keys(hd.consts), extra = Object.entries(carry.files).filter(([k, v]) => !have.includes(k) && typeof v === 'string');
    const at = lines.findIndex((l, i) => i < hd.lines && /^\s*const\s+file\s*=/.test(l));
    if (extra.length && at !== -1) {
      lines.splice(at + 1, 0, ...extra.map(([k, v]) => `const ${k} = ${JSON.stringify(v)};   // kept from ${path.basename(o.from)}`));
      notes.push(`kept ${extra.map(([k]) => k).join(', ')} from ${path.basename(o.from)}; ${id}'s script does not read ${extra.length > 1 ? 'them' : 'it'}`);
    }
  }
  // a recipe column a reader reads is worked out in Python: for a data file, the script that writes it
  if (c.recipe && /\.\w+$/.test(src)) {
    const at = lines.findIndex(l => /^\/\/ recipe:/.test(l)), msg = `recipe: work out "${c.recipe}" in the Python script that writes ${src}, then delete this line`;
    lines.splice(at + 1, 0, `// MANUAL: ${msg}`); manual.push(msg);
  }
  return { script: lines.join('\n'), manual, info, notes };
}

/* ---------- run: a visual script in Node, on its sample or given rows ---------- */
/* a source path, looked for in the script's folder and up to four folders above it (the project folder) */
function findSource(dir, src) { for (let d = dir, k = 0; k < 5; k++, d = path.dirname(d)) { const p = path.join(d, src); if (fs.existsSync(p)) return p; } return null; }
function summary(r) {
  if (r.error) return `failed: ${r.error}`;
  const k = CORE.kindOf(r.out);
  if (k === 'draw') return 'a draw function';
  if (k === 'html') return `HTML (${String(r.out).length.toLocaleString('en-US')} characters)`;
  if (k === 'none') return `nothing to draw (${r.out === null ? 'null' : typeof r.out})`;
  const s = [].concat(r.out.series || []).filter(Boolean), types = [...new Set(s.map(x => x.type))].join(', ');
  const pts = Math.max(0, ...s.map(x => (Array.isArray(x.data) ? x.data.length : 0)));
  return `an ECharts option: ${s.length} series${types ? ` (${types})` : ''}, ${pts} points`;
}
/* target: an item id or a .visual.js file. o: { data: a rows file for the header's file, theme: a TH id }. Gives { label, run }. */
function runOne(target, o = {}) {
  let text, files = {}, label = target, opts = { words: sampleWords() };
  if (/^[A-Z]{2}-\d{2,}$/.test(target)) {
    const it = get(target), c = copyOf(it);
    if (c.script !== undefined) { text = c.script; files = visualParts(blockOf(it.text)).rows || {}; }
    else if ((c.visuals || []).length) {   // an item that holds boxes: the box in o.spot, else its first
      const bs = boxesOf(blockOf(it.text), it.h.id).boxes, k = o.spot ? bs.findIndex(b => b.spot === o.spot) : 0;
      if (k === -1) throw new Error(`${target} has no box in spot "${o.spot}"`);
      text = c.visuals[k].script; files = bs[k].rows || {}; label = `${target} ${bs[k].spot || 'box ' + (k + 1)}`;
      opts.note = c.visuals[k].dataLine;
    } else throw new Error(`${target} is not a visual item yet (no visual script in its block)`);
  } else {
    if (!fs.existsSync(target)) throw new Error(`no file ${target}`);
    text = fs.readFileSync(target, 'utf8');
    label = path.basename(target);
    const hd = CORE.header(text);
    if (hd.from && /^[A-Z]{2}-\d{2,} /.test(hd.from)) { try { opts.samples = sampleTexts(get(hd.from.split(' ')[0])); } catch (e) { /* not in this library */ } }
    hd.files.forEach(src => {
      if (src === hd.file && o.data) return;
      const p = /\.\w+$/.test(src) ? findSource(path.dirname(path.resolve(target)), src) : null;
      if (p) files[src] = loadRows(p, src);
    });
  }
  if (o.data) files[CORE.header(text).file] = loadRows(o.data, o.data);
  return { label, run: CORE.run(text, files, themeTokens(o.theme), opts) };
}

/* ---------- build-index's checks on a visual item ---------- */
const COLOUR_WORDS = 'white|black|red|green|blue|gr[ae]y|navy|orange|teal|silver|yellow|purple|steelblue|tomato|gold|pink|brown|cyan|magenta|maroon|olive|lime|aqua|fuchsia|crimson|coral|salmon|indigo|violet|khaki|lavender|beige|ivory|tan|orchid|plum|darkgr[ae]y|lightgr[ae]y|whitesmoke|gainsboro';
const VISUAL_LIMIT = 6 * 1024;
/* opts.basis: false for a type that needs no basis line after its one box (a text box) */
function visualProblems(it, opts = {}) {
  const out = [], h = it.h, block = blockOf(it.text), tree = parse(block);
  // 1. the block: the box (holding its script and its sample rows), an optional key, the basis line
  const top = tree.children.filter(c => !(typeof c === 'string' && !c.trim()) && !(c && c.comment));
  top.filter(c => typeof c === 'string').forEach(c => out.push(`text outside the box, key and basis line: "${c.trim().slice(0, 40)}"`));
  const els = top.filter(c => typeof c === 'object'), box = els[0];
  if (!box || attr(box, 'data-visual') === null) out.push('the block starts with the visual box: <div class="chart" data-visual> (a table or hero card: <div data-visual>)');
  else {
    const kids = elements(box), xs = kids.filter(k => k.tag === 'script' && attr(k, 'type') === 'text/x-visual'), rs = kids.filter(k => k.tag === 'script' && attr(k, 'data-rows') !== null);
    if (xs.length !== 1 || rs.length !== 1 || kids.length !== 2) out.push('the box holds exactly one <script type="text/x-visual"> and one <script type="application/json" data-rows>');
    if (/<\/script/i.test(xs[0] ? xs[0].raw : '')) out.push('the script holds "</script": write it "<\\/script"');
  }
  const rest = els.slice(1), basisAt = rest.findIndex(n => n.tag === 'p' && hasClass(n, 'basis'));
  if (basisAt === -1 && opts.basis !== false) out.push('no basis line (<p class="basis">) after the box');
  rest.forEach((n, i) => { if (!(i === basisAt || (hasClass(n, 'key') && (basisAt === -1 || i < basisAt)))) out.push(`<${n.tag}${attr(n, 'class') ? ` class="${attr(n, 'class')}"` : ''}> is not the box, its key or its basis line`); });
  // 2 to 4: the header, the function, a run on the sample
  const v = visualParts(block), b = boxProblems(v.script, v.rows, v.rowsError, h.data, copyOf(it).script);
  out.push(...b.problems);
  const kind = b.run.error ? null : CORE.kindOf(b.run.out);
  // 5. what item.js prints for it
  const size = Buffer.byteLength(printed(it)), limit = kind === 'draw' ? 12 * 1024 : VISUAL_LIMIT;
  if (size > limit) out.push(`node support/item.js prints ${(size / 1024).toFixed(1)} KB for it; a${kind === 'draw' ? ' freeform' : ''} visual stays under ${limit / 1024} KB`);
  return [...new Set(out)];
}
/* The visual checks 2 to 4 on one box: script (as written in the block), its sample rows, the data note of
   the item it names; runScript: the copy's script (lines 1 and 2 added), else the script with the note. Gives { problems, run }.
   Every box of every type passes these. */
function boxProblems(script, rows, rowsError, dataLine, runScript) {
  const out = [];
  rows = rows || {};
  // 2. the header against the data note and the sample
  if (rowsError) out.push(`the sample rows do not parse (${rowsError}): one JSON object, { "sample": [ {...}, ... ] }`);
  const hd = CORE.header(script), note = parseNote(dataLine) || [];
  if (!dataLine) out.push('no data note ("data: label (text, one); value (number, one or more)")');
  note.filter(s => s.bad).forEach(s => out.push(`data note: "${s.bad}" is not "<name> (<text|number|figure>, <one|one or more|optional|any|figure>)"`));
  const names = note.filter(s => s.name).map(s => s.name);
  names.filter((n, i) => names.indexOf(n) !== i).forEach(n => out.push(`data note: slot ${n} named twice`));
  hd.problems.forEach(p => out.push(`header: ${p}`));
  if (hd.file !== null && hd.file !== 'sample') out.push(`const file is "${hd.file}"; in the library it is "sample"`);
  hd.files.forEach(f => { if (!Array.isArray(rows[f])) out.push(`the sample rows hold no "${f}": { "${f}": [ ... ] }`); });
  const sampleCols = [...new Set(Object.values(rows).flatMap(r => columnsOf(Array.isArray(r) ? r : [])))];
  const slotKeys = names.map(n => n.replace(/-/g, '_'));
  note.filter(s => s.name).forEach(s => {
    const k = s.name.replace(/-/g, '_');
    if (!(k in hd.consts)) return out.push(`slot ${s.name} has no const ${k} in the script's header`);
    const val = hd.consts[k], many = s.count === 'one or more' || s.count === 'any';
    const ok = s.count === 'one' ? typeof val === 'string' : many ? Array.isArray(val) : val === null || typeof val === 'string';
    if (!ok) out.push(`const ${k} must be ${s.count === 'one' ? 'a "column"' : many ? 'a ["list"] of columns' : 'a "column" or null'} (${s.name} takes ${s.count})`);
  });
  Object.keys(hd.columns).forEach(k => {
    if (!slotKeys.includes(k)) out.push(`const ${k} is not a slot in the data note; a library script's consts are its slots, file, *_file, the formats and its words (*_text)`);
    [].concat(hd.columns[k] == null ? [] : hd.columns[k]).forEach(col => { if (typeof col === 'string' && !sampleCols.includes(col)) out.push(`const ${k} names "${col}", not a column of the sample (its columns: ${sampleCols.join(', ')})`); });
  });
  // 3. the function: no colour, no font, none of the sample typed in
  const body = script.split('\n').slice(hd.lines).join('\n'), strs = CORE.stringsOf(body, hd.lines + 1);
  const colour = strs.find(s => /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?)\(/i.test(s.text) || new RegExp(`^\\s*(${COLOUR_WORDS})\\s*$|(color|fill|stroke|background)\\s*:\\s*(${COLOUR_WORDS})\\b`, 'i').test(s.text));
  if (colour) out.push(`colour "${colour.text.trim().slice(0, 30)}" in the script (line ${colour.line}); use "var(--blue)" strings or h.theme`);
  const fm = /\bfontFamily\s*:\s*['"`]|['"]font-family['"]\s*,\s*['"`]/.exec(body);
  const font = strs.find(s => /font-family\s*:/i.test(s.text)) || (fm ? { line: hd.lines + 1 + (body.slice(0, fm.index).match(/\n/g) || []).length } : null);
  if (font) out.push(`a font family in the script (line ${font.line}); use h.theme.bodyFont or h.theme.headingFont`);
  const texts = new Set();
  Object.values(rows).forEach(rs => (Array.isArray(rs) ? rs : []).forEach(r => Object.values(r || {}).forEach(x => { if (typeof x === 'string' && x.trim().length >= 4 && /[a-z]{2}/i.test(x) && !sampleCols.includes(x.trim())) texts.add(x.trim()); })));
  const echo = [...texts].find(t => strs.some(s => s.text.includes(t)));
  if (echo) out.push(`the script holds the sample text "${echo}"; draw it from rows`);
  Object.values(rows).forEach(rs => (Array.isArray(rs) ? rs : []).length >= 3 && sampleCols.forEach(col => {
    const nums = rs.map(r => r && r[col]).filter(x => typeof x === 'number');
    if (nums.length >= 3 && [', ', ','].some(sep => body.includes(`[${nums.slice(0, 3).join(sep)}`))) out.push(`the script holds the sample values of ${col}; read them from rows`);
  }));
  // 4. it runs in Node on the sample, and its checks find nothing
  const r = CORE.run(runScript || script, rows, themeTokens(), { note: dataLine });
  if (r.error) out.push(`it fails on its sample: ${r.error}`);
  r.checks.filter(ch => !/^(the script failed|warning): /.test(ch)).forEach(ch => out.push(`on its sample: ${ch}`));
  return { problems: [...new Set(out)], run: r };
}

/* ---------- pictures: the headless browsers to try, Chrome first (shot, and the gallery's build-thumbs.js) ---------- */
function browsers(first) {
  return [first, process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge']
    .filter(Boolean).filter((b, i, a) => a.indexOf(b) === i && fs.existsSync(b));
}

/* ---------- CLI ---------- */
function text(c) {
  const out = [`${c.id} ${c.name} (${c.type})`];
  if (c.dataLine) out.push(`data: ${c.dataLine}`);
  if (c.recipe) out.push(`recipe: ${c.recipe}`);
  if (c.fits) out.push(`fits: ${c.fits}`);
  if (c.spots) out.push(`spots: ${c.spots.join(' ')}`);
  if (c.scripts && c.scripts.length) out.push(`scripts: ${c.scripts.join(' ')}`);
  if (c.maps && c.maps.length) out.push(`maps: ${c.maps.map(n => 'support/maps/' + n + '.js').join(' ')} (load once, before host-runtime.js)`);
  if (c.css && c.script === undefined) out.push('css:', c.css);
  if (c.js) out.push('js:', c.js);
  if (c.script !== undefined) {   // a visual item: its script, then what goes beside the box
    out.push('script:', c.script.replace(/\n$/, ''));
    if (c.key) out.push('key:', c.key);
    if (c.basis) out.push(`basis: ${c.basis}`);
  } else {
    out.push('html:', c.html);
    (c.visuals || []).forEach(v => out.push(`visual ${v.spot || '(no spot)'} (${v.id}):`, v.script.replace(/\n$/, '')));   // each emptied box's script
  }
  return out.join('\n');
}

/* ---------- the lists that describe this library (in support/), and who refers to whom ---------- */
const listWords = f => { const p = path.join(LIB, 'support', f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter(l => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean) : []; };
const retiredIds = () => listWords('retired-ids.txt');
const presentIds = () => new Set(visualItems().map(i => i.h.id).concat(P.pieces(true).map(p => p.h.id), jsxItems().map(r => r.h.id)).filter(Boolean));
/* Every reference one item makes to another: a box's data-item (slide, masthead, text box), a boxes: line, a theme's fonts:, a hero card's
   frames: or suggested frame: (a card frame by name), a motion's on_item. [{ from, to, how }]; `to` is an id, or a frame name no card frame has. */
function referencesOf() {
  const out = [], ID = /^[A-Z]{2}-\d{2,}$/;
  const add = (from, to, how) => { if (ID.test(String(to || '')) && to !== from) out.push({ from, to, how }); };
  const frames = P.pieces(true).filter(p => p.h.type === 'card-frame');
  const addFrames = (from, line, how) => String(line || '').split(/[;,]/).map(s => s.trim()).filter(s => s && s !== 'any').forEach(n => { const f = frames.find(x => x.h.name === n || x.h.id === n); out.push({ from, to: f ? f.h.id : n, how, frame: !f }); });
  P.pieces().forEach(p => {
    const id = p.h.id;
    if (!id) return;
    p.names.filter(n => /\.html$/.test(n) && n !== 'preview.html').forEach(n => [...(p.read(n) || '').matchAll(/data-item="([^"]+)"/g)].forEach(m => add(id, m[1], `data-item in ${n}`)));
    p.visuals.forEach(v => { if (!v.own && !v.named) add(id, v.id, `box ${v.spot}`); });
    (p.h.boxes || '').split(';').forEach(s => { const m = s.trim().match(/^[\w-]+=(\S+)$/); if (m) add(id, m[1], 'boxes: line'); });
    if (p.h.fonts) add(id, p.h.fonts, 'fonts: line');
    if (p.sample && p.sample.on_item) add(id, p.sample.on_item, p.single ? 'on_item in its sample line' : 'on_item in sample.json');
  });
  visualItems().concat(jsxItems()).forEach(it => {
    if (!it.h.id) return;
    addFrames(it.h.id, it.h.frames, 'frames: line');
    const sf = (String(it.src || it.jsx || '').match(/^\/\/ suggested frame:\s*(.*)$/m) || [])[1];
    if (sf) addFrames(it.h.id, sf, 'suggested frame: line');
  });
  return out;
}
/* what the build fails on: a reference to a retired or missing id, or a frame name no card frame has. only: ids to report on (default all) */
function referenceProblems(only) {
  const present = presentIds(), retired = retiredIds(), rel = id => { const p = P.pieceOf(id); const v = visualItems().concat(jsxItems()).find(i => i.h.id === id); return p ? p.folderRel : v ? v.rel : id; };
  return referencesOf().filter(r => !only || only.includes(r.from)).flatMap(r => {
    if (r.frame) return [`${rel(r.from)}: ${r.how} names "${r.to}", which is no card frame: name an existing card frame or "any"`];
    if (retired.includes(r.to)) return [`${rel(r.from)}: ${r.how} names ${r.to}, which is retired: point ${r.from} at the item that replaced it (retired-ids.txt)`];
    if (!present.has(r.to)) return [`${rel(r.from)}: ${r.how} names ${r.to}, which is not in the library: fix the id or add that item first`];
    return [];
  });
}
/* node support/item.js users <id>: every item that refers to that id */
function usersOf(id) {
  const name = x => { const p = P.pieceOf(x); const v = visualItems().find(i => i.h.id === x); const h = p ? p.h : v ? v.h : null; return h ? `${x} ${h.name} (${h.type})` : x; };
  return referencesOf().filter(r => r.to === id).map(r => `${name(r.from)}: ${r.how}`);
}
/* the checks build-index runs, for some items only: support/build-index.js in this library, else this file's own */
function checkItems(ids) {
  const bx = process.argv.indexOf('--build'), bi = bx !== -1 ? path.resolve(process.argv[bx + 1] || '') : path.join(LIB, 'support', 'build-index.js');   // --build <build-index.js>: for a library copy without its own build-index.js
  const pcs = ids.map(id => P.pieceOf(id)).filter(Boolean), out = [], warnings = [];
  const rs = ids.map(jsxOf).filter(Boolean);   // a .jsx item: its file's checks, then drawn (react-draw.js)
  const its = ids.filter(id => !P.pieceOf(id) && !jsxOf(id)).map(get);   // a folder item is checked on its folder; the rest on their file
  const missing = ids.filter(id => !P.pieceOf(id) && !jsxOf(id) && !items().some(i => i.h.id === id));
  if (missing.length) throw new Error(`no item ${missing.join(', ')}`);
  const drawn = () => rs.forEach(r => {   // drawn as a project shows it, in a page in the temporary folder
    try {
      const d = drawReact(r, { browser: process.argv.includes('--browser') ? process.argv[process.argv.indexOf('--browser') + 1] : undefined });
      if (d.error) out.push(`${r.rel}: drawn from its sample, it shows an error: ${d.error}`);
    } catch (e) { out.push(`${r.rel}: ${e.message}`); }
  });
  if (fs.existsSync(bi)) {   // the build's own per-item checks, run on this library
    if (!process.argv.includes('--library')) process.argv.push('--library', LIB);
    const B = require(bi), others = visualItems().filter(i => !ids.includes(i.h.id)).concat(P.pieces().filter(p => !ids.includes(p.h.id)), jsxItems().filter(r => !ids.includes(r.h.id))), ctx = B.context(others);
    ctx.warnings = warnings;
    /* a check that stops on a malformed item is that item's problem, never a crash */
    const safe = (x, f) => { try { out.push(...f(x, ctx)); } catch (e) { out.push(`${x.rel || x.folderRel}: the check stopped on this item (${e.message}): look for a file that does not parse or a header line that is cut short`); } };
    its.forEach(it => safe(it, B.itemProblems));
    pcs.forEach(p => safe(p, B.pieceProblems));
    rs.forEach(r => safe(r, B.reactProblems));
    if (!out.length) drawn();
    try { out.push(...referenceProblems(ids)); } catch (e) { out.push(`the references between items could not be read (${e.message})`); }
    return { problems: out, warnings, how: rs.length ? 'the build\'s checks, and drawn in a hidden browser' : 'the build\'s checks' };
  }
  drawn();
  pcs.forEach(p => P.runPiece(p).forEach(r => r.run.checks.filter(c => !/^warning: /.test(c)).forEach(c => out.push(`${p.folderRel}: ${r.label}: ${c}`))));
  const retired = retiredIds(), all = visualItems().concat(P.pieces());
  its.concat(pcs).forEach(it => {   // the build's header rules that need no skill folder
    const h = it.h, rel = it.rel || it.folderRel;
    if (!h.purpose || /^WRITE/i.test(h.purpose)) out.push(`${rel}: no purpose line: add one sentence saying what it shows and when to use it`);
    if (retired.includes(h.id)) out.push(`${rel}: id ${h.id} is retired; ids are never reused`);
    const twin = all.find(o => o !== it && o.h.id !== h.id && o.h.type === h.type && o.h.name === h.name);
    if (twin) out.push(`${rel}: name "${h.name}" also used by ${twin.rel || twin.folderRel}`);
  });
  its.forEach(it => {
    const b = blockOf(it.text), ps = isVisual(b) ? visualProblems(it, { basis: /^(chart|table|hero card|animation)$/.test(it.h.type) })
      : holdsBoxes(b) ? boxesOf(b, it.h.id).boxes.flatMap(x => { let src = it; try { if (x.id !== it.h.id) src = get(x.id); } catch (e) { return [`box ${x.spot || ''}: no item ${x.id}`]; } return boxProblems(x.script, x.rows, x.rowsError, src.h.data).problems; })
      : /^(chart|table|hero card|animation)$/.test(it.h.type) ? ['no visual script in its block'] : [];
    ps.forEach(p => out.push(`${it.rel}: ${p}`));
  });
  out.push(...referenceProblems(ids));
  return { problems: out, warnings, how: 'PARTIAL: support/build-index.js is not in this library, so only the visual checks ran; add --build <path>/build-index.js for the full checks' };
}
function cli() {
  const args = process.argv.slice(2);
  const stop = m => { console.error('STOP: ' + m); process.exit(1); };
  const opt = k => { const i = args.indexOf(k); return i === -1 ? undefined : args[i + 1]; };
  const json = args.includes('--json');
  const say = v => console.log(json ? JSON.stringify(v, null, 1) : v);
  if (!args.length) stop('give an item id (see the top of support/item.js; ids are in support/index.md)');
  try {
    if (args[0] === 'theme') {
      const id = args[1], it = P.pieceOf(id);
      if (!it) stop(`no theme ${id}`);
      if (it.kind !== 'theme') stop(`${id} is not a theme`);
      const t = S.themeOf(id), fonts = S.fontsOf(id), lic = (fonts.match(/themes\/([\w.-]+\.txt)/) || [])[1] || '';
      const withFonts = args.includes('--fonts');
      // licence: the font's licence file, from the library folder (items/themes/<file>.txt)
      if (json) return say({ id, name: it.h.name, css: t.css, series: t.series, hasFonts: !!fonts, licence: lic ? `items/themes/${lic}` : '', fonts: withFonts ? fonts : '' });
      console.log(S.tokensBlock(t));
      if (fonts && withFonts) console.log(`<style id="theme-fonts">\n${fonts}\n</style>`);
      else if (fonts) console.log(`<!-- ${id} embeds a font: add --fonts for its @font-face block (about 90 KB) and copy the library's items/themes/${lic} beside the page -->`);
      return;
    }
    const pairs = flag => { const m = {}; args.forEach((a, i) => { if (a === flag) { const s = String(args[i + 1] || ''), at = s.indexOf('='); if (at < 1) stop(`${flag} <slot>=<value>`); m[s.slice(0, at)] = s.slice(at + 1); } }); return m; };
    if (args[0] === 'script') {
      const id = args[1], cols = {}, it = get(id);
      Object.entries(pairs('--col')).forEach(([k, v]) => { cols[k] = v.split(',').map(s => s.trim()).filter(Boolean); });
      const file = opt('--file'), data = opt('--data');
      const r = scriptOf(it, { file, rows: data ? loadRows(data, file || data) : null, cols, formats: pairs('--format'), spot: opt('--spot'), from: opt('--from') });
      if (json) return say(r);
      process.stdout.write(r.script.replace(/\n?$/, '\n'));
      r.manual.forEach(m => console.error(`MANUAL: ${m}`)); r.info.forEach(m => console.error(`info: ${m}`)); r.notes.forEach(m => console.error(`note: ${m}`));
      return;
    }
    if (args[0] === 'run') {
      const targets = args.slice(1).filter((a, i, l) => !a.startsWith('--') && !['--data', '--theme', '--spot'].includes(l[i - 1]));
      if (!targets.length) stop('run needs an item id or a .visual.js file');
      // an item that holds boxes runs each box (one line each), or the one in --spot
      const jobs = targets.flatMap(t => {
        const pc = /^[A-Z]{2}-\d{2,}$/.test(t) ? P.pieceOf(t) : null;
        if (pc) return pc.visuals.length ? pc.visuals.filter(v => !opt('--spot') || v.spot === opt('--spot')).map(v => [t, v.spot, pc]) : [[t, null, pc]];   // a folder item: each .visual.js on its sample
        if (!/^[A-Z]{2}-\d{2,}$/.test(t) || opt('--spot')) return [[t, opt('--spot')]];
        const c = copyOf(get(t));
        return c.script === undefined && (c.visuals || []).length ? boxesOf(blockOf(get(t).text), t).boxes.map(b => [t, b.spot]) : [[t, null]];
      });
      jobs.forEach(([t, spot, pc]) => {
        if (pc && !spot) return console.log(`${t}: no box to run (nothing in it shows data). checks: none`);
        const { label, run } = pc ? P.runPiece(pc, { spot, theme: opt('--theme') })[0] : runOne(t, { data: opt('--data'), theme: opt('--theme'), spot });
        // warnings (too many series or points for a reader) are information, never a check that fails
        const warns = run.checks.filter(c => /^warning: /.test(c)), checks = run.checks.filter(c => !/^warning: /.test(c));
        console.log(`${label}: ${summary(run)}. checks: ${checks.length ? checks.length : 'none'}${warns.length ? ` (${warns.length} warning${warns.length === 1 ? '' : 's'})` : ''}`);
        checks.forEach(c => console.log(`check: ${label}: ${c}`));
        warns.forEach(c => console.log(`${c.replace(/^warning: /, `warning: ${label}: `)}`));
      });
      return;
    }
    if (args[0] === 'files') {   // what a tool copies from a folder item: its files less item.md, sample.json and preview.html
      const p = P.pieceOf(args[1]);
      const one = !p && args[1] ? items().find(i => i.h.id === args[1] && i.src !== undefined) : null;
      if (one) return json ? say([one.rel]) : console.log(one.rel);   // a charts, tables, hero cards or animations item: its one file
      if (!p) stop(`${args[1] || 'files'}: no folder item with that id (files is for themes, font sets, card frames, shells, mastheads, controls, navs, slides and layouts)`);
      const list = p.single ? [p.itemRel] : P.filesOf(p).map(f => `items/${p.typeDir}/${p.folder}/${f}`);   // a one-file item: its one file
      return json ? say(list) : console.log(list.join('\n'));
    }
    if (args[0] === 'users') {
      const id = args[1];
      if (!/^[A-Z]{2}-\d{2,}$/.test(id || '')) stop('users <id>');
      const u = usersOf(id);
      return console.log(u.length ? u.join('\n') : `nothing uses ${id}`);
    }
    if (args[0] === 'check') {
      const ids = args.slice(1).filter(a => /^[A-Z]{2}-\d{2,}$/.test(a));
      if (!ids.length) stop('check needs one or more item ids');
      const r = checkItems(ids);
      r.warnings.forEach(w => console.log(`warning: ${w}`));
      if (!r.problems.length) return console.log(`${ids.join(', ')}: no problems (${r.how}).`);
      console.log(`${r.problems.length} to fix (${r.how}):`); r.problems.forEach(p => console.log('  - ' + p));
      process.exit(1);
    }
    if (args[0] === 'fill') stop('fill is gone: every chart, table, hero card and animation is a visual script. node support/item.js script <id> --file <source> --col <slot>=<column> ...');
    if (args[0] === 'shot') {   // a picture of the item as the library draws it, to look at (Chrome or Edge, headless); its page and picture in the temporary folder
      const os = require('os'), { spawnSync } = require('child_process'), r = jsxOf(args[1]), pc = r ? null : P.pieceOf(args[1]);
      const found = browsers(opt('--browser'));
      if (!found.length) stop('no Chrome or Edge found; pass --browser <path>');
      let page, size, h;
      if (r) {   // a .jsx item: built with the starter's tool, drawn from its sample
        const d = drawReact(r, { browser: opt('--browser') });
        if (d.error) stop(`${r.rel}: drawn from its sample, it shows an error: ${d.error}`);
        page = d.html; h = r.h; size = r.h.type === 'slide' ? '1280,720' : r.h.type === 'control' ? '900,360' : '1280,800';
      } else {   // a .visual.js item or a folder item: the page the gallery shows, written to the temporary folder
        const it = pc ? null : get(args[1]); h = pc ? pc.h : it.h;
        const bi = path.join(LIB, 'support', 'build-parts.js');
        if (!pc && !fs.existsSync(bi)) stop('the picture of a chart, table or animation is drawn with support/build-parts.js, and this library has none');
        if (!pc && !process.argv.includes('--library')) process.argv.push('--library', LIB);
        const html = pc ? P.previewOf(pc) : require(bi).previewPage(it);
        const m = html.match(/\.fit\s*\{[^}]*?width:\s*(\d+)px;\s*height:\s*(\d+)px/);
        size = pc ? P.sizeOf(pc.kind) : m ? `${m[1]},${m[2]}` : '960,540';   // the item's design size
        const theme = opt('--theme') ? `window.__itemHash = ${JSON.stringify('#grid&theme=' + encodeURIComponent(JSON.stringify(S.themeOf(opt('--theme')))))};` : 'window.__itemHash = "#grid";';
        page = tempPage(previewName(h), html.replace(/<head>/, `<head>\n<script>${theme}</script>`));
      }
      const out = path.resolve(opt('--out') || path.join(os.tmpdir(), 'design-library-pages', `${h.id}.png`));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const url = 'file:///' + page.split(path.sep).join('/').replace(/^\//, '');
      /* reduced motion: the finished state, as the gallery's pictures show it. A browser that fails or writes nothing
         (headless Edge on some machines) is passed over for the next one. */
      let why = '';
      for (const exe of found) {
        try { fs.unlinkSync(out); } catch (e) { /* none yet */ }
        const s = spawnSync(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-prefers-reduced-motion', '--allow-file-access-from-files', '--window-position=-2400,-2400', `--window-size=${size}`, '--virtual-time-budget=6000', `--screenshot=${out}`, url], { encoding: 'utf8', timeout: 60000 });
        if (fs.existsSync(out) && fs.statSync(out).size > 0) return console.log(`Wrote ${out} (its page: ${page}). Read it to look at the item.`);
        why = `${path.basename(exe)}: ${(s.stderr || (s.error && s.error.message) || '').split('\n').slice(-2).join(' ').trim()}`;
      }
      stop(`no picture written (${why})`);
    }
    if (args[0] === 'swap') stop('swap is not a command: it was removed. A slide takes a new visual by hand: copy the item\'s .visual.js over the slide\'s block (the presentation skill\'s change-a-slide.md)');
    const ids = args.filter(a => /^[A-Z]{2}-\d{2,}$/.test(a));
    if (!ids.length) stop(`no item id in "${args.join(' ')}"`);
    const copies = ids.map(id => copyOf(get(id)));
    return json ? say(copies) : console.log(copies.map(text).join('\n\n'));
  } catch (e) { stop(e.message); }
}

/* The text item.js prints for an item: build-index.js holds every chart to 6 KB of it. */
const printed = it => text(copyOf(it));

module.exports = { previewName, pageAt, libUrl, tempPage, BASIS, CHART_TITLE, splitVisual, visualHeader, visualExports, visualPage, virtualText, itemComment, LIB, TYPES, FOLDER_DIRS, DEFAULT_THEME, LIBRARIES, PLAIN_LIBRARY, libraryOf, readHeader, items, visualItems, themeOf, fontsOf, tokensBlock, get, copyOf, blockOf, parseNote, scopeCss, parse, serialize, walk, attr, textOf, spotsOf, marks, slotNames, SLOT, SPOT,
  markSpots, slideProblems, printed,
  LIBRARY_URLS, scriptsOf, mapsOf, mapFile, MAPS_DIR, browsers,
  CORE, isVisual, visualParts, mapsOfScript, loadRows, columnsOf, ROW_LIMIT, sampleWords, sampleTexts, themeTokens, guessFormat, scriptOf, runOne, summary, visualProblems, VISUAL_LIMIT, checkItems,
  boxesOf, holdsBoxes, boxCopy, boxProblems, scriptBase, retiredIds, presentIds, referencesOf, referenceProblems, usersOf,
  REACT_DIRS, JSX_LINE_ONE, jsxItems, jsxOf, jsxCss, drawReact };
/* folder items (themes, shells, mastheads, controls, slides, layouts, text boxes): support/pieces.js */
const P = require('./pieces.js')(module.exports);
Object.assign(module.exports, P);
if (require.main === module) cli();
