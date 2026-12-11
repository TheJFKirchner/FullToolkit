/**
 * react-draw.js: draws a library item's React form (<id>-<name>.jsx: a React-only item, or an item's dashboard or deck form)
 * the way a project shows it: with the starter's own tool (tool/index.js, its styles, ECharts, React; a slide inside the deck's
 * reveal.js frame at 1280 by 720), built into one self-contained HTML file, then opened in a hidden Chrome or Edge.
 * Used by item.js check <id> (draws it; a drawing error is a problem) and item.js shot <id> (the picture, and the file the
 * gallery shows: previews/<id>-<name>.html).
 *
 * The starter: <library>/../.claude/skills/dashboard/starter (a slide: presentation/starter). A library copy with no skills
 * beside it cannot draw a React form; it says so. The first draw copies the starter's package.json, tool/ and theme/ into a
 * kit folder in the system's temp folder and runs npm install there once (about a minute; internet needed); later draws copy
 * tool/ and theme/ again (cheap) and reuse the installed packages. Nothing is written in the library but the preview.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const STARTER = { dashboard: ['dashboard', 'starter'], deck: ['presentation', 'starter'] };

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
  const starter = path.join(LIB, '..', '.claude', 'skills', ...STARTER[kind]);
  if (!fs.existsSync(path.join(starter, 'tool', 'index.js'))) throw new Error(`a React form is drawn with the ${kind} starter's tool, and there is none beside this library (${path.join('.claude', 'skills', ...STARTER[kind])}): draw it from the toolkit's own library`);
  const dir = path.join(os.tmpdir(), `design-library-react-${kind}`);
  fs.mkdirSync(dir, { recursive: true });
  const pkg = fs.readFileSync(path.join(starter, 'package.json'), 'utf8');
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

const MAIN = {
  dashboard: `import { createRoot } from "react-dom/client";
import { Component } from "react";
import "../tool/runtime.js";
import "../tool/page.css";
import "../tool/items.css";
import "../tool/controls.css";
import "../theme/fonts.css";
import "../theme/theme.css";
import Preview from "./item/item.jsx";
${GUARD}
createRoot(document.getElementById("root")).render(<Guard><div className="page"><div className="page-col" style={{ padding: "24px 0" }}><Preview /></div></div></Guard>);
`,
  deck: `import { createRoot } from "react-dom/client";
import { Component } from "react";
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
const ctx = { id: "S1", tab: "main", tags: [], state: "ready", follows: [], chosen: {}, builds: [], motion: {}, still: true, motions: [] };
const config = { width: 1280, height: 720, margin: 0, controls: false, progress: false, slideNumber: false, hash: false, transition: "none", fragments: false, center: false };
createRoot(document.getElementById("root")).render(<Guard><Deck config={config}><RevealSlide id="S1" data-section="S1"><SectionContext.Provider value={ctx}><Preview /></SectionContext.Provider></RevealSlide></Deck></Guard>);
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

/* a dashboard form is laid out 1280 wide and zoomed down to a narrower window (a gallery card); a slide: reveal.js fits it */
const FIT = '<script>(function () { var fit = function () { document.documentElement.style.zoom = Math.min(1, innerWidth / 1280); }; fit(); addEventListener("resize", fit); })();</script>\n';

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

module.exports = { build, drawError, kit };
