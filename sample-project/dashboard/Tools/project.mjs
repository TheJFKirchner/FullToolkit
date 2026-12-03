// Shared by check.mjs, status.mjs and export.mjs: load the project and validate it.
//   JSX side:      Src/Sections/index.js (reads page-map.json) via Tools/registry.mjs (Vite SSR in its own process): section meta, notes, tabs
//   Analysis side: python Analysis/check.py: the analytics (filters, tables), their metrics with every
//                  filter at "All", filter values in the data, slow parameters, the manifest
//   commentary.json (optional): its items, so sections can be checked against their commentary ids
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as format from '../Src/Lib/format.js';
import { SAMPLE_WORDS } from '../Src/Lib/fill.js';
import { metaRow } from '../Src/Lib/dates.js';
import { ROOT, pythonCommand, readJsonFile } from './py.mjs';
import { runtimeCore, themeTokens as visualTheme } from './library.mjs';
import { TYPES, TYPE_CONTROLS, controlOf, typeOf, validValue, startValue } from '../Src/Filters/kinds.js';
import { FRAME_FILE, MASTHEAD_FILE, PLACES, frameText, readFilters, readTheme } from './headers.mjs';
import { FRAME_PLACES, fillPlaces, mastheadValues, placeNames } from '../Src/Lib/places.js';
import { readMap, stripMetaTab } from './pagemap.mjs';
import { flatIds, splitEntry } from '../Src/Lib/rows.js';

export { ROOT };
export const PYTHON = pythonCommand();
export const ALL = 'All';
export const LIBRARIES = ['echarts', 'none']; // the recommended ones; others are allowed
const ID = /^s(\d+)_[a-z0-9_]+$/;
// Report-only overrides: parts a report may hide; combination limits (sizes are enforced by precompute/export).
export const REPORT_PARTS = ['footer', 'source', 'notes', 'commentary', 'filters'];
export const MAX_COMBINATIONS = 500;
export const HARD_MAX_COMBINATIONS = 2000;
const REPORT_KEYS = ['title', 'audience', 'script', 'output', 'sections', 'tabs', 'reportTabs', 'parameters', 'filters', 'combinations',
  'maxCombinations', 'notes', 'theme', 'themeOverrides', 'hide', 'notice', 'inspect'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const FONT = /^[\w\s,'"().-]{1,160}$/;
const V1_META = ['data', 'metrics', 'filters'];

export const readJson = (p) => readJsonFile(path.join(ROOT, p));
export const todayIso = () => new Date().toLocaleDateString('en-CA');
export const daysBetween = (a, b) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86_400_000);

/** Run a Python script from the project root; -> { code, stdout, stderr }. */
export function python(args, opts = {}) {
  const r = spawnSync(PYTHON, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, ...opts });
  if (r.error) return { code: 127, stdout: '', stderr: `could not run ${PYTHON}: ${r.error.message}` };
  return { code: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

/** python Analysis/check.py -> { cards (one per analytic), modules, filters, parameters, manifest } or { error }. */
export function analysisCheck(cards, { describe = false } = {}) {
  const r = python([path.join('Analysis', 'check.py'), ...(cards ? ['--cards', cards.join(',')] : []), ...(describe ? ['--describe'] : [])]);
  try {
    return JSON.parse(r.stdout);
  } catch {
    return { error: `python Analysis/check.py failed (exit ${r.code}): ${(r.stderr || r.stdout).trim().split('\n').slice(-6).join(' | ')}` };
  }
}

/** commentary.json items, or [] (no file). A broken file -> { error }. */
export function readCommentary() {
  const f = path.join(ROOT, 'commentary.json');
  if (!fs.existsSync(f)) return [];
  try {
    const raw = readJsonFile(f);
    return Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : { error: 'must be a list of items' };
  } catch (e) {
    return { error: e.message };
  }
}

/**
 * Everything check/status/export need:
 * { registry, tabs, map (page-map.json), format, commentaryItems, config, themes, analysis, manifest, cards, parameters, FILTERS, ALL, filterOptions(name) }
 *   analysis = check.py output; cards = analysis.cards ({id: {filters, tables, metrics, error}});
 *   FILTERS = the fast filters, one per Src/Filters/<name>.filter.jsx ({name: {label, column, place, options}}, options from the data).
 */
export async function loadProject({ analysis: runAnalysis = true, describe = false } = {}) {
  const analysis = runAnalysis ? analysisCheck(null, { describe }) : { cards: {}, modules: {}, filters: {}, parameters: {}, manifest: null };
  // each section's words (headline, note, text item) are worked out from its metrics with every filter at All
  const metricsFile = path.join(os.tmpdir(), `dashboard-metrics-${process.pid}.json`);
  fs.writeFileSync(metricsFile, JSON.stringify(Object.fromEntries(Object.entries(analysis.cards ?? {}).filter(([, c]) => !c.error && c.metrics).map(([id, c]) => [id, c.metrics]))));
  // the registry is loaded in its own process (Tools/registry.mjs), so this one never starts Vite in dev mode
  const r = spawnSync(process.execPath, [path.join(ROOT, 'Tools', 'registry.mjs'), '--metrics', metricsFile], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  fs.rmSync(metricsFile, { force: true });
  let registryModule;
  try {
    registryModule = JSON.parse((r.stdout ?? '').trim().split('\n').at(-1));
  } catch {
    throw new Error(((r.stderr || r.stdout || '').trim().split('\n').slice(-4).join(' | ')) || 'Tools/registry.mjs printed nothing');
  }
  if (registryModule.error) throw new Error(registryModule.error);
  registryModule.default = registryModule.sections;
  const config = readJson('dashboard.config.json');
  const theme = readTheme(ROOT);
  const themes = theme?.id ? [theme.id] : [];
  const manifestFile = path.join(ROOT, 'Data', 'Current', 'manifest.json');
  const manifest = analysis.manifest ?? (fs.existsSync(manifestFile) ? readJsonFile(manifestFile) : null);
  const files = readFilters(ROOT);   // Src/Filters/<name>.filter.jsx: the filters that exist are the files present
  const FILTERS = Object.fromEntries(
    Object.entries(files).map(([k, f]) => [k, { label: f.spec.label ?? k, column: f.spec.column ?? k, tab: f.spec.tab ?? null, section: f.spec.section ?? null,
      options: analysis.filters?.[k] ?? [ALL], type: typeOf(f.spec), control: controlOf(f.spec), spec: f.spec, place: f.place, file: f.file,
      problems: f.problems, headerPlace: f.headerPlace, range: analysis.ranges?.[k] ?? null }]),
  );
  return {
    registry: registryModule.default,
    tabs: registryModule.tabs ?? [],
    map: readMap(ROOT).map,
    format,
    commentaryItems: readCommentary(),
    config,
    theme,
    themes,
    analysis,
    manifest,
    cards: analysis.cards ?? {},
    parameters: analysis.parameters ?? {},
    FILTERS,
    ALL,
    filterOptions: (name) => FILTERS[name]?.options ?? [ALL],
  };
}

export const sectionPath = (id, ext = 'jsx') => path.join(ROOT, 'Src', 'Sections', `${id}.${ext}`);
/** A section's note: its `export const note` (trimmed), or null. */
export const sectionNote = (mod) => (typeof mod?.note === 'string' && mod.note.trim() ? mod.note.trim() : null);
const isNull = (v) => v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));

/** Text and axis limits each library item shows as sample, so a copy still holding them can be flagged:
 *  { id: { texts: [...], limits: [[min, max]] } }. Empty when the library (config "library") is not there. */
function librarySamples(ids, config) {
  const lib = config.library ? path.resolve(ROOT, config.library) : null;
  const want = [...new Set(ids)].filter((i) => /^(CT|TB|HC|LY)-\d\d$/.test(i ?? ''));
  if (!lib || !want.length || !fs.existsSync(path.join(lib, 'support', 'item.js'))) return {};
  const r = spawnSync(process.execPath, [path.join('support', 'item.js'), ...want, '--json'], { cwd: lib, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let items = [];
  try {
    items = JSON.parse(r.stdout);
  } catch {
    return {};
  }
  const out = {};
  for (const it of items) {
    const texts = [];
    const limits = [];
    const html = String(it.html ?? '');
    const json = /<script type="application\/json">([\s\S]*?)<\/script>/.exec(html)?.[1];
    if (json) {
      const walk = (x, key) => {
        if (Array.isArray(x)) x.forEach((v) => walk(v, key));
        else if (x && typeof x === 'object') {
          if (/Axis$/.test(key ?? '') && typeof x.min === 'number' && typeof x.max === 'number') limits.push([x.min, x.max]);
          if (/Axis$/.test(key ?? '') && typeof x.name === 'string' && x.name.length > 3) texts.push(x.name);
          if (typeof x.formatter === 'string' && !x.formatter.includes('{') && x.formatter.length > 3) texts.push(x.formatter);
          for (const [k, v] of Object.entries(x)) if (k !== 'data') walk(v, /Axis$/.test(k) ? k : key);
        }
      };
      try {
        walk(JSON.parse(json), null);
      } catch { /* not readable: no chart samples */ }
    }
    // visible text outside slots and outside the repeated rows (those are replaced at every draw)
    const stack = [];
    let skip = 0;
    for (const m of html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/gi)) {
      if (m[4] !== undefined) {
        const t = m[4].replace(/\s+/g, ' ').trim();
        // a text item's (LY) words are all sample wording; its short labels (a kicker, "In short") may stay
        if (!skip && t.length > (/^LY-/.test(it.id) ? 24 : 3) && /[a-z]{3}/i.test(t) && !stack.at(-1)?.slot) texts.push(t);
        continue;
      }
      if (/^(br|img|input|hr|meta)$/i.test(m[2]) || m[3].endsWith('/')) continue;
      if (m[1]) {
        const top = stack.pop();
        if (top?.rows) skip -= 1;
      } else {
        const e = { slot: /data-slot/.test(m[3]), rows: /data-rows/.test(m[3]) };
        if (e.rows) skip += 1;
        stack.push(e);
      }
    }
    out[it.id] = { texts: [...new Set(texts)], limits };
  }
  return out;
}

/** Old forms (chart-scripts.md 14.8): each stops check, naming npm run convert. */
const OLD_CONFIG = ['title', 'description', 'preparedBy', 'date', 'period', 'logo', 'masthead', 'shell', 'theme', 'filters'];
export function oldForms(config, root = ROOT) {
  const out = [];
  const keys = OLD_CONFIG.filter((k) => k in (config ?? {}));
  if (keys.length) out.push(`dashboard.config.json still has ${keys.map((k) => `"${k}"`).join(', ')} (the masthead's text is typed in Src/Shell/frame.html, the theme is Src/theme.css, each filter is Src/Filters/<name>.filter.jsx): npm run convert`);
  for (const f of ['masthead.jsx', 'shell.jsx']) if (fs.existsSync(path.join(root, 'Src', 'Shell', f))) out.push(`Src/Shell/${f} is the old styling-only copy (the frame is now Src/Shell/frame.html): npm run convert`);
  if (fs.existsSync(path.join(root, 'Src', 'Components', 'Masthead.jsx'))) out.push('Src/Components/Masthead.jsx is the old masthead fill (the masthead text is typed in Src/Shell/frame.html): npm run convert');
  const idx = path.join(root, 'Src', 'Sections', 'index.js');
  if (fs.existsSync(idx) && /export\s+default\s+\[/.test(fs.readFileSync(idx, 'utf8'))) out.push('Src/Sections/index.js is the old hand-edited list (the tabs and their order are in page-map.json): run the dashboard skill Tools/convert.mjs on this folder (node <skill>/starter/Tools/convert.mjs <dashboard folder>)');
  const themes = path.join(root, 'Themes');
  if (fs.existsSync(themes) && fs.readdirSync(themes).some((t) => fs.existsSync(path.join(themes, t, 'tokens.json')))) out.push('Themes/<id>/tokens.json is the old theme form (the theme is the :root block in Src/theme.css): npm run convert');
  return out;
}

/** The page's frame (the shell's files and the masthead's, as the page map names them, with the period box), the theme and the filter files. */
function frameChecks(p, errors, warnings) {
  if (!String(p.map?.title ?? '').trim()) errors.push('page-map.json: "title" is empty; type the dashboard\'s title in it');
  const html = frameText(ROOT);
  const frameName = path.relative(ROOT, FRAME_FILE(ROOT)).split(path.sep).join('/');
  const mastFile = MASTHEAD_FILE(ROOT);
  const mastName = path.relative(ROOT, mastFile).split(path.sep).join('/');
  if (!html) errors.push(`${frameName} not found: npm run shell -- SH-01 copies one from the design library (npm run convert, for a dashboard of the old form)`);
  else {
    if (!/data-shell="/.test(html)) errors.push(`${frameName}: no element with data-shell (the shell block); npm run shell -- SH-01 copies it again`);
    for (const spot of ['masthead', 'sections']) if (!new RegExp(`data-spot="${spot}"`).test(html)) errors.push(`${frameName}: no ${spot} spot (data-spot="${spot}"); the page puts ${spot === 'sections' ? 'the tabs' : 'the masthead'} there`);
    for (const name of placeNames(html)) if (!FRAME_PLACES.includes(name)) errors.push(`${frameName}: {{${name}}} is left unfilled; the frame has ${FRAME_PLACES.map((x) => `{{${x}}}`).join(', ')}`);
    let mast = null;
    if (!html.includes('{{masthead}}')) {
      errors.push(/data-masthead=|data-item="MH-/.test(html)
        ? `${frameName} still holds the masthead inside it: npm run convert splits it into frame.html and masthead.html`
        : `${frameName}: no {{masthead}} place for the masthead`);
    } else if (!fs.existsSync(mastFile)) errors.push(`${mastName} not found: npm run masthead -- MH-04 copies one from the design library (the map's "masthead" line names it)`);
    else {
      mast = fs.readFileSync(mastFile, 'utf8');
      const dir = path.dirname(mastFile);
      const boxes = fs.readdirSync(dir).filter((f) => /\.visual\.js$/.test(f)).map((f) => f.replace('.visual.js', '')).map((n) => (n === 'masthead' ? 'period' : n));
      const filled = fillPlaces(mast, mastheadValues(p.map, boxes));
      for (const name of filled.unfilled) errors.push(`${mastName}: {{${name}}} is left unfilled (${name === 'period' ? 'Src/Shell/masthead.visual.js is not there: npm run masthead -- <MH id> --col value=as_of_month writes it' : `page-map.json has no word for it${/^[a-z_]+$/.test(name) ? ` and Src/Shell/${name}.visual.js is not there` : ''}`})`);
      for (const m of filled.html.matchAll(/data-visual-file="([^"]*)"/g)) {
        const vf = m[1];
        const file = path.join(dir, vf);
        if (!vf || !fs.existsSync(file)) { errors.push(`${mastName}: its box names ${vf ? `${path.relative(ROOT, file).split(path.sep).join('/')}, which is not there` : 'no file'} (npm run masthead -- <MH id> writes it)`); continue; }
        const t = visualTools(p.config);
        if (t.error) continue;
        const text = fs.readFileSync(file, 'utf8');
        const hd = t.core.header(text);
        if (hd.file !== 'meta') {   // a section id: the box gets that section's rows (filtered like the section)
          const ids = (Array.isArray(p.map?.tabs) ? p.map.tabs : []).flatMap((t) => flatIds(t?.sections));
          if (!ids.includes(hd.file) || !fs.existsSync(path.join(ROOT, 'Src', 'Sections', `${hd.file}.jsx`))) errors.push(`check: Shell/${vf}: const file is "${hd.file}", which is not a section of page-map.json; use "meta" (the data's dates) or a section id (${ids.join(', ') || 'none yet'})`);
          continue;
        }
        const asOf = Object.values(p.manifest?.tables ?? {}).map((x) => x.as_of).filter(Boolean).sort().at(-1) ?? null;
        const row = metaRow(asOf, p.manifest?.generated_at);
        const res = t.core.run(text, { meta: [row] }, t.theme, { words: t.words });
        for (const c of res.checks) (/^column ".*" is not in |^the script failed: /.test(c) ? errors : warnings).push(`check: Shell/${vf}: ${c}`);
      }
    }
  }
  if (!p.theme) errors.push('the theme file (page-map.json "theme", Src/theme.css) not found: npm run theme -- TH-01 copies it from the design library');
  else if (p.theme.oldSeries) errors.push(`the theme file is the old form (one --series line; the library's themes now list --series-1, --series-2 ...): npm run theme -- ${p.theme.id ?? 'TH-01'} copies it again`);
  else if (!Object.keys(p.theme.vars).length) errors.push('the theme file has no :root { ... } block of tokens: npm run theme -- TH-01 copies it again');
  const lib = path.join(ROOT, 'Src', 'Controls', 'Library');
  for (const [name, f] of Object.entries(p.FILTERS)) {
    const where = `${f.file}`;
    const s = f.spec ?? {};
    for (const prob of f.problems ?? []) errors.push(`${where}: ${prob}`);
    if (s.type !== undefined && !TYPES.includes(String(s.type).toLowerCase())) errors.push(`${where}: type "${s.type}" is not one of ${TYPES.join(', ')}`);
    if (s.control !== undefined && !TYPE_CONTROLS[f.type].includes(String(s.control).toUpperCase())) warnings.push(`${where}: a copy of ${s.control}, which does not draw a ${f.type} filter (${TYPE_CONTROLS[f.type].join(' or ')})`);
    if (f.place === null || f.place === undefined) errors.push(`${where}: no place in page-map.json "filters" (add "${name}": "dashboard", "tab:<tab id>" or "section:<section id>")`);
    else if (!PLACES.test(f.place)) errors.push(`page-map.json: filter "${name}" has place "${f.place}", which is not "dashboard", "tab:<tab id>" or "section:<section id>"`);
    if (f.headerPlace !== null && f.headerPlace !== undefined) warnings.push(`${where}: its header still has const place, which is ignored (the place is in page-map.json); npm run convert removes it`);
    if (f.type !== 'period' && !s.measure && p.manifest?.tables && !p.analysis?.error && !Object.values(p.manifest.tables).some((t) => t.columns?.[f.column])) {
      warnings.push(`check: ${where}: its column "${f.column}" is in no loaded table, so it narrows nothing`);
    }
    if (f.type === 'range' && p.manifest?.tables && !p.analysis?.error) {   // a number range: its column (or measure) must give numbers
      const kinds = Object.values(p.manifest.tables).map((t) => t.columns?.[f.column]).filter(Boolean);
      if (!s.measure && kinds.length && !kinds.includes('number')) errors.push(`${where}: a range on column "${f.column}", which holds ${kinds[0]}, not numbers; a range needs a number column (or a measure)`);
      else if (kinds.length && (!f.range || f.range[0] === null || f.range[0] === undefined)) warnings.push(`${where}: its ${s.measure ? `measure "${s.measure}"` : `column "${f.column}"`} gives no numbers in the data, so the sliders have no ends`);
    }
  }
  const seen = {};
  for (const [name, f] of Object.entries(p.FILTERS)) {
    if (f.type === 'period') continue;
    const k = `${f.column}@${f.place}`;
    if (seen[k]) warnings.push(`check: Src/Filters/${seen[k]}.filter.jsx and Src/Filters/${name}.filter.jsx both filter "${f.column}" at ${f.place}; delete one`);
    else seen[k] = name;
  }
  if (!fs.existsSync(path.join(lib, 'CL-01.jsx'))) warnings.push('Src/Controls/Library/CL-01.jsx not found, so the page shows no chips for the filters in force; npm run controls copies it');
  if (Object.keys(p.parameters ?? {}).length && !fs.existsSync(path.join(lib, 'CL-05.jsx'))) warnings.push('Src/Controls/Library/CL-05.jsx not found, so slow filters show as plain lists; npm run controls copies it');
}

/**
 * Dependent filters, as Analysis/Shared/cascade.py works them out from the config and the data (check.py "cascade"):
 * -> { names: [filters that take part], narrowing: {filter: [filters whose values narrow its list]},
 *      within: {child: parent}, problems: {child: why its "within" is ignored} }
 */
export function dependentFilters(p) {
  const c = p.analysis?.cascade ?? {};
  return { names: c.names ?? [], narrowing: c.narrowing ?? {}, within: c.within ?? {}, problems: c.problems ?? {} };
}

// ---- the reading checks (warnings): a title that is a finding with bullets beside it, a summary first, few bars and lines
export const SUMMARIES = ['LY-10', 'LY-11', 'LY-12'];
export const MAX_BARS = 20;
export const MAX_LINES = 8;
/** A section that shows a chart, a table or cards (not a text item; LY-15 carries its own words beside its chart). */
const isVisual = (meta) => Boolean(meta?.use) && !/^LY-/.test(meta.use);
const visualWord = (meta) => (/^TB-|own-html/.test(meta.use) ? 'table' : /^HC-/.test(meta.use) ? 'set of cards' : 'chart');
/** The bullets in a note's markdown ("- ", "* " or "1. " lines). */
export const bulletCount = (md) => String(md ?? '').split('\n').filter((l) => /^\s*([-*]|\d+\.)\s+\S/.test(l)).length;
/** How many bars and lines a chart option draws: every point of its bar series, one per line series. */
export function drawnCount(option) {
  const out = { bars: 0, lines: 0, why: '' };
  const series = [].concat(option?.series ?? []).filter((s) => s && typeof s === 'object' && s.silent !== true && !/^_/.test(s.name ?? '') && !(s.itemStyle?.opacity === 0));
  for (const s of series) {
    if (s.type === 'bar' || s.type === 'pictorialBar') out.bars += Array.isArray(s.data) ? s.data.length : 0;
    else if (s.type === 'line') out.lines += 1;
  }
  const bars = series.filter((s) => s.type === 'bar' || s.type === 'pictorialBar');
  out.why = bars.length > 1 ? `${bars.length} bar series` : 'its rows';
  return out;
}

// ---- visual scripts (design-library/support/chart-scripts.md): the section's .visual.js, run on its rows at All
/** The visual script a section file imports (import visual from './sN_<name>.visual.js?raw'), or null. */
export const visualOf = (src) => /from\s+['"]\.\/([\w-]+\.visual(?:-\d+)?\.js)\?raw['"]/.exec(src ?? '')?.[1] ?? null;
/** An old-form text section: its words a JS template (export const html) filled with words.js helpers. */
export const oldText = (src) => /^\s*export\s+const\s+html\s*=/m.test(src ?? '') && /<Item\b[^>]*\bhtml=\{html\}/.test(src ?? '');
/** An old-form section: a chart object, an HTML block or slot wiring in the section file. */
export const oldForm = (src) => /^\s*(export\s+)?const\s+(chart|slots|template)\s*=|^\s*export\s+const\s+(slots|names|format)\s*=|^\s*const\s+html\s*=\s*`|<Item\b[^>]*\b(chart|draw)=\{|<Item\b[^>]*\bslots=\{(?!\{\})/m.test(src ?? '');
let tools = null;
function visualTools(config) {
  if (tools) return tools;
  let core = null;
  let item = null;
  try { core = runtimeCore(ROOT); } catch (e) { tools = { error: e.message }; return tools; }
  let words = SAMPLE_WORDS;
  try { if (item) words = item.sampleWords(); } catch { /* the built-in list */ }
  tools = { core, item, words, theme: visualTheme(core, ROOT) };
  return tools;
}
/** The checks on one section's visual: errors (stop check) and warnings. Returns { option } when it ran to an option. */
function visualChecks(p, mod, meta, src, card, err, warn) {
  const vf = visualOf(src);
  if (oldText(src)) {
    err('old form (its words a JS template with words.js helpers); npm run convert turns it into a visual script reading one row of figures');
    return {};
  }
  if (oldForm(src)) {
    err(`old form (a chart, html or slots in the section file); npm run convert turns it into a visual script`);
    return {};
  }
  for (const f of fs.readdirSync(path.join(ROOT, 'Src', 'Sections')).filter((x) => x.startsWith(`${meta.id}.visual`) && x.endsWith('.old.txt'))) {
    warn(`check: ${f}: the visual before conversion; redo any hand edits in ${f.replace(/\.old\.txt$/, '.js')}, then delete it`);
  }
  if (!vf) return {};
  const file = path.join(ROOT, 'Src', 'Sections', vf);
  if (!fs.existsSync(file)) {
    err(`imports ./${vf}, which is not there`);
    return {};
  }
  const t = visualTools(p.config);
  if (t.error) {
    err(t.error);
    return {};
  }
  const text = fs.readFileSync(file, 'utf8');
  const hd = t.core.header(text);
  if (hd.file !== meta.id) err(`check: ${vf}: const file is "${hd.file}"; a dashboard visual reads its section's rows: const file = "${meta.id}";`);
  const others = hd.files.filter((x) => x !== hd.file);
  if (others.length) err(`check: ${vf}: names a second source (${others.join(', ')}); a dashboard visual reads only its section's rows: add those columns to the section's rows in Python`);
  if (!card || card.error) return {};
  if (typeof card.rows === 'number' && card.rows > 10000) {
    err(`check: ${vf}: ${meta.id} has ${card.rows.toLocaleString('en-US')} rows; a visual reads a prepared table: aggregate it in Python`);
    return {};
  }
  let samples = [];
  try { if (t.item && /^[A-Z]{2}-\d{2,} /.test(hd.from ?? '')) samples = t.item.sampleTexts(t.item.get(hd.from.split(' ')[0])); } catch { samples = []; }
  const basis = typeof mod.basis === 'string' ? mod.basis : null;
  const r = t.core.run(text, { [hd.file]: card.rowsData ?? [] }, t.theme, { words: t.words, samples, basis });
  for (const c of r.checks) {
    const stop = /^column ".*" is not in |^the script failed: /.test(c);
    (stop ? err : warn)(/^warning: /.test(c) ? `warning: ${vf}: ${c.slice(9)}` : `check: ${vf}: ${c}`);   // a warning (too many series or points): information
  }
  return { option: !r.error && t.core.kindOf(r.out) === 'option' ? r.out : null };
}

/** Validate registry, section files, analytics, notes, commentary ids, config. -> { errors, warnings, cardErrors: {id: [msg]} } */
export function validateProject(p) {
  const errors = [];
  const warnings = [];
  const cardErrors = {};
  const cardError = (id, msg) => {
    errors.push(msg);
    (cardErrors[id] ??= []).push(msg);
  };
  const ids = new Set();
  const numbers = new Map();
  const a = p.analysis;
  const samples = librarySamples((p.registry ?? []).map((m) => m?.meta?.use), p.config);

  if (!p.map) {   // no page map: nothing else can be checked (the tabs, the order and the filter places are in it)
    const why = readMap(ROOT).error;
    return { errors: [why, ...oldForms(p.config)], warnings: [], cardErrors };
  }
  for (const o of oldForms(p.config)) errors.push(o);
  frameChecks(p, errors, warnings);
  const noCardsYet = Array.isArray(p.registry) && !p.registry.length;
  if (a.error) (noCardsYet && /^No data yet/.test(a.error) ? warnings : errors).push(`Analysis: ${a.error}`);
  for (const [mod, err] of Object.entries(a.modules ?? {})) if (err) errors.push(`Analysis/${mod}.py does not import, so its cards are missing: ${err}`);
  const noCards = Array.isArray(p.registry) && !p.registry.length;
  const items = p.commentaryItems;
  const commentaryIds = new Set(Array.isArray(items) ? items.map((it) => it?.id) : []);
  if (!Array.isArray(items)) warnings.push(`commentary.json: ${items.error}; no commentary will show`);
  else items.forEach((it, i) => {
    if (typeof it?.commentary === 'string') {   // a hand-written note: one string, no filters, no generated
      if (typeof it.id !== 'string' || !it.commentary.trim() || (it.source !== undefined && typeof it.source !== 'string') || it.filters !== undefined || it.generated !== undefined) {
        warnings.push(`commentary.json item ${i + 1}: a note needs "id" (text), "commentary" (one text) and "source" (text), and no "filters" or "generated"; it is skipped`);
      }
      return;
    }
    const bad = !it || typeof it.id !== 'string' || !Array.isArray(it.commentary) || (it.source !== undefined && typeof it.source !== 'string')
      || (it.filters !== undefined && (typeof it.filters !== 'object' || it.filters === null || Array.isArray(it.filters)));
    if (bad) warnings.push(`commentary.json item ${i + 1}: needs "id" (text), "commentary" (list of text), "source" (text), optional "filters" (object column: value); it is skipped`);
    else if (it.generated !== undefined && !(typeof it.generated === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(it.generated))) {
      warnings.push(`commentary.json item ${i + 1}: "generated" is the date and time the generator wrote it, as YYYY-MM-DDTHH:MM (dev mode reads it)`);
    }
  });
  // hand-written notes (commentary.json items with one string): ids unique across the file, [[C1]] tokens in the sections
  if (Array.isArray(items)) {
    const notes = items.filter((it) => it && typeof it.id === 'string' && typeof it.commentary === 'string');
    const seen = new Set();
    for (const n of notes) {
      if (seen.has(n.id)) errors.push(`commentary.json: note id ${n.id} is used twice`);
      seen.add(n.id);
      if (items.some((it) => it && it.id === n.id && typeof it.commentary !== 'string')) errors.push(`commentary.json: id ${n.id} is both a note and a generated item; ids never repeat between the two`);
      if (/\{[^{}]*\}/.test(n.commentary)) warnings.push(`commentary.json note ${n.id}: has a {...} in its words; a note holds words only (a figure goes in a {metric|format} sentence beside it)`);
    }
    const used = new Set();
    const dir = path.join(ROOT, 'Src', 'Sections');
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
      if (!/\.(jsx|js)$/.test(f)) continue;
      for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\[\[(C\d+)\]\]/g)) {
        used.add(m[1]);
        if (!seen.has(m[1])) errors.push(`Src/Sections/${f}: [[${m[1]}]] has no note in commentary.json`);
      }
    }
    for (const n of notes) if (!used.has(n.id)) warnings.push(`commentary.json note ${n.id}: no section shows it (add [[${n.id}]] to a section's note)`);
  }
  const noData = !a.error && (!p.manifest?.tables || !Object.keys(p.manifest.tables).length);
  // a brand-new project (no cards yet) is fine: say what's next instead of failing
  if (noData) (noCards ? warnings : errors).push('Data/Current has no tables yet (add write_source lines to Pipeline/sources.py, then npm run pipeline)');
  if (noCards) warnings.push('no sections yet: add one with npm run new-section -- <name>');
  if (!p.config.dataSource) warnings.push('dashboard.config.json: "dataSource" is empty, so the line at the bottom of the page names no source; set it (e.g. "Claims extract; months are the month care was given")');
  if (!a.error && p.manifest?.tables && Object.keys(p.manifest.tables).length && !Object.values(p.manifest.tables).some((t) => t.as_of)) {
    warnings.push('no table has an as-of date, so the header shows no "Data as of": load each input file in Pipeline/sources.py with write_source("<table>", "<file>", as_of_from="<date column>"), then npm run pipeline');
  }
  for (const [id, c] of Object.entries(p.cards)) for (const s of c.slices ?? []) warnings.push(`section ${id} fails on a single filter value: ${s}`);
  const knownColumns = new Set(Object.values(p.FILTERS).map((f) => f.column));
  if (Array.isArray(items)) for (const it of items) for (const col of Object.keys(it?.filters ?? {})) {
    if (!knownColumns.has(col)) warnings.push(`commentary.json ${it.id}: filter column "${col}" is no filter's column (Src/Filters), so this item only shows when that is "All"`);
  }
  if (!Array.isArray(p.registry)) errors.push('Src/Sections/index.js must default-export an array of section modules');
  // the page map: tabs, the sections they list, the filters' places, the files it names
  const tabIds = new Set();
  const listedAt = new Map();
  if (!Array.isArray(p.map.tabs)) errors.push('page-map.json: "tabs" must be a list of { "id", "label", "sections" }');
  for (const t of Array.isArray(p.map.tabs) ? p.map.tabs : []) {
    if (!/^[a-z][a-z0-9_-]*$/.test(t?.id ?? '') || !t.label) errors.push(`page-map.json tabs: each tab needs { "id": "lowercase_id", "label", "sections": [...] } (got ${JSON.stringify(t)})`);
    if (tabIds.has(t?.id)) errors.push(`page-map.json tabs: duplicate id "${t.id}"`);
    tabIds.add(t?.id);
    if (!Array.isArray(t?.sections)) errors.push(`page-map.json: tab "${t?.id}" needs "sections": [section ids]`);
    for (const entry of Array.isArray(t?.sections) ? t.sections : []) {
      for (const x of Array.isArray(entry) ? entry : []) {
        if (Array.isArray(x)) errors.push(`page-map.json: tab "${t.id}" has a row inside a row (${JSON.stringify(x)}); a row is one list of section ids`);
        else if (typeof x === 'string' && splitEntry(x).bad) errors.push(`page-map.json: tab "${t.id}" has the width share "${x}"; after ":" write a positive whole number ("s6_trend:2")`);
      }
      if (Array.isArray(entry) && !entry.length) errors.push(`page-map.json: tab "${t.id}" has an empty row`);
      if (typeof entry === 'string' && splitEntry(entry).bad) errors.push(`page-map.json: tab "${t.id}" has the width share "${entry}"; after ":" write a positive whole number ("s6_trend:2")`);
    }
    for (const sid of flatIds(t?.sections)) {
      if (!fs.existsSync(sectionPath(sid))) errors.push(`page-map.json: tab "${t.id}" lists ${sid}, which has no file Src/Sections/${sid}.jsx`);
      if (listedAt.has(sid)) errors.push(`page-map.json: ${sid} is listed twice (tab "${listedAt.get(sid)}"${listedAt.get(sid) === t.id ? ' twice' : ` and tab "${t.id}"`}); list it once`);
      else listedAt.set(sid, t.id);
    }
  }
  if (p.map.no_title !== undefined) {
    if (!Array.isArray(p.map.no_title)) errors.push('page-map.json: "no_title" must be a list of section ids (["s2_total"])');
    else for (const sid of p.map.no_title) if (!listedAt.has(sid)) errors.push(`page-map.json: no_title lists "${sid}", which is no section on any tab`);
  }
  for (const name of Object.keys(p.map.filters ?? {})) if (!p.FILTERS[name]) errors.push(`page-map.json: filters lists "${name}", which has no file Src/Filters/${name}.filter.jsx`);
  for (const k of ['theme', 'frame', 'masthead', 'nav']) if (p.map[k] && !fs.existsSync(path.join(ROOT, String(p.map[k])))) errors.push(`page-map.json: "${k}" is ${p.map[k]}, which is not there`);
  for (const k of ['fonts', 'card_frame']) if (p.map[k] && !fs.existsSync(path.join(ROOT, String(p.map[k])))) errors.push(`page-map.json: "${k}" is ${p.map[k]}, which is not there (npm run ${k === 'fonts' ? 'fonts -- <FS id>' : 'card-frame -- <CF id>'} copies it)`);
  if (p.map.card_frames && typeof p.map.card_frames === 'object') for (const [sec, f] of Object.entries(p.map.card_frames)) if (String(f) !== 'standard' && !fs.existsSync(path.join(ROOT, String(f)))) errors.push(`page-map.json: card_frames "${sec}" is ${f}, which is not there (npm run card-frame -- <CF id> --in ${sec} copies it)`);
  if (p.map.motion !== undefined && (typeof p.map.motion !== 'object' || Array.isArray(p.map.motion) || !p.map.motion)) errors.push('page-map.json: "motion" must be { "<section id>": "<name>" } or { "<section id>": { "kind": "<name>", ... } }');
  else for (const [sec, m] of Object.entries(p.map.motion ?? {})) {
    const kind = typeof m === 'string' ? m : m?.kind;
    if (!fs.existsSync(sectionPath(sec))) errors.push(`page-map.json: motion "${sec}" is no section (no file Src/Sections/${sec}.jsx)`);
    if (typeof kind !== 'string' || !kind) errors.push(`page-map.json: motion "${sec}" needs a name ("grow") or { "kind": "grow" }`);
    else if (!fs.existsSync(path.join(ROOT, 'Src', 'Motion', `${kind}.js`))) errors.push(`page-map.json: motion "${sec}" is ${kind}, which has no file Src/Motion/${kind}.js (npm run motion -- <MO id> copies it)`);
  }
  cardFrameWarnings(p, warnings);

  for (const mod of p.registry ?? []) {
    const meta = mod?.meta;
    const id = meta?.id ?? '(no meta.id)';
    const where = `section ${id}`;
    const err = (msg) => cardError(id, `${where}: ${msg}`);
    if (!meta || !mod.hasDefault) {
      err('must export `meta` and a default component');
      continue;
    }
    if (!ID.test(meta.id ?? '')) err('id must look like s2_revenue_trend (s + number, underscore, snake_case name)');
    if (ids.has(meta.id)) err('duplicate id');
    ids.add(meta.id);
    const number = ID.exec(meta.id ?? '')?.[1];
    if (number && numbers.has(number)) err(`number s${number} already used by ${numbers.get(number)} (numbers must be unique for ad hoc export)`);
    if (number) numbers.set(number, meta.id);
    if (mod.note !== undefined && typeof mod.note !== 'string') err('`export const note` must be a string (template literal)');
    if (mod.oldCommentary) err('`export const commentary` is now `export const note`; meta.commentary names a commentary.json id');
    if (meta.commentary !== undefined && typeof meta.commentary !== 'string') err('meta.commentary must be one commentary.json id, e.g. "C1"');
    else if (meta.commentary && !commentaryIds.has(meta.commentary)) warnings.push(`${where}: commentary id "${meta.commentary}" is not in commentary.json (nothing shows until it is)`);
    if (!fs.existsSync(sectionPath(meta.id))) err(`file Src/Sections/${meta.id}.jsx not found (file name must equal id)`);
    if (!meta.title) err('meta.title missing');
    if (!meta.description) warnings.push(`${where}: no meta.description (8 to 10 words on what it shows; npm run status lists it)`);
    // recommended: echarts; any other library is allowed (the dashboard skill, references/make-your-own-section.md)
    if (!/^[a-z][a-z0-9_-]*$/.test(meta.library ?? '')) err(`meta.library must name the chart library (e.g. ${LIBRARIES.join(', ')})`);
    for (const k of V1_META) if (k in meta) err(`meta.${k} is a leftover: tables, filters and metrics come from the section's analytic (@section in Analysis/<tab>.py); remove it`);

    const src = fs.existsSync(sectionPath(meta.id)) ? fs.readFileSync(sectionPath(meta.id), 'utf8') : '';
    if (stripMetaTab(src).tab !== null) warnings.push(`${where}: its meta still has tab, which is ignored (the tab is in page-map.json); npm run convert removes it`);
    if (/\bfetch\s*\(|XMLHttpRequest|\/api\//.test(src)) err('fetches data; sections get { data, metrics } only via props (SectionFrame asks Src/Lib/source.js)');
    const dataImport = [...src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((m) => m[1])
      .find((s) => /(^|\/)Data\/|\.json$|\.parquet$|\.csv$|@precomputed|Lib\/(source|useSection)(\.js)?$/i.test(s));
    if (dataImport) err(`imports "${dataImport}"; sections must not load data (they get { data, metrics } as props)`);
    const sample = samples[meta.use];
    const found = [...new Set([...SAMPLE_WORDS.filter((w) => src.includes(w)), ...(sample?.texts ?? []).filter((t) => src.includes(t) || src.includes(JSON.stringify(t).slice(1, -1)))])];
    const left = found.filter((t) => !found.some((o) => o !== t && o.includes(t)));
    const sampleList = `"${left.slice(0, 3).map((t) => t.slice(0, 50)).join('", "')}"${left.length > 3 ? ` and ${left.length - 3} more` : ''}`;
    if (left.length && !visualOf(src)) warnings.push(`${where}: still has the library sample's words (${sampleList}); write the real ones`);   // a visual's: its own check
    if (a.error) {   // Analysis didn't run (e.g. no data yet): its error above says why; section checks would only mislead
      visualChecks(p, mod, meta, src, null, err, (w) => warnings.push(w));
      continue;
    }
    const card = p.cards[meta.id];
    if (!card || card.module === null) {
      err(`no analytic: add @section("${meta.id}", tables=[...]) in Analysis/<tab>.py`);
      continue;
    }
    for (const t of card.tables ?? []) if (p.manifest?.tables && !p.manifest.tables[t]) err(`Analysis table "${t}" is not in Data/Current (pipeline table or .parquet/.csv file)`);
    for (const f of card.filters ?? []) if (!p.FILTERS[f]) err(`Analysis filter "${f}" has no file (Src/Filters/${f}.filter.jsx)`);
    if (card.error) {
      err(`Analysis failed with every filter at All: ${card.error}`);
      continue;
    }
    const visual = visualChecks(p, mod, meta, src, card, err, (w) => warnings.push(w));
    const metrics = card.metrics ?? {};
    const md = sectionNote(mod);
    const refs = md ? new Set(p.format.parseRefs(md).map((r) => r.metric)) : new Set();
    if (md) for (const prob of p.format.renderNote(md, metrics).problems) err(`note ${prob}`);
    if (md) for (const w of p.format.ratioProblems(md, metrics)) warnings.push(`${where}: note ${w}`);
    for (const c of card.textNumbers ?? []) warnings.push(`${where}: column "${c}" holds numbers typed as text, so its format is not applied (no $ or %): return plain numbers from Python`);
    for (const [k, v] of Object.entries(metrics)) {
      if (isNull(v)) warnings.push(`${where}: metric "${k}" is null on unfiltered data${refs.has(k) ? ' (shows "n/a" in the note)' : ''}`);
    }
    for (const prob of mod.words?.problems ?? []) warnings.push(`${where}: ${prob} with every filter at All, so the page shows ${/headline/.test(prob) ? 'meta.title' : 'nothing there'}; fix it in Src/Sections/${meta.id}.jsx`);
    // a section with a chart, table or cards: the title is its finding, and a bullet or two say what else to read from it
    if (isVisual(meta) && (!mod.noteFunction || mod.words) && !bulletCount(mod.words?.note ?? mod.note)) {
      warnings.push(`${where}: has a ${visualWord(meta)} and no bullet beyond its title. Add one or two in export const note, each saying what else to read from it, with a figure from its metrics`);
    }
    const drawn = drawnCount(visual.option);
    if (drawn.bars > MAX_BARS) warnings.push(`${where}: draws ${drawn.bars} bars with nothing chosen (${drawn.why}); more than ${MAX_BARS} is hard to read. Show the top and bottom few (meta top: 10, or cut in its analytic) and put every row in a table section beside it (a TB item)`);
    if (drawn.lines > MAX_LINES) warnings.push(`${where}: draws ${drawn.lines} lines with nothing chosen (${drawn.why}); more than ${MAX_LINES} cannot be told apart. Show the top and bottom few and the rest in a table section beside it (a TB item), or one line per chosen value of a filter`);
  }

  // each tab (or the page) opens with a summary: the answer first, then the sections that back it
  const groups = (p.tabs ?? []).length ? p.tabs.map((t) => [`tab ${t.id}`, t.id, (p.registry ?? []).filter((m) => m?.meta?.tab === t.id)]) : [['the page', null, p.registry ?? []]];
  for (const [label, tab, list] of groups) {
    const first = list[0]?.meta;
    if (!first || SUMMARIES.includes(first.use)) continue;
    warnings.push(`${label} does not open with a summary: its first section is ${first.id} (${first.use ?? 'no library item'}). Add one at the top: npm run new-section -- summary --use LY-12 ${tab ? `--page ${tab} ` : ''}--top --tables <table> (LY-10, LY-11 or LY-12)`);
  }

  // where each filter lives (its file's place): the whole dashboard, one tab, or one section
  const tabOf = Object.fromEntries((p.registry ?? []).map((m) => [m?.meta?.id, m?.meta?.tab]));
  const levelText = (f) => (f.section ? `section ${f.section}` : f.tab ? `tab ${f.tab}` : 'the whole dashboard');
  for (const [name, f] of Object.entries(p.FILTERS)) {
    const where = f.file;
    if (f.tab && !tabIds.has(f.tab)) errors.push(`${where}: tab "${f.tab}" doesn't exist (tabs: ${[...tabIds].join(', ') || 'none, this dashboard has one page'})`);
    else if (f.section && !ids.has(f.section)) errors.push(`${where}: section "${f.section}" doesn't exist`);
    else if (!a.error && ids.size && !Object.values(p.cards).some((c) => c.filters?.includes(name))) {
      const ignoring = Object.entries(p.cards).filter(([, c]) => c.ignore?.includes(name)).map(([cid]) => cid);
      warnings.push(`${where} (${levelText(f)}) narrows no section: ${ignoring.length ? `${ignoring.join(', ')} ${ignoring.length > 1 ? 'list' : 'lists'} it under ignore in meta (they compare its values)` : `no section it reaches reads a table with column "${f.column}"`}. Fine if meant; to let a section follow it, delete "${name}" from that section's meta ignore, or delete the file`);
    }
  }
  for (const [name, why] of Object.entries(dependentFilters(p).problems)) {
    warnings.push(`${p.FILTERS[name].file}: within "${p.FILTERS[name].spec.within}" is ignored: ${why}`);
  }
  for (const [id, c] of Object.entries(p.cards)) {
    if (!c.declared) continue;
    for (const n of c.filters ?? []) {
      const f = p.FILTERS[n];
      if (f && ((f.section && f.section !== id) || (f.tab && f.tab !== tabOf[id]))) {
        warnings.push(`section ${id}: its @section line lists filter "${n}", which lives on ${levelText(f)}; remove filters=[...] from that line so the filter's place decides`);
      }
    }
  }

  for (const id of Object.keys(p.cards)) if (!ids.has(id) && p.cards[id].module) warnings.push(`analytic for "${id}" (${p.cards[id].module === '(meta)' ? `Src/Sections/${id}.jsx meta` : `Analysis/${p.cards[id].module}.py`}) has no section listed in page-map.json`);
  const dir = path.join(ROOT, 'Src', 'Sections');
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith('.md')) {
      warnings.push(`Src/Sections/${f}: a section's note lives in its .jsx file (export const note); this file is ignored`);
      continue;
    }
    const m = f.match(/^(.+)\.jsx$/);
    if (m && !ids.has(m[1])) warnings.push(`Src/Sections/${f}: not listed by any tab in page-map.json (npm run status names these; add it to a tab's sections)`);
  }
  return { errors, warnings, cardErrors };
}

/** Section ids a report includes: its "reportTabs" sections, its "sections" list, or every section in its "tabs" (registry order). */
export function reportSectionIds(report, p) {
  if (Array.isArray(report.reportTabs)) return report.reportTabs.flatMap((t) => (Array.isArray(t?.sections) ? t.sections : []));
  if (Array.isArray(report.tabs)) return p.registry.filter((m) => report.tabs.includes(m.meta.tab)).map((m) => m.meta.id);
  return Array.isArray(report.sections) ? report.sections : [];
}

const asList = (v) => (Array.isArray(v) ? v.map(String) : [String(v)]);

/**
 * The report's filters and allowed combinations (same rules as Analysis/precompute.py, which is authoritative):
 * -> { filters: {name: {value, locked, options}}, combos: [{name: value}], max, problems: [msg], notes: [msg] }
 * Only filters used by the report's sections count; unlisted ones are fixed at "All"; a filter without "options" is fixed.
 */
export function reportPlan(report, p) {
  const problems = [];
  const notes = [];
  const ids = reportSectionIds(report, p);
  const used = Object.keys(p.FILTERS).filter((f) => ids.some((id) => p.cards[id]?.filters?.includes(f)));
  const rf = report.filters && typeof report.filters === 'object' && !Array.isArray(report.filters) ? report.filters : {};
  if (report.filters !== undefined && rf !== report.filters) problems.push('"filters" must be an object {name: {value, locked | options}}');
  for (const [f, spec] of Object.entries(rf)) {
    if (!p.FILTERS[f]) problems.push(`filter "${f}" has no file in Src/Filters (filters: ${Object.keys(p.FILTERS).join(', ')})`);
    else if (!p.analysis?.error && !used.includes(f)) notes.push(`filter "${f}" is not used by any included section; ignored`);
    if (spec === null || typeof spec !== 'object' || Array.isArray(spec)) problems.push(`filter "${f}" must be {"value": ..., "locked": true} or {"value": ..., "options": [...]}`);
    else for (const k of Object.keys(spec)) if (!['value', 'locked', 'options'].includes(k)) problems.push(`filter "${f}": unknown key "${k}" (value, locked, options)`);
  }
  const filters = {};
  for (const f of used) {
    const spec = rf[f] && typeof rf[f] === 'object' ? rf[f] : {};
    const known = p.filterOptions(f);
    let value;
    let options;
    let locked;
    if (spec.options !== undefined) {
      options = Array.isArray(spec.options) ? spec.options.map(String) : [];
      if (!options.length) problems.push(`filter "${f}": "options" must be a non-empty list`);
      if (new Set(options).size !== options.length) problems.push(`filter "${f}": "options" has duplicates`);
      if (spec.locked) problems.push(`filter "${f}" is locked; "options" only applies to filters the viewer can change`);
      value = String(spec.value ?? options[0] ?? ALL);
      if (options.length && !options.includes(value)) problems.push(`filter "${f}" starts at "${value}", which is not in its options (${options.join(', ')})`);
      locked = false;
    } else {
      value = String(spec.value ?? startValue({ ...p.FILTERS[f], options: known }));   // unlisted: All (a period switch: its grain)
      options = [value];
      locked = true;
      if (spec.locked === false) notes.push(`filter "${f}" has no "options", so it is fixed at "${value}"; add "options" to let viewers choose`);
    }
    for (const o of options) if (!validValue({ ...p.FILTERS[f], options: known }, o)) problems.push(`filter "${f}": "${o}" not found in the data (values: ${known.join(', ')})`);
    filters[f] = { value, locked, options };
  }

  const names = Object.keys(filters);
  let combos = names.reduce((acc, n) => acc.flatMap((c) => filters[n].options.map((o) => ({ ...c, [n]: o }))), [{}]);
  const rules = report.combinations;
  const matches = (c, rule) => Object.entries(rule).every(([k, v]) => asList(v).includes(c[k]));
  if (rules !== undefined) {
    if (!rules || typeof rules !== 'object' || Array.isArray(rules) || Object.keys(rules).some((k) => !['only', 'except'].includes(k))) {
      problems.push('"combinations" must be {"only": [rules], "except": [rules]}');
    } else {
      for (const kind of ['only', 'except']) {
        const list = rules[kind];
        if (list === undefined) continue;
        if (!Array.isArray(list) || !list.length) {
          problems.push(`combinations.${kind} must be a non-empty list of rules`);
          continue;
        }
        list.forEach((rule, i) => {
          const where = `combinations.${kind}[${i}]`;
          if (!rule || typeof rule !== 'object' || Array.isArray(rule) || !Object.keys(rule).length) return problems.push(`${where}: each rule is an object like {"region": ["East", "West"]}`);
          for (const [k, v] of Object.entries(rule)) {
            if (!filters[k]) problems.push(`${where}: filter "${k}" is not used by this report's sections (${names.join(', ') || 'none'})`);
            else for (const x of asList(v)) if (!filters[k].options.includes(x)) problems.push(`${where}: "${x}" is not one of filter "${k}"'s values in this report (${filters[k].options.join(', ')})`);
          }
          return null;
        });
      }
      if (!problems.length) {
        if (Array.isArray(rules.only)) combos = combos.filter((c) => rules.only.some((r) => matches(c, r)));
        if (Array.isArray(rules.except)) combos = combos.filter((c) => !rules.except.some((r) => matches(c, r)));
      }
    }
  }
  const max = report.maxCombinations ?? MAX_COMBINATIONS;
  if (!Number.isInteger(max) || max < 1 || max > HARD_MAX_COMBINATIONS) problems.push(`"maxCombinations" must be a whole number from 1 to ${HARD_MAX_COMBINATIONS}`);
  if (!problems.length) {
    const start = Object.fromEntries(names.map((n) => [n, filters[n].value]));
    if (!combos.length) problems.push('no filter combinations left after combinations.only / except');
    else if (!combos.some((c) => names.every((n) => c[n] === start[n]))) problems.push(`the starting values ${JSON.stringify(start)} are excluded by "combinations"; the report would open on an empty page`);
    if (Number.isInteger(max) && combos.length > max) {
      problems.push(`${combos.length} filter combinations is over the limit of ${max} (narrow "options", add "combinations", or raise "maxCombinations" up to ${HARD_MAX_COMBINATIONS})`);
    }
  }
  return { filters, combos, max, problems, notes };
}

/** Validate a report object against the project. Returns { errors, warnings }. */
export function validateReport(name, report, p) {
  const errors = [];
  const warnings = [];
  const E = (msg) => errors.push(`report ${name}: ${msg}`);
  const W = (msg) => warnings.push(`report ${name}: ${msg}`);
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    E('must be a JSON object');
    return { errors, warnings };
  }
  const byId = new Map((p.registry ?? []).map((m) => [m.meta.id, m]));
  for (const k of Object.keys(report)) if (!REPORT_KEYS.includes(k)) W(`unknown key "${k}" (ignored)`);
  if (!report.title) E('"title" missing');
  if (report.title !== undefined && (typeof report.title !== 'string' || report.title.length > 120)) E('"title" must be text up to 120 characters');
  if (report.audience !== undefined && report.audience !== null && (typeof report.audience !== 'string' || report.audience.length > 120)) E('"audience" must be text up to 120 characters');
  if (report.tabs && report.sections) E('use "tabs" or "sections", not both');
  if (report.sections !== undefined && !Array.isArray(report.sections)) E('"sections" must be a list of section ids');
  if (report.output !== undefined && (typeof report.output !== 'string' || !/^[A-Za-z0-9][\w.-]{0,80}$/.test(report.output))) E('"output" must be a file name stem (letters, numbers, - _ .)');
  if (report.script !== undefined && (typeof report.script !== 'string' || !/^[\w.-]+\.py$/.test(report.script))) E('"script" must be the report\'s Python file name in Reports/, e.g. "finance.py"');
  else if (report.script && !name.startsWith('_') && !fs.existsSync(path.join(ROOT, 'Reports', report.script))) W(`script Reports/${report.script} not found`);
  if (report.script === undefined && !name.startsWith('_')) W('no "script": a report runs as python Reports/<name>.py (see the dashboard skill, references/export-an-offline-report.md)');
  if (report.tabs !== undefined && !Array.isArray(report.tabs)) E('"tabs" must be a list of tab ids');
  if (report.reportTabs !== undefined) {
    if (report.tabs || report.sections) E('use "reportTabs" or "tabs" / "sections", not both');
    if (!Array.isArray(report.reportTabs) || !report.reportTabs.length) E('"reportTabs" must be a non-empty list');
    const seen = new Set();
    for (const [i, t] of (Array.isArray(report.reportTabs) ? report.reportTabs : []).entries()) {
      const where = `reportTabs[${i}]`;
      if (typeof t?.label !== 'string' || !t.label.trim() || t.label.length > 40) E(`${where}: needs a "label" (1-40 characters)`);
      const hasSections = Array.isArray(t?.sections) && t.sections.length > 0;
      const hasText = typeof t?.text === 'string' && t.text.trim().length > 0;
      if (hasSections === hasText) E(`${where}: needs either "sections" (section ids) or "text", not both`);
      if (hasText && (t.text.length > 2000 || /<[a-zA-Z/!]/.test(t.text))) E(`${where}: "text" is plain text, up to 2000 characters`);
      for (const id of hasSections ? t.sections : []) {
        if (seen.has(id)) E(`${where}: section "${id}" is already in another tab`);
        seen.add(id);
      }
    }
  }
  if (report.notice !== undefined && report.notice !== null && (typeof report.notice !== 'string' || report.notice.length > 300 || /<[a-zA-Z/!]/.test(report.notice))) E('"notice" must be plain text up to 300 characters');
  if (report.hide !== undefined && (!Array.isArray(report.hide) || report.hide.some((h) => !REPORT_PARTS.includes(h)))) E(`"hide" may list only ${REPORT_PARTS.join(', ')}`);
  if (report.themeOverrides !== undefined) {   // custom properties written over Src/theme.css's block
    const o = report.themeOverrides;
    if (!o || typeof o !== 'object' || Array.isArray(o)) E('"themeOverrides" must map tokens to values: {"--blue": "#C62828"}');
    else for (const [key, v] of Object.entries(o)) {
      if (!/^--[\w-]+$/.test(key)) E(`themeOverrides "${key}": a token of Src/theme.css, written like "--blue"`);
      else if (p.theme && !(key in p.theme.vars)) W(`themeOverrides "${key}" is not a token in Src/theme.css`);
      if (typeof v !== 'string' || !(HEX.test(v) || FONT.test(v))) E(`themeOverrides "${key}": a colour like "#C62828" or a plain font list`);
    }
  }
  if (report.theme !== undefined) W('"theme" is no longer used: the theme is Src/theme.css; give a report its own colours with "themeOverrides" ({"--blue": "#C62828"})');
  // a locked filter that doesn't narrow a section (e.g. a region comparison under a West report) reads oddly
  for (const [f, spec] of Object.entries(report.filters && typeof report.filters === 'object' ? report.filters : {})) {
    if (!spec?.locked || spec.value === undefined || String(spec.value) === ALL) continue;
    for (const id of reportSectionIds(report, p)) {
      if (p.cards[id] && !(p.cards[id].filters ?? []).includes(f)) W(`section ${id} is not narrowed by "${f}", which this report locks at ${spec.value}; leave it out or say so in the notice`);
    }
  }
  for (const t of Array.isArray(report.tabs) ? report.tabs : []) if (!p.tabs.some((x) => x.id === t)) E(`tab "${t}" not defined (tabs: ${p.tabs.map((x) => x.id).join(', ')})`);
  const ids = reportSectionIds(report, p);
  if (!ids.length) E('needs a non-empty "sections", "tabs" or "reportTabs" list');
  if (new Set(ids).size !== ids.length) E('a section is listed twice');
  for (const id of ids) {
    if (!byId.has(id)) E(`section "${id}" not listed by a tab in page-map.json`);
    else if (!p.analysis?.error && (!p.cards[id] || p.cards[id].module === null)) E(`section "${id}" has no analytic, so it can't be precomputed`);
  }
  if (report.inspect !== undefined && typeof report.inspect !== 'boolean') E('"inspect" must be true or false');

  // slow parameters: pinned values must be allowed options (export re-runs the pipeline with them)
  if (report.parameters !== undefined) {
    if (!report.parameters || typeof report.parameters !== 'object' || Array.isArray(report.parameters)) E('"parameters" must be an object like {"as_of": "2026-07-31"}');
    else {
      for (const [k, v] of Object.entries(report.parameters)) {
        const spec = p.parameters[k];
        if (!spec) E(`parameter "${k}" is not defined in dashboard.config.json "parameters" (${Object.keys(p.parameters).join(', ') || 'none'})`);
        else if (!spec.options.some((o) => o.value === String(v))) E(`parameter "${k}": "${v}" is not allowed (${spec.options.map((o) => o.value).join(', ')})`);
      }
    }
  }

  // filters + combinations (only when the section list is sound; otherwise the plan is meaningless)
  if (!errors.length) {
    const plan = reportPlan(report, p);
    for (const prob of plan.problems) E(prob);
    for (const n of plan.notes) W(n);
  }

  if (report.notes !== undefined && (!report.notes || typeof report.notes !== 'object' || Array.isArray(report.notes))) E('"notes" must map section ids to true, false or text');
  for (const [id, v] of Object.entries(report.notes && typeof report.notes === 'object' ? report.notes : {})) {
    if (!ids.includes(id)) W(`notes key "${id}" is not a section in this report`);
    if (typeof v === 'string') {
      if (v.length > 1500 || /<[a-zA-Z/!]/.test(v)) E(`note for "${id}" is plain text up to 1500 characters`);
      else if (p.cards[id]?.metrics && !p.cards[id].error) {
        for (const prob of p.format.renderNote(v, p.cards[id].metrics).problems) E(`note for "${id}": ${prob}`);
      }
    } else if (typeof v !== 'boolean') E(`note for "${id}" must be true, false or text`);
  }
  return { errors, warnings };
}

export function printResults({ errors, warnings }) {
  for (const w of warnings) console.log(`WARN  ${w}`);
  for (const e of errors) console.log(`ERROR ${e}`);
}

/** A section recorded as "standard" under card_frames in the page map (npm run card-frame and npm run new-section write it
 *  when its library item does not suit the chosen frame): it is drawn without the card frame. Reads no library. */
function cardFrameWarnings(p, warnings) {
  for (const [id, f] of Object.entries(p.map.card_frames ?? {})) {
    if (String(f) === 'standard') warnings.push(`section ${id}: its library item does not suit the chosen card frame; it is drawn in the standard card (page-map.json card_frames)`);
  }
}
