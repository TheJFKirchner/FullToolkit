// npm run convert [-- --library <folder>]: turns an old-form dashboard into the new form (chart-scripts.md 13 and 14):
//   the page: the config's title, description, preparedBy, date, period, logo, masthead and shell, and the styling-only
//     copies Src/Shell/masthead.jsx and shell.jsx -> Src/Shell/frame.html (the shell with the masthead, its spots typed
//     from the old settings; the period box Src/Shell/masthead.visual.js); Src/Components/Masthead.jsx goes
//   the theme: Themes/<id>/tokens.json and config "theme" -> Src/theme.css (the library's :root block); a report's
//     themeOverrides become tokens ("--blue")
//   the filters: each config "filters" entry -> Src/Filters/<name>.filter.jsx (the dashboard's own control copy, its
//     header naming the column, label, type and place); the other control copies go but CL-01 and CL-05
//   each old-form visual section (a chart object, an HTML block, a draw function or slots/names/format wiring) ->
//     sN_<name>.visual.js, re-added from the library by its recorded id and wiring (a stub with a MANUAL line when that
//     no longer fits)
//   each old text section (a JS template filled with words.js helpers) -> sN_<name>.visual.js reading one row of
//     figures: each printed metric a figure const; its analytic returns its metrics as that row
//   the page map: no page-map.json -> it is written from the old Src/Sections/index.js (tabs, order), each section's
//     meta.tab, each filter's place and the words typed in the frame (title, description, prepared by, date, logo);
//     then `tab` leaves each section's meta, `place` each filter's header and the typed words the frame's spots
//     (Src/Sections/index.js becomes the machinery that reads the map)
// Every old file goes to <name>.visual.old.txt (no build reads it; check names it until it is deleted).
// An older dashboard: node "<dashboard skill>/starter/Tools/convert.mjs" <dashboard folder> [--library <folder>] first
// copies this skill's machinery into it (Src/App.jsx, main.jsx, frame.css, Components, Controls/FilterControl and
// FilterBar, Filters/*.js, Lib (but host files), Dev, Tools, Analysis machinery, package.json scripts), then converts.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, pythonCommand, readJsonFile } from './py.mjs';
import { findLibrary, itemJs, itemModule, refreshHost, writeTheme } from './library.mjs';
import { oldForm, oldText } from './project.mjs';
import { FILTER_DIR, FRAME_FILE, MASTHEAD_FILE, THEME_FILE, filterSpec, kindsImport, readTheme, setConst } from './headers.mjs';
import { readMap, readOldIndex, stripMetaTab, writeMap, flatIds } from './pagemap.mjs';
import { holdsMasthead, splitFrame, wordsOf } from './splitframe.mjs';
import { copyNav } from './nav.mjs';
import { MACHINERY_CONTROLS, PERIOD_VISUAL, controlCopy, makeFrame } from './frame.mjs';
import { controlOf, typeOf } from '../Src/Filters/kinds.js';

const OLD_KEYS = ['title', 'description', 'preparedBy', 'date', 'period', 'logo', 'masthead', 'shell', 'theme', 'filters'];

const argv = process.argv.slice(2);
const at = argv.indexOf('--library');
const libArg = at >= 0 ? argv[at + 1] : null;
const target = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--library');
const ECHARTS = '6.1.0';

// ---- another dashboard: bring its machinery up to this one's, then convert there
if (target && path.resolve(target).toLowerCase() !== ROOT.toLowerCase()) {
  const to = path.resolve(target);
  if (!fs.existsSync(path.join(to, 'dashboard.config.json'))) {
    console.log(`convert: ${to} is not a dashboard folder (no dashboard.config.json)`);
    process.exit(1);
  }
  const copy = (rel) => {
    const from = path.join(ROOT, rel);
    if (!fs.existsSync(from)) return;
    fs.mkdirSync(path.dirname(path.join(to, rel)), { recursive: true });
    fs.copyFileSync(from, path.join(to, rel));
  };
  const each = (dir, keep = () => true) => (fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)).filter((f) => fs.statSync(path.join(ROOT, dir, f)).isFile() && keep(f)).forEach((f) => copy(`${dir}/${f}`)) : null);
  // an old Src/Sections/index.js (the list of tabs and sections) is kept as index.old.txt for the child to read, then replaced
  const toIndex = path.join(to, 'Src', 'Sections', 'index.js');
  if (!fs.existsSync(path.join(to, 'page-map.json')) && fs.existsSync(toIndex) && readOldIndex(fs.readFileSync(toIndex, 'utf8')).isOld) {
    fs.renameSync(toIndex, path.join(to, 'Src', 'Sections', 'index.old.txt'));
  }
  // the machinery (never edited by hand): the page code, the tools and the analysis server; never the author's files
  for (const rel of ['vite.config.js', 'vite.export.config.js', 'Src/Sections/index.js', 'Src/App.jsx', 'Src/main.jsx', 'Src/frame.css', 'Src/styles.css', 'Src/Controls/FilterControl.jsx', 'Src/Controls/FilterBar.jsx', 'Src/Controls/Select.jsx', 'Src/Controls/Segmented.jsx',
    'Analysis/check.py', 'Analysis/precompute.py', 'Analysis/server.py']) copy(rel);
  each('Src/Components');
  each('Src/Filters', (f) => !f.endsWith('.filter.jsx'));
  each('Src/Lib', (f) => !/^host-/.test(f));
  each('Src/Dev');
  each('Tools', (f) => f.endsWith('.mjs') || f.endsWith('.json'));
  each('Tools/controls');
  each('Analysis/Shared', (f) => f.endsWith('.py'));
  const pkgFile = path.join(to, 'package.json');
  const pkg = readJsonFile(pkgFile);
  const mine = readJsonFile(path.join(ROOT, 'package.json'));
  pkg.scripts = { ...pkg.scripts, ...mine.scripts };
  pkg.dependencies = { ...pkg.dependencies, echarts: ECHARTS };
  fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);
  console.log(`convert: copied this skill's machinery into ${to} (Src/App.jsx, main.jsx, Components, Controls, Filters/*.js, Lib, Dev, Tools, Analysis, package.json scripts)`);
  const r = spawnSync(process.execPath, [path.join(to, 'Tools', 'convert.mjs'), ...(libArg ? ['--library', libArg] : [])], { cwd: to, stdio: 'inherit' });
  process.exit(r.status ?? 1);
}

// ---- this dashboard
const SECTIONS = path.join(ROOT, 'Src', 'Sections');
const lib = findLibrary(libArg);
const LIB = itemModule(lib);
// ---- the page: config fields, Src/Shell/*.jsx and Components/Masthead.jsx -> Src/Shell/frame.html (+ masthead.visual.js);
// Themes/<id>/tokens.json -> Src/theme.css; config "filters" -> Src/Filters/<name>.filter.jsx; then the config entries go
const CONFIG_FILE = path.join(ROOT, 'dashboard.config.json');
const cfg = readJsonFile(CONFIG_FILE);
const said = [];
const tell = (s) => { said.push(s); console.log(s); };
const useIn = (file) => { const f = path.join(ROOT, file); return fs.existsSync(f) ? /export const use = '([A-Z]{2}-\d\d)'/.exec(fs.readFileSync(f, 'utf8'))?.[1] ?? null : null; };
const placeholder = (v) => /\{(asOf|asOfMonth|updated|today)\}/.test(String(v ?? ''));
let pageChanged = false;
let legacy = null;   // the words of an old config, for page-map.json
const configPlaces = {};   // an old config's filter places, for page-map.json

if (!fs.existsSync(FRAME_FILE()) || OLD_KEYS.some((k) => k in cfg) || fs.existsSync(path.join(ROOT, 'Src', 'Shell', 'shell.jsx'))) {
  if (!fs.existsSync(FRAME_FILE())) {
    const oldShell = (cfg.shell ?? useIn('Src/Shell/shell.jsx') ?? 'SH-03').toUpperCase();   // SH-02, SH-03 are retired: SH-01 plus a nav piece
    const shellId = 'SH-01';
    const navId = oldShell === 'SH-02' ? 'NV-02' : oldShell === 'SH-01' ? null : 'NV-01';
    const mastId = (cfg.masthead ?? useIn('Src/Shell/masthead.jsx') ?? 'MH-04').toUpperCase();
    legacy = {   // the old config's words go to page-map.json
      title: cfg.title ?? path.basename(ROOT), description: cfg.description ?? '', prepared_by: cfg.preparedBy ?? '',
      date: placeholder(cfg.date) ? '' : (cfg.date ?? ''), logo: cfg.logo && cfg.logo !== 'copy' && /^(https?:|data:|[./\w-]+\.(png|jpe?g|svg|gif))/i.test(cfg.logo) ? cfg.logo : '',
    };
    const made = makeFrame(lib, shellId, mastId, 'as_of_month');
    if (navId) made.done.push(...copyNav(lib, navId).done);
    tell(`convert: ${made.done.join(', ')} (${made.shell} ${made.kind} with ${made.masthead}); the config's title, description, prepared by${legacy.date ? ' and date' : ''} go into page-map.json`);
    if (placeholder(cfg.date)) tell(`note: the old date "${cfg.date}" followed the data; the date is left empty. The period box (Src/Shell/${PERIOD_VISUAL}) shows the data's date; its row also has "updated" (the day it was pulled)`);
    if (cfg.period && !placeholder(cfg.period)) tell(`note: the old period text "${cfg.period}" had no date in it; the period box shows the data's date: edit its words in Src/Shell/${PERIOD_VISUAL}`);
    if (cfg.logo && cfg.logo !== 'copy' && !legacy.logo) tell(`MANUAL: the old logo "${cfg.logo}" is not an image file or address: put one in page-map.json "logo"`);
    for (const m of made.manual) tell(`MANUAL: ${m}`);
  }
  for (const f of fs.existsSync(path.join(ROOT, 'Src', 'Shell')) ? fs.readdirSync(path.join(ROOT, 'Src', 'Shell')) : []) {
    if (/^(masthead|shell)(\.edited-[A-Z]{2}-\d\d)?\.jsx$/.test(f)) { fs.rmSync(path.join(ROOT, 'Src', 'Shell', f)); tell(`convert: deleted Src/Shell/${f} (the frame is Src/Shell/frame.html)`); }
  }
  pageChanged = true;
}
if (fs.existsSync(path.join(ROOT, 'Src', 'Components', 'Masthead.jsx'))) {
  fs.rmSync(path.join(ROOT, 'Src', 'Components', 'Masthead.jsx'));
  tell('convert: deleted Src/Components/Masthead.jsx (the masthead text is typed in Src/Shell/frame.html)');
}

// the theme
const themesDir = path.join(ROOT, 'Themes');
const oldThemes = fs.existsSync(themesDir) ? fs.readdirSync(themesDir).filter((t) => fs.existsSync(path.join(themesDir, t, 'tokens.json'))) : [];
if (!fs.existsSync(THEME_FILE()) || oldThemes.length || 'theme' in cfg) {
  if (!fs.existsSync(THEME_FILE())) {
    const want = String(cfg.theme ?? oldThemes[0] ?? 'TH-01').toUpperCase();
    let ok = false;
    if (/^TH-\d\d$/.test(want)) {
      try { writeTheme(lib, want); ok = true; tell(`convert: Src/theme.css (${want}, the library's :root block)`); } catch { ok = false; }
    }
    if (!ok) {   // no such library theme: the block from tokens.json's own colours
      const tokens = oldThemes.includes(cfg.theme) ? readJsonFile(path.join(themesDir, cfg.theme, 'tokens.json')) : {};
      const vars = tokens.vars ?? {};
      const lines = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`);
      fs.writeFileSync(THEME_FILE(), `/* ${want} ${tokens.library ?? ''}, rebuilt from its old tokens.json by npm run convert. Edit freely. */\n/* MANUAL: no library theme ${want}: check these tokens against the design library's, then delete this line */\n:root {\n${lines.join('\n')}\n}\n`);
      tell(`MANUAL: Src/theme.css: no library theme ${want}, so the block was rebuilt from Themes/${cfg.theme}/tokens.json; check it`);
    }
  }
  if (oldThemes.length) { fs.rmSync(themesDir, { recursive: true, force: true }); tell('convert: deleted Themes/ (the theme is Src/theme.css)'); }
  pageChanged = true;
}
{   // a theme file of the old form (one --series line): copied again from its library folder, the old one kept as .old.txt
  const t = readTheme(ROOT);
  if (t?.oldSeries && /^TH-\d\d$/.test(t.id ?? '')) {
    const th = writeTheme(lib, t.id);
    tell(`convert: ${th.done.join(', ')} (${th.id} copied again from the library: the old file had one --series line; the old one is kept as .old.txt)`);
    pageChanged = true;
  }
}
{   // the library's current page files (host-runtime.js reads the theme's --series-N tokens): copied in with the theme
  const fresh = refreshHost(lib);
  if (fresh.length) tell(`convert: refreshed ${fresh.join(', ')} from the design library`);
}
// a report's theme overrides: the old token paths as custom properties over the block
const TOKEN_OF = { accent: '--blue', heading: '--navy', text: '--ink', textMuted: '--muted', border: '--rule', surface: '--wash', background: '--paper', warning: '--orange' };
const reportsDir = path.join(ROOT, 'Reports');
for (const f of fs.existsSync(reportsDir) ? fs.readdirSync(reportsDir).filter((x) => x.endsWith('.json')) : []) {
  const file = path.join(reportsDir, f);
  const rep = readJsonFile(file);
  let changed = false;
  if ('theme' in rep) { delete rep.theme; changed = true; tell(`convert: Reports/${f}: "theme" deleted (the theme is Src/theme.css; "themeOverrides" gives a report its own colours)`); }
  if (rep.themeOverrides && Object.keys(rep.themeOverrides).some((k) => !k.startsWith('--'))) {
    const next = {};
    for (const [k, v] of Object.entries(rep.themeOverrides)) {
      if (k.startsWith('--')) { next[k] = v; continue; }
      const leaf = k.replace(/^colors\./, '');
      const token = TOKEN_OF[leaf] ?? (/^[a-zA-Z]+$/.test(leaf) ? `--${leaf.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}` : null);
      if (token) next[token] = v;
      else tell(`note: Reports/${f}: themeOverrides "${k}" has no token; left out`);
    }
    rep.themeOverrides = next;
    changed = true;
    tell(`convert: Reports/${f}: themeOverrides written as tokens (${Object.keys(next).join(', ')})`);
  }
  if (changed) fs.writeFileSync(file, `${JSON.stringify(rep, null, 2)}\n`);
}

// the filters: one file each, from the dashboard's own control copy when it has one (its edits kept)
const oldFilters = Object.entries(cfg.filters ?? {}).filter(([k]) => !k.startsWith('_'));
const HEADER_KEYS = ['column', 'label', 'type', 'place', 'within', 'preset', 'options', 'labels', 'start', 'value', 'text', 'placeholder', 'measure', 'step', 'format'];
for (const [name, spec] of oldFilters) {
  const file = path.join(FILTER_DIR(), `${name}.filter.jsx`);
  if (fs.existsSync(file)) { tell(`convert: Src/Filters/${name}.filter.jsx already exists; filter "${name}" left to it`); continue; }
  const type = typeOf(spec);
  const control = controlOf(spec);
  let src = controlCopy(lib, control, { filter: true });
  const own = path.join(ROOT, 'Src', 'Controls', 'Library', `${control}.jsx`);
  if (fs.existsSync(own)) {   // the dashboard's copy (edits kept) under the header
    const lines = src.split('\n');
    const head = lines.slice(0, lines.findIndex((l, i) => i > 0 && !/^const \w+\s*=/.test(l)));
    src = `${head.join('\n')}\n\n${kindsImport(fs.readFileSync(own, 'utf8'), 'filter')}`;
  }
  const values = {
    column: type === 'period' ? (spec.column ?? null) : (spec.column ?? name), label: spec.label ?? name, type,
    within: spec.within, preset: spec.preset, options: spec.options, labels: spec.labels, start: spec.default,
    value: spec.value, text: spec.text, placeholder: spec.placeholder, measure: spec.measure, step: spec.step, format: spec.format,
  };
  for (const [k, v] of Object.entries(values)) if (v !== undefined) src = setConst(src, k, v);
  for (const [k, v] of Object.entries(spec)) {   // anything else the old entry held (a period switch's sections ...)
    if (['control', 'tab', 'section', 'default', ...HEADER_KEYS].includes(k) || !/^[a-z]\w*$/i.test(k)) continue;
    src = setConst(src, k, v);
  }
  const place = spec.section ? `section:${spec.section}` : spec.tab ? `tab:${spec.tab}` : 'dashboard';
  configPlaces[name] = place;   // its line in page-map.json
  fs.mkdirSync(FILTER_DIR(), { recursive: true });
  fs.writeFileSync(file, src);
  tell(`convert: Src/Filters/${name}.filter.jsx (${control}, ${type}, column ${values.column ?? 'none'}, ${place})`);
}
// the control copies a filter file now holds: only the chips (CL-01) and the slow-filter dropdown (CL-05) stay
const ctlDir = path.join(ROOT, 'Src', 'Controls', 'Library');
if (oldFilters.length && fs.existsSync(ctlDir)) {
  for (const f of fs.readdirSync(ctlDir).filter((x) => /^CL-\d\d\.jsx$/.test(x) && !MACHINERY_CONTROLS.includes(x.slice(0, 5)))) fs.rmSync(path.join(ctlDir, f));
}
for (const id of MACHINERY_CONTROLS) {
  const f = path.join(ctlDir, `${id}.jsx`);
  const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  if (!text || /^const column\s*=/m.test(text) || /'\.\/kinds\.js'/.test(text)) { fs.mkdirSync(ctlDir, { recursive: true }); fs.writeFileSync(f, controlCopy(lib, id)); }
}

// the config: the entries that moved into the files
const gone = OLD_KEYS.filter((k) => k in cfg);
if (gone.length) {
  for (const k of [...gone, 'logoAlt']) delete cfg[k];
  fs.writeFileSync(CONFIG_FILE, `${JSON.stringify(cfg, null, 2)}\n`);
  tell(`convert: dashboard.config.json: ${gone.join(', ')} deleted (now in Src/Shell/frame.html, Src/theme.css, Src/Filters)`);
  pageChanged = true;
}

// ---- the page map: page-map.json from the old index.js, each section's meta.tab, each filter's place and the frame's typed
// words; a frame holding its masthead is split into frame.html and masthead.html; the files the map names
function pageMapStep() {
  const indexFile = path.join(SECTIONS, 'index.js');
  const oldIndexFile = path.join(SECTIONS, 'index.old.txt');
  const ids = fs.readdirSync(SECTIONS).filter((f) => /^s\d+_[a-z0-9_]+\.jsx$/.test(f)).map((f) => f.slice(0, -4))
    .sort((a, b) => Number(/^s(\d+)/.exec(a)[1]) - Number(/^s(\d+)/.exec(b)[1]));
  const metaTab = (id) => stripMetaTab(fs.readFileSync(path.join(SECTIONS, `${id}.jsx`), 'utf8')).tab;
  const fdir = FILTER_DIR();
  const filterNames = fs.existsSync(fdir) ? fs.readdirSync(fdir).filter((f) => f.endsWith('.filter.jsx')).map((f) => f.slice(0, -11)).sort() : [];
  const headerPlace = (n) => filterSpec(fs.readFileSync(path.join(fdir, `${n}.filter.jsx`), 'utf8')).headerPlace;
  let { map } = readMap();
  const frame = fs.existsSync(FRAME_FILE()) ? fs.readFileSync(FRAME_FILE(), 'utf8') : '';
  let made = false;
  if (!map) {
    const indexText = fs.existsSync(oldIndexFile) ? fs.readFileSync(oldIndexFile, 'utf8') : fs.existsSync(indexFile) ? fs.readFileSync(indexFile, 'utf8') : '';
    const old = readOldIndex(indexText);
    const tabs = old.tabs.map((t) => ({ id: t.id, label: t.label ?? t.id, sections: [] }));
    for (const id of ids) {   // a tab only a section's meta names
      const t = metaTab(id);
      if (t && !tabs.some((x) => x.id === t)) tabs.push({ id: t, label: t.charAt(0).toUpperCase() + t.slice(1).replace(/[_-]+/g, ' '), sections: [] });
    }
    if (!tabs.length) tabs.push({ id: 'overview', label: 'Overview', sections: [] });
    const order = (old.isOld ? old.order : ids).filter((id) => ids.includes(id));
    for (const id of order) (tabs.find((t) => t.id === metaTab(id)) ?? tabs[0]).sections.push(id);
    const words = legacy ?? (holdsMasthead(frame) ? wordsOf(frame) : { title: '', description: '', prepared_by: '', date: '', logo: '' });
    map = {
      title: words.title || path.basename(ROOT), description: words.description, prepared_by: words.prepared_by, date: words.date, logo: words.logo,
      filters: Object.fromEntries(filterNames.map((n) => [n, configPlaces[n] ?? headerPlace(n) ?? 'dashboard'])), tabs,
    };
    if (words.logoMarkup) tell(`MANUAL: the old logo spot held markup (not an image address): put an image file or address in page-map.json "logo", or the markup in Src/Shell/masthead.html`);
    made = true;
    tell(`convert: page-map.json (title "${map.title}", ${tabs.length} tab(s): ${tabs.map((t) => `${t.id} ${t.sections.length}`).join(', ')}; ${filterNames.length} filter place(s)) from the old index.js, the sections' meta tab, the filters' place and the frame's words`);
    if (old.isOld && ids.length > order.length) tell(`note: ${ids.filter((id) => !order.includes(id)).join(', ')} ${ids.length - order.length > 1 ? 'were' : 'was'} not in the old index.js, so no tab lists ${ids.length - order.length > 1 ? 'them' : 'it'} (npm run status names them)`);
  } else {   // a map already: a filter or section it does not know yet joins it from its own file
    for (const n of filterNames) if (typeof map.filters?.[n] !== 'string' && (configPlaces[n] ?? headerPlace(n))) { map.filters = { ...(map.filters ?? {}), [n]: configPlaces[n] ?? headerPlace(n) }; made = true; tell(`convert: page-map.json: filter ${n} placed at ${map.filters[n]} from its header`); }
    const listed = new Set((map.tabs ?? []).flatMap((t) => flatIds(t.sections)));
    for (const id of ids) {
      const t = (map.tabs ?? []).find((x) => x.id === metaTab(id));
      if (t && !listed.has(id)) { (t.sections ??= []).push(id); listed.add(id); made = true; tell(`convert: page-map.json: ${id} listed on tab ${t.id} from its meta`); }
    }
  }
  // a frame that still holds its masthead: split into the shell's files and the masthead's
  const split = splitFrame(ROOT);
  if (split) { made = true; tell(`convert: the frame held its masthead (${split.masthead}): split into ${split.files.join(', ')}; the old file is frame.html.old.txt`); }
  for (const [key, file] of [['theme', THEME_FILE()], ['frame', FRAME_FILE()], ['masthead', MASTHEAD_FILE()]]) {   // the files the map names
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (fs.existsSync(file) && map[key] !== rel) { map[key] = rel; made = true; }
  }
  if (made) writeMap(map);
  // the leftovers leave their files
  for (const id of ids) {
    const f = path.join(SECTIONS, `${id}.jsx`);
    const r = stripMetaTab(fs.readFileSync(f, 'utf8'));
    if (r.tab !== null) { fs.writeFileSync(f, r.src); tell(`convert: Src/Sections/${id}.jsx: tab "${r.tab}" removed from meta (the tab is in page-map.json)`); }
  }
  for (const n of filterNames) {
    const f = path.join(fdir, `${n}.filter.jsx`);
    const t = fs.readFileSync(f, 'utf8');
    const u = t.replace(/^const\s+place\s*=.*\r?\n/m, '');
    if (u !== t) { fs.writeFileSync(f, u); tell(`convert: Src/Filters/${n}.filter.jsx: place removed from its header (the place is in page-map.json)`); }
  }
  if (fs.existsSync(indexFile) && readOldIndex(fs.readFileSync(indexFile, 'utf8')).isOld) tell('MANUAL: Src/Sections/index.js is still the old list: run node <skill>/starter/Tools/convert.mjs <this dashboard folder>, which puts the machinery that reads page-map.json in its place');
  fs.rmSync(oldIndexFile, { force: true });
  if (made) pageChanged = true;
}
pageMapStep();

// ---- the sections
const files = fs.readdirSync(SECTIONS).filter((f) => /^s\d+_[a-z0-9_]+\.jsx$/.test(f));
const old = files.filter((f) => oldForm(fs.readFileSync(path.join(SECTIONS, f), 'utf8')));
const oldTexts = files.filter((f) => oldText(fs.readFileSync(path.join(SECTIONS, f), 'utf8')));
if (!old.length && !oldTexts.length) {
  console.log(`convert: ${pageChanged ? 'the page converted; ' : ''}no old-form section${pageChanged ? '. Next: npm run check, then npm run shot -- <tab>' : '; nothing to do'}`);
  process.exit(0);
}

// every section's rows with the filters at All (Analysis/check.py)
const r = spawnSync(pythonCommand(), [path.join('Analysis', 'check.py')], { cwd: ROOT, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
let cards = {};
try {
  cards = JSON.parse(r.stdout).cards ?? {};
} catch {
  console.log(`convert: could not work out the sections' rows: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' | ')}`);
  process.exit(1);
}

/** The end of the statement starting at i: the first ; (or the closing brace of a function) at depth 0, strings skipped. */
function statementEnd(s, i, fn = false) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'") { for (k++; k < s.length && s[k] !== c; k++) if (s[k] === '\\') k++; continue; }
    if (c === '`') {
      for (k++; k < s.length && s[k] !== '`'; k++) {
        if (s[k] === '\\') k++;
        else if (s[k] === '$' && s[k + 1] === '{') { const e = statementEnd(s, k + 2, true); k = e - 1; }
      }
      continue;
    }
    if (c === '/' && s[k + 1] === '/') { while (k < s.length && s[k] !== '\n') k++; continue; }
    if (c === '/' && s[k + 1] === '*') { k = s.indexOf('*/', k + 2) + 1; continue; }
    if ('{[('.includes(c)) depth++;
    else if ('}])'.includes(c)) {
      depth--;
      if (fn && depth < 0) return k + 1;
      if (fn && depth === 0 && c === '}' && s.slice(i, k).includes('function')) return k + 1;
    } else if (c === ';' && depth === 0 && !fn) return k + 1;
  }
  return s.length;
}
/** The text with the statement that starts with `re` (at a line start) cut out, and that statement's text. */
function cut(src, re, fn = false) {
  const m = new RegExp(`^${re}`, 'm').exec(src);
  if (!m) return [src, null];
  const end = statementEnd(src, m.index, fn);
  const stmt = src.slice(m.index, end);
  return [src.slice(0, m.index) + src.slice(end).replace(/^[ \t]*\r?\n/, ''), stmt];
}
const literal = (stmt) => {
  if (!stmt) return null;
  try { return new Function(`return (${stmt.replace(/^[^=]*=\s*/, '').replace(/;\s*$/, '')});`)(); } catch { return null; }   // eslint-disable-line no-new-func
};
const out0 = (id) => { try { return LIB.copyOf(LIB.get(id)).script ?? ''; } catch { return ''; } };   // the item's own script, or ''
const asList = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
// an old format name as a visual script's spec
const SPEC = { $short: '$short', short: 'short', comma: ',', ',': ',', $comma: '$,', '$,': '$,', $: '$,', $cents: '$cents', pct: '{v}%', month: 'month' };
const specOf = (f) => (f === undefined || f === null ? undefined : SPEC[f] ?? (/^\.\d%$/.test(f) ? f : /\{(value|c)(:\w+)?\}/.test(f) ? f.replace(/\{(value|c)(:\w+)?\}/g, '{v}') : undefined));

/** A stub visual: a plain chart (bars or lines) or a plain table over the old wiring's columns, with a MANUAL line. */
function stub(sid, why, cols, chartType, fmt) {
  const label = cols.label?.[0] ?? cols[Object.keys(cols).find((k) => k !== 'value')]?.[0] ?? null;
  const value = cols.value ?? Object.entries(cols).filter(([k]) => k !== 'label').flatMap(([, v]) => v).slice(0, 4);
  const head = `// own: a stub made by npm run convert. Edit freely.
// MANUAL: ${why}; the old visual is in ${sid}.visual.old.txt: redo it here, then delete this line
const file   = ${JSON.stringify(sid)};
const label  = ${JSON.stringify(label)};
const value  = ${JSON.stringify(value)};
const format = ${JSON.stringify(fmt ?? ',')};
`;
  if (!chartType) {
    return `${head}
export default (rows, h) => h.html\`
<div class="lib-panel">
<table class="lib-table">
<thead><tr>\${label ? h.html\`<th class="left">\${h.title(label)}</th>\` : ""}\${value.map(c => h.html\`<th>\${h.title(c)}</th>\`)}</tr></thead>
<tbody>\${rows.map(r => h.html\`<tr>\${label ? h.html\`<td class="left">\${r[label]}</td>\` : ""}\${value.map(c => h.html\`<td>\${h.format(r[c], format)}</td>\`)}</tr>\`)}</tbody>
</table>
</div>\`;
`;
  }
  return `${head}
export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  series: value.map(c => ({
    type: ${JSON.stringify(chartType)}, name: h.title(c),${chartType === 'line' ? ' showSymbol: false,' : ' barMaxWidth: 64,'}
    data: rows.map(r => r[c]),
  })),
});
`;
}

let done = 0;
for (const f of old) {
  const sid = f.replace(/\.jsx$/, '');
  const file = path.join(SECTIONS, f);
  const visualFile = path.join(SECTIONS, `${sid}.visual.js`);
  const oldFile = path.join(SECTIONS, `${sid}.visual.old.txt`);
  if (fs.existsSync(visualFile)) {
    console.log(`convert: ${sid}: ${sid}.visual.js already exists; left as it is`);
    continue;
  }
  const before = fs.readFileSync(file, 'utf8');
  const eol = before.includes('\r\n') ? '\r\n' : '\n';
  let src = before.replace(/\r\n/g, '\n');
  // the visual <Item>: the one with chart=, draw= or a plain (non-export) html block
  const tag = /<Item\b[^>]*\b(chart|draw)=\{[^>]*\/>|<Item\b(?=[^>]*\bhtml=\{html\})(?=[^>]*\buse="(?!LY-)[A-Z]{2}-\d\d")[^>]*\/>/.exec(src)?.[0] ?? null;
  const use = (tag && /\buse="([A-Z]{2}-\d\d|own-\w+)"/.exec(tag)?.[1]) ?? /\buse:\s*'([A-Z]{2}-\d\d)'/.exec(src)?.[1] ?? null;
  let slotsStmt; let namesStmt; let formatStmt; let chartStmt; let htmlStmt; let templateStmt; let scriptsStmt; let drawStmt;
  [src, slotsStmt] = cut(src, 'export\\s+const\\s+slots\\s*=');
  [src, namesStmt] = cut(src, 'export\\s+const\\s+names\\s*=');
  [src, formatStmt] = cut(src, 'export\\s+const\\s+format\\s*=');
  [src, chartStmt] = cut(src, '(?:export\\s+)?const\\s+chart\\s*=');
  [src, htmlStmt] = cut(src, 'const\\s+html\\s*=\\s*`');
  [src, templateStmt] = cut(src, '(?:export\\s+)?const\\s+template\\s*=');
  [src, scriptsStmt] = cut(src, 'const\\s+scripts\\s*=');
  [src, drawStmt] = cut(src, 'function\\s+draw\\s*\\(', true);
  src = src.replace(/^\/\/ The data draw gets:[^\n]*\n(\/\/[^\n]*\n)*/m, '').replace(/^\/\/ Its drawing library[^\n]*\n/m, '');
  const slots = literal(slotsStmt) ?? {};
  const format = literal(formatStmt) ?? {};
  const chart = literal(chartStmt);
  const card = cards[sid] ?? {};
  const rows = Array.isArray(card.rowsData) ? card.rowsData : [];
  const rowCols = [...new Set(rows.slice(0, 200).flatMap((x) => (x && typeof x === 'object' ? Object.keys(x) : [])))];
  const named = new Set(Object.values(slots).flatMap(asList).filter((c) => typeof c === 'string' && c !== '*'));
  const notes = [];
  const cols = {};
  for (const [k, v] of Object.entries(slots)) {
    if (v === null) continue;
    const cs = asList(v).flatMap((c) => (c === '*' ? rowCols.filter((x) => !named.has(x) && rows.some((row) => typeof row?.[x] === 'number')) : [String(c)]))
      .filter((c) => !/^-?\d+(\.\d+)?([\s;,|]+-?\d+(\.\d+)?)*$/.test(c));
    if (asList(v).some((c) => /^-?\d+(\.\d+)?$/.test(String(c)))) notes.push(`slot ${k}: a number is no column; a figure is a column of the rows (its first value): add it in Python`);
    if (cs.length) cols[k] = [...new Set(cs)];
  }
  const formats = {};
  for (const [k, cs] of Object.entries(cols)) {
    const spec = specOf(format[cs[0]] ?? format['*']);
    if (spec !== undefined) formats[k] = spec;
  }
  // an old format the script has no const for (a month label): said, for the author to apply in the script
  for (const [k, cs] of Object.entries(cols)) {
    const f = format[cs[0]];
    if (f && k !== 'value' && specOf(f) && !(out0(use)?.includes(`const ${k.replace(/-/g, '_')}_format`))) notes.push(`its old format ${cs[0]}: '${f}' has no const in the script; apply it there if wanted (h.format(r[${k.replace(/-/g, '_')}], "${specOf(f)}"))`);
  }
  const chartType = chart ? ([].concat(chart.series ?? [])[0]?.type === 'line' ? 'line' : 'bar') : drawStmt ? 'bar' : null;
  let text = null;
  let why = null;
  let out = null;
  let it = null;
  if (!use || !/^[A-Z]{2}-\d\d$/.test(use)) why = 'no library id recorded for this visual';
  else {
    try { LIB.get(use); it = itemJs(lib, [use, '--json'])[0]; } catch { it = null; }
    if (!it) why = `${use} is not in the library`;
    else if (it.script === undefined) why = `${use} ${it.name} has no visual script in the library yet`;
  }
  if (!why) {
    try {
      out = LIB.scriptOf(LIB.get(use), { file: sid, rows: rows.length ? rows : null, cols: Object.fromEntries(Object.entries(cols).map(([k, v]) => [k.replace(/-/g, '_'), v])), formats });
      text = out.script;
      if (!/^CT-/.test(use)) text = text.replace(/(<div class="lib-panelhead">\s*<div>)\s*<h2>[\s\S]*?<\/h2>/, '$1');   // the section's title is the heading
    } catch (e) {
      why = `its wiring does not fit ${use} now (${e.message})`;
    }
  }
  if (why) text = stub(sid, why, cols, chartType, formats.value ?? formats[Object.keys(formats)[0]]);
  // the new section file: the script imported, the visual <Item> given it; the item's own js stays (as js)
  src = src.replace(/^const\s+script\s*=\s*`/m, 'const js = `');
  if (tag) {
    const props = tag.replace(/\s+slots=\{\{\}\}/g, '').replace(/\s+(chart|html|draw|template|scripts|slots|names|format)=\{[^{}]*\}/g, '').replace(/\bscript=\{script\}/, 'js={js}')
      .replace(/^<Item\b/, '<Item script={visual}');
    src = src.replace(tag, props);
  }
  src = src.replace(/(<Item\b[^>]*?)\s+slots=\{\{\}\}/g, '$1');
  src = src.replace(/^(import Item from '\.\.\/Components\/Item\.jsx';)$/m, `$1\nimport visual from './${sid}.visual.js?raw';`);
  src = src.replace(/^\/\/ Which column fills which slot of the item[^\n]*\n/m, '');
  const top = /^(\/\/[^\n]*\n)+/.exec(src);   // the file's opening comment: its first line, the visual's file, the recipe line
  if (top) {
    const ls = top[0].split('\n').filter(Boolean);
    const keep = [ls[0].replace(/, (copied from the design library|a blank item)\. Change anything in this file\./, '.'), `// Its visual is ./${sid}.visual.js: edit it freely (converted by npm run convert).`, ...ls.filter((l) => /^\/\/ Shaping/.test(l))];
    src = `${keep.join('\n')}\n${src.slice(top[0].length)}`;
  }
  src = src.replace(/\n{3,}/g, '\n\n');
  fs.writeFileSync(oldFile, before);
  fs.writeFileSync(visualFile, text);
  fs.writeFileSync(file, src.replace(/\n/g, eol));
  done += 1;
  console.log(`convert: ${sid}: Src/Sections/${sid}.visual.js (${why ? 'a stub' : use}); the old file is ${sid}.visual.old.txt`);
  if (why) console.log(`MANUAL: ${sid}.visual.js: ${why}; redo the old visual by hand, then delete the MANUAL line`);
  for (const m of out?.manual ?? []) console.log(`MANUAL: ${sid}.visual.js: ${m}`);
  for (const i of out?.info ?? []) console.log(`info: ${sid}.visual.js: ${i}`);
  for (const n of [...notes, ...(out?.notes ?? [])]) console.log(`note: ${sid}.visual.js: ${n}`);
  if (literal(namesStmt) && Object.keys(literal(namesStmt)).length) console.log(`note: ${sid}.visual.js: its old column words (${Object.entries(literal(namesStmt)).map(([k, v]) => `${k}: ${v}`).join(', ')}) are in the .old.txt; the script shows h.title(<column>) until you write them in`);
}
// ---- text sections (LY-10 to LY-14, LY-15's note): the JS template with words.js helpers -> a visual script reading
// one row of figures. Each figure the template printed (w.compact(m.figure) ...) becomes a figure const naming that
// metric; the analytic returns its metrics as that one row; the written sentences go to .visual.old.txt (MANUAL).
const WORD_SPEC = { compact: '$short', money: '$,', cents: '$cents', number: ',', people: ',', int: ',', short: 'short', rate: '.1%', pct: '.1%', signed: '+.1%', pts: '{v.1} points', ptsShort: '{v.1} pts' };
/** The analytic of a section, its `return {"data": {"rows": []}, "metrics": {...}}` made `m = {...}; return {"data": {"rows": [m]}, "metrics": m}`. */
function patchAnalytic(sid) {
  const dir = path.join(ROOT, 'Analysis');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.py'))) {
    const file = path.join(dir, f);
    const raw = fs.readFileSync(file, 'utf8');
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const py = raw.replace(/\r\n/g, '\n');
    const at = py.search(new RegExp(`@section\\(\\s*["']${sid}["']`));
    if (at < 0) continue;
    const next = py.slice(at + 1).search(/\n@(section|card)\(/);
    const end = next < 0 ? py.length : at + 1 + next;
    const body = py.slice(at, end);
    const ret = /\n([ \t]+)return\s*\{\s*"data"\s*:\s*\{\s*"rows"\s*:\s*\[\s*\]\s*\}\s*,\s*"metrics"\s*:\s*\{/.exec(body);
    if (!ret) return `Analysis/${f}: its return is not the stub's form; return the metrics as one row too: "data": {"rows": [m]}`;
    const open = ret.index + ret[0].length - 1;   // the metrics dict's "{"
    let depth = 0;
    let k = open;
    for (; k < body.length; k++) {
      const c = body[k];
      if (c === '"' || c === "'") { for (k++; k < body.length && body[k] !== c; k++) if (body[k] === '\\') k++; continue; }
      if (c === '#') { while (k < body.length && body[k] !== '\n') k++; continue; }
      if (c === '{') depth++;
      else if (c === '}' && --depth === 0) break;
    }
    const close = /^\s*,?\s*\}/.exec(body.slice(k + 1));
    if (!close) return `Analysis/${f}: its return could not be read; return the metrics as one row too: "data": {"rows": [m]}`;
    const ind = ret[1];
    // the dict moves out of the return: its lines lose the extra indent, its closing brace lines up with "m ="
    const dl = body.slice(open, k + 1).split('\n');
    const lead = Math.min(...dl.slice(1).filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)[0].length));
    const shift = dl.length > 1 && Number.isFinite(lead) ? Math.max(0, lead - ind.length) : 0;
    const dict = [dl[0], ...dl.slice(1).map((l) => l.slice(Math.min(shift, /^[ \t]*/.exec(l)[0].length)))].join('\n');
    const fixed = `${body.slice(0, ret.index)}\n${ind}m = ${dict}\n${ind}return {"data": {"rows": [m]}, "metrics": m}${body.slice(k + 1 + close[0].length)}`;
    fs.writeFileSync(file, (py.slice(0, at) + fixed + py.slice(end)).replace(/\n/g, eol));
    return null;
  }
  return `its analytic was not found in Analysis/; return its figures as one row: "data": {"rows": [m]}`;
}
const figureSlots = (it) => (it?.data ?? []).filter((s) => s.kind === 'figure' || s.count === 'figure').map((s) => s.name.replace(/-/g, '_'));
let texts = 0;
for (const f of oldTexts) {
  const sid = f.replace(/\.jsx$/, '');
  const file = path.join(SECTIONS, f);
  const before = fs.readFileSync(file, 'utf8');
  const eol = before.includes('\r\n') ? '\r\n' : '\n';
  let src = before.replace(/\r\n/g, '\n');
  const use = /\buse:\s*'(LY-\d\d)'/.exec(src)?.[1] ?? null;
  const note = use === 'LY-15';
  const visualName = `${sid}.visual${note ? '-2' : ''}.js`;
  const visualFile = path.join(SECTIONS, visualName);
  const oldFile = visualFile.replace(/\.js$/, '.old.txt');
  if (fs.existsSync(visualFile)) { console.log(`convert: ${sid}: ${visualName} already exists; left as it is`); continue; }
  let htmlStmt;
  [src, htmlStmt] = cut(src, 'export\\s+const\\s+html\\s*=');
  // the figures the old words printed, in order: w.<fn>(m.<metric>)
  const printed = [];
  for (const m of `${/const head = [\s\S]*?;\n/.exec(src)?.[0] ?? ''}${htmlStmt ?? ''}`.matchAll(/w\.(\w+)\(\s*m\.(\w+)/g)) {
    if (m[1] === 'esc' || m[1] === 'plain') continue;
    if (!printed.some((p) => p.metric === m[2])) printed.push({ fn: m[1], metric: m[2] });
  }
  const card = cards[sid] ?? {};
  const metrics = card.metrics ?? {};
  let it = null;
  try { it = use ? itemJs(lib, [use, '--json'])[0] : null; } catch { it = null; }
  const box = note ? (it?.visuals ?? []).find((v) => v.spot !== 'chart') : null;
  const slots = figureSlots(it);
  const colArgs = [];
  const fmtArgs = [];
  printed.forEach((p, i) => {
    const slot = slots[i];
    if (!slot) return;
    colArgs.push('--col', `${slot}=${p.metric}`);
    if (WORD_SPEC[p.fn]) fmtArgs.push('--format', `${slot === 'figure' ? 'format' : slot}=${WORD_SPEC[p.fn]}`);   // the first figure's const is "format"
  });
  let text = null;
  let out = null;
  let why = null;
  if (!it) why = `${use ?? 'its item'} is not in the library`;
  else if (note ? !box : it.script === undefined) why = `${use} ${it.name} has no ${note ? 'note box' : 'visual script'} in the library yet`;
  if (!why) {
    const tmp = path.join(ROOT, 'Data', `.rows-${sid}.json`);
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(note ? (card.rowsData ?? []) : [metrics]));
    const args = ['script', use, ...(note ? ['--spot', box.spot] : []), '--file', sid, '--data', tmp, ...(note ? [] : [...colArgs, ...fmtArgs]), '--json'];
    const rr = spawnSync(process.execPath, [path.join('support', 'item.js'), ...args], { cwd: lib, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    fs.rmSync(tmp, { force: true });
    try { out = JSON.parse(rr.stdout); text = out.script; } catch { why = `the library could not fill its script (${(rr.stderr || rr.stdout || '').trim().split('\n').slice(-1)[0]})`; }
  }
  if (why) {   // a stub: the figures as tiles, to rewrite as sentences
    const consts = printed.map((p, i) => `const ${i ? `figure_${i + 1}` : 'figure'} = ${JSON.stringify(note ? null : p.metric)};`);
    const fmts = printed.map((p, i) => `const ${i ? `figure_${i + 1}_format` : 'format'} = ${JSON.stringify(WORD_SPEC[p.fn] ?? ',')};`);
    text = `// own: a stub made by npm run convert. Edit freely.
// MANUAL: ${why}; the old words are in ${path.basename(oldFile)}: write its sentences here from the figures, then delete this line
const file = ${JSON.stringify(sid)};
${consts.join('\n')}
${fmts.join('\n')}

export default (rows, h) => h.html\`
<div class="lib-cards">\${[${printed.map((p, i) => `[${i ? `figure_${i + 1}` : 'figure'}, ${i ? `figure_${i + 1}_format` : 'format'}]`).join(', ')}].filter(([c]) => c).map(([c, f]) => h.html\`
  <div class="lib-card"><div class="lib-lab">\${h.title(c)}</div><div class="lib-big">\${h.format(h.first(rows, c), f)}</div></div>\`)}
</div>\`;
`;
  } else {
    const ls = text.split('\n');
    const at = ls.findIndex((l, i) => i > 0 && !l.startsWith('//'));
    ls.splice(at < 0 ? 2 : at, 0, `// MANUAL: the sentences are the library's sample wording: rewrite them from the old words in ${path.basename(oldFile)}, then delete this line`);
    text = ls.join('\n');
  }
  if (note) {   // LY-15's note reads the section's rows: its figures are columns the rows carry (meta figures)
    src = src.replace(/<Item\b(?=[^>]*\bhtml=\{html\})[^>]*\/>/, `<Item use="LY-15" script={noteVisual} file="${visualName}" rows={data.rows} metrics={metrics} />`);
    src = src.replace(/^(import visual from '[^']+';)$/m, `$1\nimport noteVisual from './${visualName}?raw';`);
  } else {
    src = src.replace(/<Item\b(?=[^>]*\bhtml=\{html\})[^>]*\/>/, (tag) => tag.replace(/\s+html=\{html\}/, ' script={visual}').replace(/\s+slots=\{\{\}\}/, '').replace(/\brows=\{\[\]\}/, 'rows={data.rows}'));
    src = src.replace(/^(import Item from '\.\.\/Components\/Item\.jsx';)$/m, `$1\nimport visual from './${visualName}?raw';`);
  }
  src = src.replace(/^\/\/ The item's block, its figure spots filled from the metrics at every filter change\.\n/m, '');
  const top = /^(\/\/[^\n]*\n)+/.exec(src);
  if (top) src = `${top[0].split('\n')[0].replace(/\. Change anything in this file\./, '.')}\n// Its words are ./${visualName}, a visual script reading one row of figures (converted by npm run convert).\n${src.slice(top[0].length)}`;
  src = src.replace(/\n{3,}/g, '\n\n');
  const py = note ? null : patchAnalytic(sid);
  fs.writeFileSync(oldFile, before);
  fs.writeFileSync(visualFile, text);
  fs.writeFileSync(file, src.replace(/\n/g, eol));
  texts += 1;
  console.log(`convert: ${sid}: Src/Sections/${visualName} (${why ? 'a stub' : `${use}${note ? ' note' : ''}`}, figures ${printed.map((p, i) => `${slots[i] ?? `figure_${i + 1}`}=${p.metric}`).join(', ') || 'none'}); the old file is ${path.basename(oldFile)}`);
  console.log(`MANUAL: ${visualName}: ${why ? `${why}; write the sentences` : 'rewrite the sentences'} from the old words in ${path.basename(oldFile)}, then delete it`);
  if (py) console.log(`MANUAL: ${sid}: ${py}`);
  if (note) console.log(`MANUAL: ${visualName}: its figures are columns of the section's rows (the same on every row): add them in meta figures or the analytic, then name them in the script`);
  if (printed.length > slots.length && !why) console.log(`note: ${visualName}: ${use} has ${slots.length} figure slot(s); the old words printed ${printed.length} (${printed.slice(slots.length).map((p) => p.metric).join(', ')} left out: add consts for them)`);
  for (const m of out?.manual ?? []) console.log(`MANUAL: ${visualName}: ${m}`);
  for (const i of out?.info ?? []) console.log(`info: ${visualName}: ${i}`);
  for (const n of out?.notes ?? []) console.log(`note: ${visualName}: ${n}`);
}

console.log(`convert: ${done} visual section(s) and ${texts} text section(s) converted. Next: npm run check; redo any hand edits from each .visual.old.txt in its .visual.js, then delete the .old.txt`);
