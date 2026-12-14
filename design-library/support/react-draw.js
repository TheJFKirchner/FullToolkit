/**
 * react-draw.js: draws a library item's React form (<id>-<name>.jsx: a React-only item, or an item's dashboard or deck form)
 * the way a project shows it: with the starter's own tool (tool/index.js, its styles, ECharts, React; a slide inside the deck's
 * reveal.js frame at 1280 by 720), built into one self-contained HTML file, then opened in a hidden Chrome or Edge.
 * Used by item.js check <id> (draws it; a drawing error is a problem) and item.js shot <id> (the picture), one item each, and by
 * build-index.js through buildAll: every .jsx item of a kind in one build, the one page the gallery shows them all with.
 *
 * The starter: <library>/../.claude/reference/dashboard/starter (a slide: deck/starter). A library copy with no .claude/reference
 * beside it cannot draw a React form; it says so. The first draw copies the starter's package.json, tool/ and theme/ into a
 * kit folder in the system's temp folder and runs npm install there once (about a minute; internet needed); later draws copy
 * tool/ and theme/ again (cheap) and reuse the installed packages. Nothing is written in the library.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const STARTER = { dashboard: ['dashboard', 'starter'], deck: ['deck', 'starter'] };

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(from, { withFileTypes: true }).forEach(e => {
    if (e.name === '__pycache__' || e.name === 'node_modules') return;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  });
}

/* the kit folder for a dashboard or deck form: the starter's tool, theme and packages, installed once */
function kit(LIB, kind) {
  const starter = path.join(LIB, '..', '.claude', 'reference', ...STARTER[kind]);
  if (!fs.existsSync(path.join(starter, 'tool', 'index.js'))) throw new Error(`a React form is drawn with the ${kind} starter's tool, and there is none beside this library (${path.join('.claude', 'reference', ...STARTER[kind])}): draw it from the toolkit's own library`);
  /* one install per package.json: the folder is named for a hash of it, so a starter that gains a package (d3, chart.js ...)
     gets a fresh install by itself, and two libraries whose starters differ never reinstall over each other */
  const pkg = fs.readFileSync(path.join(starter, 'package.json'), 'utf8').split('\r\n').join('\n');
  const tag = require('crypto').createHash('sha1').update(pkg).digest('hex').slice(0, 10);
  const dir = path.join(os.tmpdir(), `design-library-react-${kind}-${tag}`);
  fs.mkdirSync(dir, { recursive: true });
  const stamp = path.join(dir, 'installed-from.json');
  if (!fs.existsSync(path.join(dir, 'node_modules')) || !fs.existsSync(stamp) || fs.readFileSync(stamp, 'utf8') !== pkg) {
    fs.writeFileSync(path.join(dir, 'package.json'), pkg);
    const r = spawnSync('npm install --no-audit --no-fund --silent', { cwd: dir, encoding: 'utf8', shell: true, timeout: 600000 });
    if (r.status !== 0) throw new Error(`npm install for the ${kind} drawing kit failed (${dir}): ${(r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' ')}`);
    fs.writeFileSync(stamp, pkg);
  }
  ['tool', 'theme'].forEach(d => { fs.rmSync(path.join(dir, d), { recursive: true, force: true }); copyDir(path.join(starter, d), path.join(dir, d)); });
  return dir;
}

const GUARD = `class Guard extends Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { document.body.dataset.drawError = String(error && error.message || error); }
  render() { return this.state.error ? <pre className="draw-error">{String(this.state.error.message || this.state.error)}</pre> : this.props.children; }
}
window.addEventListener("error", (e) => { document.body.dataset.drawError = String(e.message); });
window.addEventListener("unhandledrejection", (e) => { document.body.dataset.drawError = String(e.reason && e.reason.message || e.reason); });
setTimeout(() => { document.body.dataset.drawn = "1"; }, 1200);
`;

/* What the gallery sends a picture, as the library's engine takes it for a .visual.js item: {theme} (its tokens, series and
   embedded font), {fontset: css} (a font set's :root variables and faces, after the theme's), {frame: {name, css}} (the card
   frame's css, and data-card-frame="<name>" on every top-level .lib-card, again whenever the item redraws). After each, the
   charts' ECharts theme is registered again from the new tokens and the item is drawn again (Live's key), so every colour and
   font follows. A dashboard item is laid out in the library's picture frame (960 by 540, as the old previews) and scaled to
   fit the window, its whole height and width included; a slide is fitted by reveal.js. */
const LIVE = `const root = document.documentElement;
function styleEl(id, text) {
  let s = document.getElementById(id);
  if (!text) { if (s) s.remove(); return; }
  if (!s) { s = document.createElement("style"); s.id = id; document.head.appendChild(s); }
  if (s.textContent !== text) s.textContent = text;
}
const rootVars = (text) => [...String(text || "").matchAll(/:root\\s*\\{([^}]*)\\}/g)].flatMap((m) => m[1].split(";").map((d) => { const i = d.indexOf(":"); return i > 0 ? [d.slice(0, i).trim(), d.slice(i + 1).trim()] : null; }).filter((x) => x && x[0].startsWith("--")));
const looks = { theme: null, fontset: "", frame: null, props: [] };
function putFrame() {
  const f = looks.frame; if (!f) return;
  styleEl("card-frame-live", f.css || "");
  document.querySelectorAll(".lib-card").forEach((c) => { if (c.parentElement && c.parentElement.closest(".lib-card")) return; if (c.getAttribute("data-card-frame") !== f.name) c.setAttribute("data-card-frame", f.name); });
}
function applyLooks() {
  looks.props.forEach((k) => root.style.removeProperty(k)); looks.props = [];
  const t = looks.theme, set = (k, v) => { root.style.setProperty(k, v); looks.props.push(k); };
  if (t) { Object.entries(t.css || {}).forEach(([k, v]) => set(k, v)); if (t.series) set("--series", t.series.join(" ")); }
  styleEl("theme-fonts-live", (t && t.fonts) || "");
  styleEl("fontset-live", looks.fontset);
  rootVars(looks.fontset).forEach(([k, v]) => set(k, v));
  putFrame();
}
function fit() {
  const f = document.querySelector(".lib-fit"); if (!f) return;
  const w = Math.max(f.offsetWidth, f.scrollWidth), h = Math.max(f.offsetHeight, f.scrollHeight);
  f.style.transform = "scale(" + Math.min(innerWidth / w, innerHeight / h) + ")";
}
function repaint() {
  applyLooks();
  try { if (window.ItemHost && ItemHost.theme) echarts.registerTheme("dash", ItemHost.theme()); } catch (e) { /* no chart */ }
  if (window.__liveRedraw) window.__liveRedraw();
  const again = () => { putFrame(); fit(); };
  setTimeout(again, 0); setTimeout(again, 300);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
}
window.addEventListener("message", (e) => {
  const d = e.data; if (!d || typeof d !== "object") return;
  if (d.theme) looks.theme = d.theme;
  else if (d.fontset !== undefined) looks.fontset = d.fontset || "";
  else if (d.frame) looks.frame = d.frame;
  else return;
  repaint();
});
if (window.parent !== window) window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented) window.parent.postMessage({ escape: true }, "*"); });
new MutationObserver(() => { putFrame(); fit(); }).observe(document.body, { childList: true, subtree: true });
addEventListener("resize", fit);
setTimeout(fit, 50); setTimeout(fit, 600); setTimeout(fit, 1500);
function Live({ children, fitted }) {
  const [n, setN] = useState(0);
  useEffect(() => { window.__liveRedraw = () => setN((x) => x + 1); fit(); }, []);
  useEffect(() => { putFrame(); fit(); });
  return fitted
    ? <div className="lib-fit" key={n} style={{ width: 960, minHeight: 540, boxSizing: "border-box", padding: "28px 32px", transformOrigin: "0 0" }}>{children}</div>
    : <Fragment key={n}>{children}</Fragment>;
}
`;
const PAGE_CSS = 'html, body { margin: 0; height: 100%; overflow: hidden; background: var(--wash); }';

const MAIN = {
  dashboard: `import { createRoot } from "react-dom/client";
import { Component, Fragment, useState, useEffect } from "react";
import * as echarts from "echarts";
import "../tool/runtime.js";
import "../tool/page.css";
import "../tool/items.css";
import "../tool/controls.css";
import "../theme/fonts.css";
import "../theme/theme.css";
import Preview from "./item/item.jsx";
${GUARD}
${LIVE}
styleEl("picture-frame", "${PAGE_CSS}");
createRoot(document.getElementById("root")).render(<Guard><Live fitted><Preview /></Live></Guard>);
`,
  deck: `import { createRoot } from "react-dom/client";
import { Component } from "react";
import { Fragment, useState, useEffect } from "react";
import * as echarts from "echarts";
import "reveal.js/reset.css";
import "reveal.js/reveal.css";
import "../tool/runtime.js";
import "../tool/items.css";
import "../tool/deck.css";
import "../theme/fonts.css";
import "../theme/theme.css";
import { Deck, Slide as RevealSlide } from "@revealjs/react";
import { SectionContext } from "../tool/Section.jsx";
import Preview from "./item/item.jsx";
${GUARD}
${LIVE}
const ctx = { id: "S1", tab: "main", tags: [], state: "ready", follows: [], chosen: {}, builds: [], motion: {}, still: true, motions: [] };
const config = { width: 1280, height: 720, margin: 0, controls: false, progress: false, slideNumber: false, hash: false, transition: "none", fragments: false, center: false };
createRoot(document.getElementById("root")).render(<Guard><Deck config={config}><RevealSlide id="S1" data-section="S1"><SectionContext.Provider value={ctx}><Live><Preview /></Live></SectionContext.Provider></RevealSlide></Deck></Guard>);
`,
};

const CONFIG = `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: here("./draw"), base: "./", logLevel: "error",
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true })],
  resolve: { alias: { "dash-dev": here("./tool/dev/off.js"), "dash-baked": here("./tool/baked-off.js") } },
  build: { outDir: here("./draw-out"), emptyOutDir: true, chunkSizeWarningLimit: 8000, assetsInlineLimit: 100000000 },
});
`;

/* the fit to the window is in the page's own script (LIVE above) */
const FIT = '';

/* Builds the item's React form into one HTML file. jsxFile: the .jsx; kind: "deck" for a slide, else "dashboard".
   Returns the file's text (it loads nothing from outside: the gallery and the picture open it from disk). */
function build(LIB, jsxFile, kind) {
  const dir = kit(LIB, kind);
  fs.rmSync(path.join(dir, 'draw'), { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'draw', 'item'), { recursive: true });
  fs.copyFileSync(jsxFile, path.join(dir, 'draw', 'item', 'item.jsx'));
  fs.writeFileSync(path.join(dir, 'draw', 'main.jsx'), MAIN[kind]);
  fs.writeFileSync(path.join(dir, 'draw', 'index.html'), `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${path.basename(jsxFile, '.jsx')}</title>\n<link rel="icon" href="data:,">\n</head>\n<body${kind === 'deck' ? ' style="margin:0;width:100vw;height:100vh;overflow:hidden"' : ''}>\n<div id="root"${kind === 'deck' ? ' style="width:100vw;height:100vh"' : ''}></div>\n${kind === 'deck' ? '' : FIT}<script type="module" src="./main.jsx"></script>\n</body>\n</html>\n`);
  fs.writeFileSync(path.join(dir, 'draw.config.mjs'), CONFIG);
  const vite = path.join(dir, 'node_modules', 'vite', 'bin', 'vite.js');
  const r = spawnSync(process.execPath, [vite, 'build', '--config', 'draw.config.mjs'], { cwd: dir, encoding: 'utf8', timeout: 180000 });
  const out = path.join(dir, 'draw-out', 'index.html');
  if (r.status !== 0 || !fs.existsSync(out)) {
    const said = ((r.stderr || '') + '\n' + (r.stdout || '')).replace(/\x1b\[[0-9;]*m/g, '').split('\n').map(l => l.trim()).filter(l => l && !/^at /.test(l)).slice(0, 6).join(' | ');
    throw new Error(`its React form does not build: ${said.split(path.join(dir, 'draw', 'item', 'item.jsx')).join(path.basename(jsxFile)).split('draw/item/item.jsx').join(path.basename(jsxFile))}`);
  }
  return fs.readFileSync(out, 'utf8');
}

/* Builds every .jsx item of one kind ("dashboard": hero cards, tables, text boxes, controls; "deck": slides) into ONE
   self-contained HTML page, in one bundler run. The page draws the item whose id is in window.__ITEM (a script the gallery
   puts before the bundle), else says it has no item. An item that breaks the build is left out and named, and the rest
   built again (at most 6 rounds). items: [{ id, file }]. Returns { html, failed: { <id>: <message> } }; html null when none built. */
function buildAll(LIB, items, kind) {
  const dir = kit(LIB, kind), failed = {};
  let left = items.slice();
  for (let round = 0; round < 6 && left.length; round++) {
    fs.rmSync(path.join(dir, 'draw'), { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'draw', 'item'), { recursive: true });
    left.forEach(x => fs.copyFileSync(x.file, path.join(dir, 'draw', 'item', `${x.id}.jsx`)));
    const main = MAIN[kind].replace('import Preview from "./item/item.jsx";\n',
      left.map((x, k) => `import P${k} from "./item/${x.id}.jsx";\n`).join('')
      + `const ITEMS = { ${left.map((x, k) => `${JSON.stringify(x.id)}: P${k}`).join(', ')} };\n`
      + 'const Preview = ITEMS[window.__ITEM] || (() => <pre className="draw-error">{"No item " + String(window.__ITEM)}</pre>);\n');
    fs.writeFileSync(path.join(dir, 'draw', 'main.jsx'), main);
    fs.writeFileSync(path.join(dir, 'draw', 'index.html'), `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Design library ${kind} items</title>\n<link rel="icon" href="data:,">\n</head>\n<body${kind === 'deck' ? ' style="margin:0;width:100vw;height:100vh;overflow:hidden"' : ''}>\n<div id="root"${kind === 'deck' ? ' style="width:100vw;height:100vh"' : ''}></div>\n${kind === 'deck' ? '' : FIT}<script type="module" src="./main.jsx"></script>\n</body>\n</html>\n`);
    fs.writeFileSync(path.join(dir, 'draw.config.mjs'), CONFIG);
    const r = spawnSync(process.execPath, [path.join(dir, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--config', 'draw.config.mjs'], { cwd: dir, encoding: 'utf8', timeout: 600000 });
    const out = path.join(dir, 'draw-out', 'index.html');
    if (r.status === 0 && fs.existsSync(out)) return { html: fs.readFileSync(out, 'utf8'), failed };
    const said = ((r.stderr || '') + '\n' + (r.stdout || '')).replace(/\x1b\[[0-9;]*m/g, '');
    const bad = [...new Set([...said.matchAll(/item[\\/]([A-Z]{2}-\d{2,})\.jsx/g)].map(m => m[1]))].filter(id => left.some(x => x.id === id));
    const msg = said.split('\n').map(l => l.trim()).filter(l => l && !/^at /.test(l)).slice(0, 4).join(' | ');
    if (!bad.length) { left.forEach(x => { failed[x.id] = `the ${kind} items do not build together: ${msg}`; }); return { html: null, failed }; }
    bad.forEach(id => { failed[id] = `its file does not build: ${msg.split(`${id}.jsx`).join(path.basename(left.find(x => x.id === id).file))}`; });
    left = left.filter(x => !bad.includes(x.id));
  }
  left.forEach(x => { if (!failed[x.id]) failed[x.id] = 'not built: too many items failed to build'; });
  return { html: null, failed };
}

/* Opens the built file in a hidden browser: the drawing error it shows, if any (null: drawn), from its dumped page. */
function drawError(file, browsers) {
  let why = 'no Chrome or Edge found';
  for (const exe of browsers) {
    const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--window-position=-2400,-2400', '--window-size=1280,720', '--virtual-time-budget=5000', '--dump-dom', 'file:///' + file.split(path.sep).join('/').replace(/^\//, '')], { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
    const dom = r.stdout || '';
    if (!dom.includes('<body')) { why = `${path.basename(exe)} wrote no page`; continue; }
    const m = dom.match(/data-draw-error="([^"]*)"/);
    if (m) return m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    if (!/data-drawn="1"/.test(dom)) return 'the page did not finish drawing';
    return null;
  }
  return `could not open it: ${why}`;
}

module.exports = { build, buildAll, drawError, kit };
