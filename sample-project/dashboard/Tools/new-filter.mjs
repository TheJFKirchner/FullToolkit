// npm run new-filter -- <name> --column <col> [--use CL-06] [--type multi] [--place dashboard|tab:<id>|section:<id>]
//   [--label "Claim type"] [--library <folder>]
// Writes Src/Filters/<name>.filter.jsx: the library control (its markup, keys and CSS), its header naming the column,
// label and type; and the filter's place as its line in page-map.json "filters" (default dashboard). The page and the
// analysis server read which filters exist from the files present; edit the header (or anything else in the file) freely. The column is checked against the loaded tables; nothing is written
// on a stop.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, pythonCommand } from './py.mjs';
import { findLibrary, notifyOlder } from './library.mjs';
import { controlCopy } from './frame.mjs';
import { FILTER_DIR, PLACES, readFilters, setConst } from './headers.mjs';
import { mapText, readMap } from './pagemap.mjs';
import { CONTROL_FACTS, CONTROL_TYPE, TYPES, TYPE_CONTROL, TYPE_CONTROLS } from '../Src/Filters/kinds.js';

const argv = process.argv.slice(2);
const opts = {};
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { positional.push(a); continue; }
  const [k, inline] = a.slice(2).split(/=(.*)/s, 2);
  opts[k] = inline ?? (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true');
}
const stop = (msg) => { console.log(`new-filter: ${msg} (nothing was written)`); process.exit(1); };
if (!positional.length || opts.help) {
  console.log('npm run new-filter -- <name> --column <col> [--use CL-06] [--type choice|multi|dates|search|toggle|period|range] [--place dashboard|tab:<id>|section:<id>] [--label "..."]');
  process.exit(opts.help ? 0 : 1);
}
const name = String(positional[0]).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
if (!/^[a-z][a-z0-9_]*$/.test(name)) stop(`"${positional[0]}" is not a usable name (letters, numbers, _; e.g. claim_type)`);
const file = path.join(FILTER_DIR(), `${name}.filter.jsx`);
if (fs.existsSync(file)) stop(`Src/Filters/${name}.filter.jsx already exists; edit it`);

const use = opts.use ? String(opts.use).toUpperCase() : null;
const type = opts.type ? String(opts.type).toLowerCase() : use ? (CONTROL_FACTS[use]?.withColumn && opts.column ? CONTROL_FACTS[use].withColumn : CONTROL_TYPE[use]) : 'choice';
if (!TYPES.includes(type)) stop(`--type ${opts.type}: one of ${TYPES.join(', ')}`);
const control = use ?? TYPE_CONTROL[type];
if (!TYPE_CONTROLS[type].includes(control)) stop(`${control} cannot draw a ${type} filter (${TYPE_CONTROLS[type].join(' or ')})`);
const column = opts.column && opts.column !== 'true' ? String(opts.column) : null;
if (!column && type !== 'period') stop('--column <col> is needed (npm run status lists the tables and their columns)');
const place = opts.place ? String(opts.place) : 'dashboard';
if (!PLACES.test(place)) stop(`--place ${place}: "dashboard", "tab:<tab id>" or "section:<section id>"`);

// the place exists
const { map: pageMap, error: mapError } = readMap();
if (!pageMap) stop(mapError);
const tabIds = (Array.isArray(pageMap.tabs) ? pageMap.tabs : []).map((t) => t?.id).filter(Boolean);
if (place.startsWith('tab:') && !tabIds.includes(place.slice(4))) stop(`no tab "${place.slice(4)}" (tabs: ${tabIds.join(', ') || 'none, the dashboard has one page'})`);
if (place.startsWith('section:') && !fs.existsSync(path.join(ROOT, 'Src', 'Sections', `${place.slice(8)}.jsx`))) stop(`no section ${place.slice(8)}`);

// the column, against the loaded tables
if (column) {
  const r = spawnSync(pythonCommand(), [path.join('Analysis', 'check.py'), '--describe-only'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let described = null;
  try { described = JSON.parse(r.stdout).describe; } catch { stop(`could not read the tables: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' | ') || 'no output'}`); }
  if (!described || !Object.keys(described).length) stop('no tables yet: load the data first (npm run pipeline)');
  const holders = Object.entries(described).filter(([, t]) => t.columns?.[column]);
  if (!holders.length) {
    console.log(`STOP: column "${column}" is in no loaded table (${Object.entries(described).map(([t, d]) => `${t}: ${Object.keys(d.columns ?? {}).join(', ')}`).join('; ')}) (nothing was written)`);
    process.exit(1);
  }
  if (type === 'range' && !holders.some(([, t]) => t.columns[column].type === 'number')) stop(`a range needs a number column; "${column}" holds ${holders[0][1].columns[column].type}`);
}
const twin = Object.entries(readFilters()).find(([, f]) => (f.spec.column ?? null) === column && (f.place ?? 'dashboard') === place && type !== 'period');
if (twin) stop(`Src/Filters/${twin[0]}.filter.jsx already filters ${column} at ${place}`);

const label = opts.label && opts.label !== 'true' ? String(opts.label) : column ? column.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Period';
const lib = findLibrary(opts.library && opts.library !== 'true' ? opts.library : null);
let src;
try { src = controlCopy(lib, control, { filter: true }); } catch (e) { stop(e.message); }
notifyOlder(lib);
src = setConst(src, 'column', column);
src = setConst(src, 'label', label);
src = setConst(src, 'type', type);
for (const k of CONTROL_FACTS[control]?.clears?.[type] ?? []) src = setConst(src, k, null);   // e.g. a period switch used over a column's values
fs.mkdirSync(FILTER_DIR(), { recursive: true });
fs.writeFileSync(file, src);
pageMap.filters = { ...(pageMap.filters ?? {}), [name]: place };
fs.writeFileSync(path.join(ROOT, 'page-map.json'), mapText(pageMap));
console.log(`new-filter: Src/Filters/${name}.filter.jsx (${control}, ${type}${column ? ` on ${column}` : ''}) and its line in page-map.json (${name}: ${place})`);
for (const l of src.split('\n').slice(0, 12)) if (/^const /.test(l)) console.log(`  ${l}`);
console.log('  It narrows every section whose table has the column (a section comparing its values lists it under ignore in meta). npm run check, then npm run shot -- <tab>.');
