// The design library, for npm run new-section -- --use and npm run theme. Found, in order: --library <folder>;
// "library" in dashboard.config.json (relative to this dashboard); then, walking up from this dashboard, a project
// CLAUDE.md line "Design library: <folder>", a design-library folder beside a .claude folder, or
// Toolkit Update/design-library. A folder found any other way than the config is saved there for next time.
//   npm run library -- refresh [--library <folder>]   copies the library's current page files into this dashboard:
//   support/host.css -> Src/host.css, support/host-runtime.js -> Src/Lib/host-runtime.js, and every map it already
//   draws (support/maps/<name>.js -> Src/Lib/maps/). dev, build, export, check and theme do the same.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, readJsonFile } from './py.mjs';
import { THEME_FILE, readTheme } from './headers.mjs';
import { copyKeeping, pieceFiles, pieceInfo } from './pieces.mjs';
import { setMapLine } from './pagemap.mjs';

/** The library's support/item.js as a module (scriptOf, runOne, loadRows, get, CORE, sampleWords, sampleTexts ...). */
export const itemModule = (lib) => createRequire(import.meta.url)(path.join(lib, 'support', 'item.js'));

/** The runtime's core (header, run, lint, checks, format, tokens ...) from this dashboard's own copy, Src/Lib/host-runtime.js. */
export function runtimeCore(root = ROOT) {
  const m = { exports: {} };
  new Function('module', 'exports', fs.readFileSync(path.join(root, 'Src', 'Lib', 'host-runtime.js'), 'utf8'))(m, m.exports);   // eslint-disable-line no-new-func
  if (typeof m.exports.run !== 'function') throw new Error('Src/Lib/host-runtime.js has no visual-script core: npm run library -- refresh');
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

/** The library's current page files, copied over this dashboard's (the page draws every visual with them; the copies
 *  are never edited by hand). host-motion.js only where the dashboard already has one (it draws no animation itself).
 *  Returns the files copied, as paths in the dashboard. */
export const HOST_FILES = { 'host.css': 'Src/host.css', 'host-runtime.js': 'Src/Lib/host-runtime.js', 'host-motion.js': 'Src/Lib/host-motion.js' };
export function refreshHost(lib, root = ROOT) {
  const done = [];
  for (const [from, to] of Object.entries(HOST_FILES)) {
    const src = path.join(lib, 'support', from);
    if (!fs.existsSync(src)) continue;
    if (from === 'host-motion.js' && !fs.existsSync(path.join(root, to))) continue;
    const dest = path.join(root, to);
    const before = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : null;
    const now = fs.readFileSync(src, 'utf8');
    if (before !== now) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, now);
      done.push(to);
    }
  }
  const maps = path.join(root, 'Src', 'Lib', 'maps');
  for (const f of fs.existsSync(maps) ? fs.readdirSync(maps).filter((x) => x.endsWith('.js')) : []) {
    const src = path.join(lib, 'support', 'maps', f);
    if (fs.existsSync(src) && fs.readFileSync(src, 'utf8') !== fs.readFileSync(path.join(maps, f), 'utf8')) {
      fs.copyFileSync(src, path.join(maps, f));
      done.push(`Src/Lib/maps/${f}`);
    }
  }
  return done;
}

/** The one copy rule (dev, build, export, check): the library's current host files copied in when the library is found;
 *  else the dashboard's own copies are used, said in one line. Returns the library folder or null. */
export function refreshFromLibrary(tool, root = ROOT) {
  const lib = libraryOrNull(null);
  if (!lib) {
    console.log(`${tool}: no design library found, so the page files the dashboard has are used (Src/Lib/host-runtime.js, Src/host.css)`);
    return null;
  }
  const done = refreshHost(lib, root);
  if (done.length) console.log(`${tool}: refreshed ${done.join(', ')} from the design library`);
  return lib;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--library');
  if (argv[0] !== 'refresh') {
    console.log('npm run library -- refresh [--library <folder>]   copies the current host.css, host-runtime.js and maps from the library');
    process.exit(1);
  }
  const lib = findLibrary(at >= 0 ? argv[at + 1] : null);
  const done = refreshHost(lib);
  console.log(done.length ? `library: refreshed ${done.join(', ')} from ${lib}` : `library: the page files already match ${lib}`);
}
