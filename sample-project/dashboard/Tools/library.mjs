// The design library, for npm run new-section -- --use and npm run theme. Found, in order: --library <folder>;
// "library" in dashboard.config.json (relative to this dashboard); then, walking up from this dashboard, a project
// CLAUDE.md line "Design library: <folder>", a design-library folder beside a .claude folder, or
// Toolkit Update/design-library. A folder found any other way than the config is saved there for next time.
//   npm run update-library [-- --library <folder>]   replaces the dashboard's own shared files with the library's, one line
//   per file (unchanged | updated): Src/host.css, Src/Lib/host-runtime.js, host-motion.js and every map it already draws
//   (Src/Lib/maps/). The runtime is the one that plays motions (npm run motion). Nothing else touches them after setup: dev, build, export, check and status never read the library.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, readJsonFile } from './py.mjs';
import { THEME_FILE, libraryId, readTheme } from './headers.mjs';
import { copyKeeping, pieceFiles, pieceInfo } from './pieces.mjs';
import { readMap, setCardFrameIn, setMapLine } from './pagemap.mjs';

/** The library's support/item.js as a module (scriptOf, runOne, loadRows, get, CORE, sampleWords, sampleTexts ...). */
export const itemModule = (lib) => createRequire(import.meta.url)(path.join(lib, 'support', 'item.js'));

/** The runtime's core (header, run, lint, checks, format, tokens ...) from this dashboard's own copy, Src/Lib/host-runtime.js. */
export function runtimeCore(root = ROOT) {
  const m = { exports: {} };
  new Function('module', 'exports', fs.readFileSync(path.join(root, 'Src', 'Lib', 'host-runtime.js'), 'utf8'))(m, m.exports);   // eslint-disable-line no-new-func
  if (typeof m.exports.run !== 'function') throw new Error('Src/Lib/host-runtime.js has no visual-script core: npm run update-library');
  return m.exports;
}

/** h.theme for Node, from this dashboard's theme (the :root block in Src/theme.css). */
export function themeTokens(core, root = ROOT) {
  try {
    const th = readTheme(root);
    return core.tokens({ css: th.vars, series: th.series });
  } catch {
    return { series: [] };
  }
}

const CONFIG = path.join(ROOT, 'dashboard.config.json');
// A library folder holds items/<type folder>/ and support/ (item.js, the host files, the index).
const isLibrary = (d) => Boolean(d) && fs.existsSync(path.join(d, 'support', 'item.js'));

function* candidates(given) {
  if (given) yield ['--library', path.resolve(given)];
  const saved = readJsonFile(CONFIG).library;
  if (saved) yield ['dashboard.config.json', path.resolve(ROOT, saved)];
  for (let d = ROOT; ; d = path.dirname(d)) {
    const map = path.join(d, 'CLAUDE.md');
    if (fs.existsSync(map)) {
      const m = /Design library:\s*`?([^`\n]+?)`?\s*$/m.exec(fs.readFileSync(map, 'utf8'));
      if (m) yield ['CLAUDE.md', path.resolve(d, m[1].trim())];
    }
    if (fs.existsSync(path.join(d, '.claude'))) yield ['beside .claude', path.join(d, 'design-library')];
    yield ['Toolkit Update', path.join(d, 'Toolkit Update', 'design-library')];
    if (path.dirname(d) === d) break;
  }
}

/** The library folder, or null (nothing printed, nothing saved). */
export function libraryOrNull(given) {
  for (const [, dir] of candidates(given)) if (isLibrary(dir)) return dir;
  return null;
}

/** The library folder, or exit with what was tried. */
export function findLibrary(given) {
  const tried = [];
  for (const [how, dir] of candidates(given)) {
    if (isLibrary(dir)) {
      if (how !== 'dashboard.config.json') save(dir);
      return dir;
    }
    if (how !== 'Toolkit Update' && how !== 'beside .claude') tried.push(`${dir} (${how})`);
  }
  console.log(`No design library found${tried.length ? `; tried ${tried.join(', ')}` : ''}. Give its folder once with --library <folder>.`);
  process.exit(1);
}

/** Remembers a library given with --library in dashboard.config.json, only as a path relative to this dashboard and only
 *  when it is near (at most three folders up): the file is shared through git, so a path on one computer never goes in it.
 *  The default design-library beside a .claude folder is found again by itself and is not saved. An absolute path an
 *  earlier version saved is taken out. */
function save(dir) {
  const cfg = readJsonFile(CONFIG);
  const rel = path.relative(ROOT, dir);
  const near = Boolean(rel) && !path.isAbsolute(rel) && rel.split(path.sep).filter((x) => x === '..').length <= 3;
  const beside = path.basename(dir) === 'design-library' && fs.existsSync(path.join(path.dirname(dir), '.claude'));
  const value = near && !beside ? rel.split(path.sep).join('/') : undefined;
  if (cfg.library === value || (value === undefined && cfg.library === undefined)) return;
  if (value === undefined && !path.isAbsolute(String(cfg.library))) return;   // a relative line the author wrote stays
  if (value === undefined) delete cfg.library;
  else cfg.library = value;
  fs.writeFileSync(CONFIG, `${JSON.stringify(cfg, null, 2)}\n`);
}

/** node support/item.js <args> in the library; parsed JSON with --json. */
export function itemJs(lib, args) {
  const r = spawnSync(process.execPath, [path.join('support', 'item.js'), ...args], { cwd: lib, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) {
    console.log(`the library said: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' | ')}`);
    process.exit(1);
  }
  return args.includes('--json') ? JSON.parse(r.stdout) : r.stdout;
}

/** Copies a theme's files from its folder: theme.css as the dashboard's theme (the map's "theme" line names it), and for a
 *  theme with its own font theme-fonts.css and the licence beside it. A file already there that differs is kept as
 *  <file>.old.txt. Returns { id, name, done: [paths] }. */
export function writeTheme(lib, id, root = ROOT) {
  const files = pieceFiles(lib, id, 'theme');
  const info = pieceInfo(lib, id, 'theme');
  const dest = THEME_FILE(root);
  const dir = path.dirname(dest);
  const done = [];
  const put = (to, text) => { if (copyKeeping(to, text) !== 'same') done.push(path.relative(root, to).split(path.sep).join('/')); };
  const css = files.find((f) => f.name === 'theme.css');
  if (!css) throw new Error(`${id} has no theme.css`);
  put(dest, css.text);
  const fonts = files.find((f) => f.name === 'theme-fonts.css');
  const fontsDest = path.join(dir, 'theme-fonts.css');
  if (fonts) put(fontsDest, fonts.text);
  else if (fs.existsSync(fontsDest)) { fs.renameSync(fontsDest, `${fontsDest}.old.txt`); done.push(`${path.relative(root, fontsDest).split(path.sep).join('/')} (${id} has no font; the old one kept as .old.txt)`); }
  for (const f of files.filter((x) => /\.txt$/.test(x.name))) put(path.join(dir, f.name), f.text);   // the font's licence
  setMapLine('theme', path.relative(root, dest), root);
  return { id: info.id, name: info.name, done };
}

/** The dashboard's shared files and where the library keeps them. Copied from the library when the dashboard is made
 *  (setup) and by npm run convert; after that only npm run update-library replaces them. Nothing else reads them from
 *  the library: dev, build, export, check and status work with the library folder missing. host-motion.js and the maps
 *  (Src/Lib/maps/<name>.js, from support/maps/) only where the dashboard already has them. */
export const HOST_FILES = { 'host.css': 'Src/host.css', 'host-runtime.js': 'Src/Lib/host-runtime.js', 'host-motion.js': 'Src/Lib/host-motion.js' };
/** [{ from, to, dest }] for each shared file the dashboard has (host.css and host-runtime.js always) whose library copy exists. */
function hostPairs(lib, root) {
  const pairs = [];
  for (const [from, to] of Object.entries(HOST_FILES)) {
    const src = path.join(lib, 'support', from);
    if (!fs.existsSync(src)) continue;
    if (from === 'host-motion.js' && !fs.existsSync(path.join(root, to))) continue;
    pairs.push({ src, to, dest: path.join(root, to) });
  }
  const maps = path.join(root, 'Src', 'Lib', 'maps');
  for (const f of fs.existsSync(maps) ? fs.readdirSync(maps).filter((x) => x.endsWith('.js')) : []) {
    const src = path.join(lib, 'support', 'maps', f);
    if (fs.existsSync(src)) pairs.push({ src, to: `Src/Lib/maps/${f}`, dest: path.join(maps, f) });
  }
  return pairs;
}
const same = (a, b) => fs.existsSync(b) && fs.readFileSync(a, 'utf8') === fs.readFileSync(b, 'utf8');
/** Copies the library's shared files over the dashboard's. Returns [{ file, status: 'updated' | 'unchanged' }]. */
export function updateHost(lib, root = ROOT) {
  return hostPairs(lib, root).map(({ src, to, dest }) => {
    if (same(src, dest)) return { file: to, status: 'unchanged' };
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    return { file: to, status: 'updated' };
  });
}
/** Copy-once use (npm run convert): the files copied, as paths in the dashboard. */
export const refreshHost = (lib, root = ROOT) => updateHost(lib, root).filter((r) => r.status === 'updated').map((r) => r.file);

/** Sections (hero card, table ...) whose item does not suit the chosen card frame, recorded in the page map so the page needs no library: a section
 *  whose library item (line 1 of Src/Sections/<id>.visual.js) has a "frames:" header line without the frame chosen for it
 *  (its own line in card_frames, else card_frame) gets "<id>": "standard" under card_frames; it is drawn without the
 *  frame. A "standard" line whose item now suits (or no longer has a frame to miss) is taken out. Run when a frame is chosen
 *  (npm run card-frame) and a section is added (npm run new-section). Returns the lines now "standard" that were not before. */
export function recordStandardCards(lib, root = ROOT) {
  const map = readMap(root).map;
  if (!map) return [];
  const nameOf = (f) => { const file = path.join(root, String(f ?? '')); return f && f !== 'standard' && fs.existsSync(file) ? /\[data-card-frame="([^"]+)"\]/.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? null : null; };
  const itemsDir = path.join(lib, 'items');
  const found = (item) => {   // the library item's file, in whichever items folder holds it (ids are unique)
    for (const d of fs.existsSync(itemsDir) ? fs.readdirSync(itemsDir) : []) {
      const dir = path.join(itemsDir, d);
      if (!fs.statSync(dir).isDirectory()) continue;
      const f = fs.readdirSync(dir).find((x) => x.startsWith(`${item}-`) && /\.html?$/.test(x));
      if (f) return path.join(dir, f);
    }
    return null;
  };
  const secs = path.join(root, 'Src', 'Sections');
  const added = [];
  for (const vf of fs.existsSync(secs) ? fs.readdirSync(secs).filter((x) => /\.visual\.js$/.test(x)) : []) {
    const id = vf.replace(/\.visual\.js$/, '');
    const item = libraryId(fs.readFileSync(path.join(secs, vf), 'utf8'));
    const file = item && found(item);
    if (!file) continue;
    const frames = /^frames:[ \t]*([^\r\n]+)/m.exec(fs.readFileSync(file, 'utf8'))?.[1]?.trim();
    const own = map.card_frames?.[id];
    // the frame the section would have: its own file's, else the default's
    const asked = own && own !== 'standard' ? own : map.card_frame;
    const chosen = nameOf(asked);
    const suits = !chosen || !frames || /^any/i.test(frames) || frames.split(/[;,]/).map((x) => x.trim().toLowerCase()).includes(chosen.toLowerCase());
    if (!suits && own !== 'standard') { setCardFrameIn(id, 'standard', root); added.push(`${id} (${item} suits ${frames}, not "${chosen}")`); }
    else if (suits && own === 'standard' && nameOf(map.card_frame)) setCardFrameIn(id, null, root);
  }
  return added;
}

/** For the commands that add from the library: when the command ends well and a shared file differs from the library's,
 *  one line says so. Nothing is copied. */
export function notifyOlder(lib, root = ROOT) {
  process.on('exit', (code) => {
    if (code !== 0) return;
    try {
      if (hostPairs(lib, root).some(({ src, dest }) => !same(src, dest))) console.log("note: the dashboard's shared files (Src/host.css, Src/Lib/host-runtime.js) are older than the library's; if the new visual does not draw right, run npm run update-library");
    } catch { /* nothing to say */ }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--library');
  if (argv[0] !== 'update' && argv[0] !== 'refresh') {
    console.log('npm run update-library [-- --library <folder>]   replaces the dashboard shared files (host.css, host-runtime.js, host-motion.js, maps) with the library ones');
    process.exit(1);
  }
  const lib = findLibrary(at >= 0 ? argv[at + 1] : null);
  for (const r of updateHost(lib)) console.log(`${r.file}: ${r.status}`);
}
