// The page frame, copied from the design library's piece folders. The dashboard owns the files afterwards:
//   Src/Shell/frame.html, frame.css, frame.js      the shell's three files ({{masthead}} {{controls}} {{sections}} {{footer}})
//   Src/Shell/masthead.html, masthead.css          the masthead's files ({{title}} {{description}} {{prepared_by}} {{date}} {{logo}} {{period}})
//   Src/Shell/masthead.visual.js                   the period box (file "meta": one row from the data manifest: as_of and
//                                                  updated, ISO dates; as_of_date and updated_date, "Sep 30, 2026"; as_of_month, "Sep 2026")
// The paths are lines of page-map.json ("frame", "masthead"); the page fills the places from the map's words.
//   npm run shell -- SH-01            copies the library's readout shell (the only one); the one before kept as <file>.old.txt. A new dashboard keeps the starter's own tab row.
//   npm run nav -- NV-01|NV-02        the tabs across the top or down the side (Tools/nav.mjs)
//   npm run masthead -- MH-02 [--col value=as_of_date]   copies the masthead's files; masthead.visual.js is kept unless --col is given
//   npm run controls [-- CL-05] [--refresh]   the chips (CL-01) and the slow-filter dropdown (CL-05) in
//                                     Src/Controls/Library/ (each filter is its own file: npm run new-filter)
// No id: lists the library's shells or mastheads. --library <folder> when the library is not found by itself.
// Used by setup.py and convert: node Tools/frame.mjs frame [--shell SH-01] --masthead MH-04 [--col value=as_of_month]   (no --shell: the starter's own frame stays)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './py.mjs';
import { findLibrary, notifyOlder } from './library.mjs';
import { FRAME_FILE, MASTHEAD_FILE, beside, kindsImport, readHeader, setConst } from './headers.mjs';
import { copyKeeping, pieceFiles, pieceInfo } from './pieces.mjs';
import { setMapLine } from './pagemap.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTROL_DIR = path.join(ROOT, 'Src', 'Controls', 'Library');
const TEMPLATES = path.join(HERE, 'controls');
export const CONTROLS = ['CL-01', 'CL-02', 'CL-03', 'CL-05', 'CL-06', 'CL-07', 'CL-08', 'CL-09'];
export const MACHINERY_CONTROLS = ['CL-01', 'CL-05'];   // the chips; the dropdown for slow filters and offline reports
export const RETIRED_SHELLS = ['SH-02', 'SH-03'];   // the side menu and the tabs: now a nav piece
export const PERIOD_VISUAL = 'masthead.visual.js';
const rel = (file) => path.relative(ROOT, file).split(path.sep).join('/');
const file = (files, name) => files.find((f) => f.name === name)?.text ?? null;

/** The period box's script column: the one in the dashboard's masthead.visual.js now, else as_of_month. */
const periodColumn = () => {
  const f = path.join(path.dirname(MASTHEAD_FILE()), PERIOD_VISUAL);
  return fs.existsSync(f) ? readHeader(fs.readFileSync(f, 'utf8')).consts.value ?? 'as_of_month' : 'as_of_month';
};

/** Copies a shell's frame.html, frame.css and frame.js; writes the map's "frame" line. -> { kind, done: [lines] } */
export function copyShell(lib, id) {
  let files;
  try { files = pieceFiles(lib, id, 'shell'); } catch (e) {
    if (/not in the library/.test(e.message)) throw new Error(`${id} is not a shell in the library (only SH-01 is); the tabs or a side rail are a nav piece: npm run nav -- NV-01 or NV-02`);
    throw e;
  }
  const html = file(files, 'frame.html');
  const kind = /data-shell="([\w-]+)"/.exec(html ?? '')?.[1];
  if (!kind) throw new Error(`${id} has no data-shell root`);
  const dest = FRAME_FILE();
  const done = [];
  for (const [name, ext] of [['frame.html', ''], ['frame.css', '.css'], ['frame.js', '.js']]) {
    const text = file(files, name);
    const to = ext ? beside(dest, ext) : dest;
    if (text === null) { if (fs.existsSync(to)) { fs.renameSync(to, `${to}.old.txt`); done.push(`${rel(to)} (${id} has none; the old one kept as .old.txt)`); } continue; }
    if (copyKeeping(to, text) !== 'same') done.push(rel(to));
  }
  setMapLine('frame', rel(dest));
  return { kind, done };
}

/** Copies a masthead's masthead.html and masthead.css, the period box's script when asked for or missing, and any other
 *  box's script; writes the map's "masthead" line. -> { done: [lines], manual: [lines] } */
export function copyMasthead(lib, id, column = null) {
  const files = pieceFiles(lib, id, 'masthead');
  const html = file(files, 'masthead.html');
  if (!/data-masthead="/.test(html ?? '')) throw new Error(`${id} has no data-masthead root`);
  const dest = MASTHEAD_FILE();
  const dir = path.dirname(dest);
  const done = [];
  const manual = [];
  for (const [name, to] of [['masthead.html', dest], ['masthead.css', beside(dest, '.css')]]) {
    const text = file(files, name);
    if (text !== null && copyKeeping(to, text) !== 'same') done.push(rel(to));
  }
  const period = file(files, 'period.visual.js');
  const box = path.join(dir, PERIOD_VISUAL);
  if (period !== null && (column || !fs.existsSync(box))) {
    const col = column ?? periodColumn();
    let text = setConst(period, 'file', 'meta');
    text = setConst(text, 'value', col);
    text = setConst(text, 'format', /^(as_of|updated)$/.test(col) ? 'month' : 'text');
    if (copyKeeping(box, text) !== 'same') done.push(rel(box));
  }
  for (const f of files.filter((x) => /\.visual\.js$/.test(x.name) && x.name !== 'period.visual.js')) {   // another box the design has
    if (copyKeeping(path.join(dir, f.name), f.text) !== 'same') done.push(rel(path.join(dir, f.name)));
    manual.push(`${rel(path.join(dir, f.name))}: ${id}'s ${f.name.replace('.visual.js', '')} box reads "${readHeader(f.text).consts.file ?? 'sample'}", rows the masthead cannot give; point its header const file at a section id of page-map.json (it then gets that section's rows, filtered like the section) or "meta"; check errors until then`);
  }
  setMapLine('masthead', rel(dest));
  return { done, manual };
}

/** A whole new frame (setup, convert): the shell (none: the starter's own stays), the masthead and its period box. */
export function makeFrame(lib, shellId, mastId, column = 'as_of_month') {
  const shell = shellId ? copyShell(lib, shellId) : { kind: 'tabs', done: [] };
  const mast = copyMasthead(lib, mastId, column);
  return { shell: shellId, kind: shell.kind, masthead: mastId, done: [...shell.done, ...mast.done], manual: mast.manual };
}

// ---------- a control copy: a filter's own file (Src/Filters/<name>.filter.jsx), or a machinery copy
const tl = (s) => `\`${String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
export function controlCopy(lib, id, { filter = false } = {}) {
  const template = path.join(TEMPLATES, `${id}.jsx`);
  if (!fs.existsSync(template)) throw new Error(`no control template for ${id} (a dashboard draws ${CONTROLS.join(', ')})`);
  const css = file(pieceFiles(lib, id, 'control'), 'control.css') ?? '';   // the library's styles: control.css as it is
  let src = fs.readFileSync(template, 'utf8');
  if (!src.includes('/* LIBRARY-CSS */ ``')) throw new Error(`Tools/controls/${id}.jsx has no /* LIBRARY-CSS */ place for the CSS`);
  src = src.replace('/* LIBRARY-CSS */ ``', tl(css.trim()));
  if (filter) return src;
  // a machinery copy (Src/Controls/Library): no filter header; it imports the filter rules from Src/Filters
  const lines = src.split('\n');
  const body = lines.findIndex((l, i) => i > 0 && !/^const \w+\s*=/.test(l) && !/^\/\/ [A-Z]{2}-\d\d /.test(l));
  const name = pieceInfo(lib, id, 'control').name;
  return kindsImport([`// ${id} ${name}, copied from the design library: the page's own use (the chips, the slow filters).`, ...lines.slice(body)].join('\n'), 'library');
}

function list(lib, name) {
  const f = path.join(lib, 'support', 'index', name);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter((l) => /^- [A-Z]{2}-\d\d/.test(l)).map((l) => l.split(' | ').slice(0, 3).join(' | ')).join('\n') : '';
}
const opt = (argv, k) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const colArg = (argv) => /^value=(.+)$/.exec(opt(argv, 'col') ?? '')?.[1] ?? null;

async function main() {
  const argv = process.argv.slice(2);
  const what = argv[0];
  const lib = findLibrary(opt(argv, 'library'));
  const ids = argv.slice(1).filter((a, i, all) => /^[A-Za-z]{2}-\d\d$/.test(a) && !['--library', '--shell', '--masthead'].includes(all[i - 1])).map((a) => a.toUpperCase());
  if (what === 'frame' || (ids.length && (what === 'masthead' || what === 'shell'))) notifyOlder(lib);
  if (what === 'frame') {
    const r = makeFrame(lib, opt(argv, 'shell')?.toUpperCase() ?? null, (opt(argv, 'masthead') ?? 'MH-04').toUpperCase(), colArg(argv) ?? 'as_of_month');
    console.log(`frame: ${r.shell ?? 'the starter\'s own'} ${r.kind} with ${r.masthead} (${r.done.join(', ') || 'unchanged'})`);
    for (const m of r.manual) console.log(`MANUAL: ${m}`);
    return 0;
  }
  if (what === 'masthead' || what === 'shell') {
    const want = what === 'masthead' ? 'MH' : 'SH';
    if (!ids.length) {
      console.log(list(lib, `${what}s.md`) || `Give an id, e.g. npm run ${what} -- ${want}-0${what === 'masthead' ? 4 : 1}`);
      return argv.length > 1 ? 1 : 0;
    }
    const id = ids[0];
    if (!id.startsWith(want)) {
      console.log(`${what}: ${id} is not a ${what} id (${want}-..); nothing changed`);
      return 1;
    }
    if (what === 'shell') {
      const r = copyShell(lib, id);
      console.log(`shell: ${id} ${r.kind} (${r.done.join(', ') || 'unchanged'}); the map's "frame" line names it. A running npm run dev shows it on reload.`);
      return 0;
    }
    const r = copyMasthead(lib, id, colArg(argv));
    console.log(`masthead: ${id} (${r.done.join(', ') || 'unchanged'}); its words come from page-map.json (title, description, prepared_by, date, logo)`);
    for (const m of r.manual) console.log(`MANUAL: ${m}`);
    return 0;
  }
  if (what === 'controls') {
    const refresh = argv.includes('--refresh');
    const want = ids.length ? ids : MACHINERY_CONTROLS;
    const bad = want.filter((i) => !CONTROLS.includes(i));
    if (bad.length) {
      console.log(`controls: ${bad.join(', ')} cannot be drawn by a dashboard (it draws ${CONTROLS.join(', ')}); nothing changed`);
      return 1;
    }
    notifyOlder(lib);
    const done = [];
    for (const id of want) {
      const f = path.join(CONTROL_DIR, `${id}.jsx`);
      if (fs.existsSync(f) && !refresh) continue;
      fs.mkdirSync(CONTROL_DIR, { recursive: true });
      fs.writeFileSync(f, controlCopy(lib, id));
      done.push(id);
    }
    console.log(done.length ? `controls: copied ${done.join(', ')} to Src/Controls/Library/ (a filter is its own file: npm run new-filter)` : 'controls: already copied (--refresh copies them again)');
    return 0;
  }
  console.log('Use npm run shell -- <SH id>, npm run masthead -- <MH id> or npm run controls');
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main();
  } catch (e) {
    console.log(`frame: ${e.message}; nothing changed`);
    process.exitCode = 1;
  }
}
