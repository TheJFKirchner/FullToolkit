// npm run new-section: writes one section from a design library item: Src/Sections/sN_<name>.jsx (its meta, words
// and the <Item> line) and Src/Sections/sN_<name>.visual.js (the item's visual script, its header filled with the
// section id and the columns of the section's rows) for a chart, table, hero card or text box; LY-15 also writes
// sN_<name>.visual-2.js (the note beside its chart). Usage: npm run new-section -- --help. Never overwrites anything;
// a column not in the table stops with nothing written.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, pythonCommand, readJsonFile } from './py.mjs';
import { findLibrary, notifyOlder, recordStandardCards, itemJs, itemModule, themeTokens } from './library.mjs';
import { typeOf } from '../Src/Filters/kinds.js';
import { readFilters, setConst } from './headers.mjs';
import { MAP_FILE, mapText, readMap } from './pagemap.mjs';

const SECTIONS = path.join(ROOT, 'Src', 'Sections');
const ANALYSIS = path.join(ROOT, 'Analysis');
const MONEY = /paid|amount|cost|revenue|price|spend|allowed|charge|premium|sales|billed|usd|\$/i;
const SHAPED = ['base', 'rise', 'fall', 'total', 'share'];

function fail(msg) {
  console.log(`new-section: ${msg} (nothing was written)`);
  process.exit(1);
}

// ---- arguments
const argv = process.argv.slice(2);
const opts = {};
const slotArgs = [];
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) {
    positional.push(a);
    continue;
  }
  const [k, inline] = a.slice(2).split(/=(.*)/s, 2);
  const v = inline ?? (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : 'true');
  if (k === 'slot') slotArgs.push(v);
  else opts[k] = v;
}
const USAGE = `npm run new-section -- NAME --use <CT|TB|HC id> --page <tab> --tables <table> --slot <slot>=<column> ...
npm run new-section -- NAME --own chart|html --page <tab> --tables <table> [--slot ...]
npm run new-section -- NAME --use <LY-10 to LY-14> --page <tab> --tables <table> [--slot figure=COL ...] [--top]   a text box
npm run new-section -- NAME --use LY-15 [--chart <CT id>] --page <tab> --tables <table> --slot ... [--slot note.figure=COL]   a chart with a note beside it

Writes Src/Sections/sN_NAME.jsx (meta, title, note, basis) and Src/Sections/sN_NAME.visual.js (the item's visual
script, its columns those of the section's rows), and adds the section's id to page-map.json (the tab's list). Prints the visual's
header, the words to write and every MANUAL, info and check line. A column not in the table stops (nothing written).

  --slot SLOT=COL[,COL]   which column fills a slot (the item's data: line in the library index); the column "rows"
                          counts rows. --own html takes several text
                          columns: --slot label=division,claim_type (one row per combination). Tiles with no label
                          column take several measures: --slot value=paid_amount,rows (one tile each)
  --agg sum|mean|count    how a number column is added up (default sum)
  --by COL                one line, part or column per value of COL
  --month                 group the date column in the text slot by month (automatic for a daily date);
                          --period quarter|year for others
  --top N                 the N largest (with --by, --pareto or a waterfall the rest become "All other")
  --compare COL=A,B       two values side by side (2026-04,2026-05 for months): a waterfall bridges A to B,
                          figure tiles show A, B and the change, other items show A and B per group
  --share                 adds a share column (% of all rows); --pareto COL: largest first with the running share
  waterfall (CT-06)       --slot step=GROUP --slot total=AMOUNT builds up to a total; add --compare for a bridge
  --size half, --title "...", --note "first bullet | second", --keep-filter, --report NAME, --library FOLDER
  --page TAB              the tab (its id in page-map.json) the section goes on, at the end of its list; default the first tab
  --new-tab "Label"       with --page <new id>: adds that tab to page-map.json, last
  --files-only            writes the section's files only; page-map.json is not touched (list the id in a tab yourself)
  --top (no number)       puts the section first on its tab (a summary); --frame bare: no card around it
  Text boxes (LY-10 summary with findings, LY-11 change-why-act, LY-12 summary band, LY-13 findings list, LY-14
  callout): a visual script like a hero card's, reading one row of figures (figure, figure_2 ...). --slot figure=COL
  adds a table column up for it; with no --slot an analytic stub in Analysis/<tab>.py returns that one row (placeholder
  figures to replace). Its sentences are the library's sample wording until you rewrite them in the script. LY-15 is
  a chart (--chart, default a blank chart) and a note beside it (.visual-2.js, the same rows; --slot note.figure=COL).

Every section gets a headline (its title, shown as the heading): it starts as the title; make it the finding.
No --slot: the copy plus an analytic stub in Analysis/<tab>.py returning rows with the required slot names as keys.
--own chart and --own html start from CT-34 and TB-09.`;
if (!positional.length || opts.help) {
  console.log(USAGE);
  process.exit(opts.help ? 0 : 1);
}
const val = (k) => (opts[k] && opts[k] !== 'true' ? String(opts[k]) : null);
const flag = (k) => opts[k] !== undefined;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const human = (s) => String(s).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const tables = (val('tables') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
if (!val('use') && !val('own')) fail('say what to copy: --use <library id> (CT-34, TB-09, HC-15 ...) or --own chart|html for a blank one');
if (!tables.length) fail('--tables <table> is needed (npm run status lists the tables)');

// ---- the item
// --own chart | html: a blank section started from a plain library visual (its script says "// own" on line 1)
const OWN = { chart: 'CT-34', html: 'TB-09' };
// the text boxes: a visual script reading one row of figures (chart-scripts.md 14.1)
const TEXT_ITEMS = ['LY-10', 'LY-11', 'LY-12', 'LY-13', 'LY-14'];
let item;
let own = false;
let wrap = null;   // LY-15: the chart item goes inside it
const lib = findLibrary(val('library'));
notifyOlder(lib);
const LIB = itemModule(lib);
const visualItem = (id, what) => {
  const it = itemJs(lib, [id, '--json'])[0];
  if (!it) fail(`no item ${id} in the library`);
  if (it.script === undefined) fail(`${id} ${it.name} has no visual script in the library yet, so it cannot be added in the new form${what ? ` (${what})` : ''}; pick a converted item (CT-34, CT-14, CT-38, TB-09, HC-15 ...: npm run show -- <id> says)`);
  return it;
};
// a text box is a piece folder (LY-10 to LY-15): text.visual.js (the script) and text.css; item.md says its data and where it sits
const textItem = (id) => {
  const p = LIB.pieceOf(id);
  const v = p?.visuals?.find((x) => x.spot === 'text');
  if (!p || !v) fail(`${id} is not a text box folder in the library (text.visual.js)`);
  const dataLine = p.h.data ?? '';
  return { id, type: 'layout', name: p.h.name, purpose: p.h.purpose, data: LIB.parseNote(dataLine) ?? [], dataLine, recipe: p.h.recipe ?? null, script: v.text, css: p.read('text.css') ?? '', sits: p.h.sits ?? null, maps: [], scripts: [] };
};
/** A text box's script with its header filled: file = the section id, each slot's const = its column (null: none given),
 *  each given slot's format guessed from its values. Same words the library's script command prints. */
function fillText(script, sectionId, cols, formats, rowList, slotList) {
  let t = setConst(script, 'file', sectionId);
  const has = (k) => new RegExp(`^const\\s+${k}\\s*=`, 'm').test(t);
  const info = [];
  for (const s of slotList) {
    const k = s.name.replace(/-/g, '_');
    const c = cols[s.name]?.[0] ?? null;
    if (has(k)) t = setConst(t, k, c);
    const fk = k === 'figure' ? 'format' : `${k}_format`;
    if (c !== null && has(fk)) {
      const g = formats[s.name] ? { spec: formats[s.name], why: 'given' } : LIB.guessFormat([c], rowList);
      t = setConst(t, fk, g.spec);
      if (g.why !== 'given') info.push(`${fk} for ${c}: "${g.spec}" (${g.why}); --format ${s.name}=<spec> to choose`);
    }
  }
  return { script: t, manual: [], info, notes: [] };
}
if (val('own')) {
  if (!OWN[val('own')]) fail('--own takes chart or html');
  item = visualItem(OWN[val('own')]);
  own = true;
} else {
  const id = val('use').toUpperCase();
  if (!/^(CT|TB|HC|LY)-\d\d$/.test(id)) fail(`--use takes a chart, table, hero card or text item id (CT-34, TB-09, HC-15, LY-10), not "${val('use')}"`);
  if (/^LY-/.test(id) && !TEXT_ITEMS.includes(id) && id !== 'LY-15') fail(`${id} is a page layout, not a section; the text items are ${TEXT_ITEMS.join(', ')} and LY-15 (a chart with words beside it)`);
  item = id === 'LY-15' || TEXT_ITEMS.includes(id) ? textItem(id) : visualItem(id);
  if (!item) fail(`no item ${id} in the library`);
  if (id === 'LY-15') {   // a note beside a chart: the chart is an item of its own, the note LY-15's own box
    wrap = item;
    const c = val('chart')?.toUpperCase() ?? 'CT-34';
    if (!/^CT-\d\d$/.test(c)) fail(`--chart takes a chart id (CT-20 ...), not "${val('chart')}"`);
    item = visualItem(c, 'LY-15 wraps a chart');
    if (item.type !== 'chart') fail(`${c} is not a chart (LY-15 wraps one)`);
    own = !val('chart');
  }
}
// a map it draws (the library's support/maps/<name>.js): copied once into Src/Lib/maps/ and imported by the section file,
// which sets window.ItemMaps; Item.jsx registers it with the page's ECharts before drawing
function copyMaps() {
  for (const name of item.maps ?? []) {
    const from = path.join(lib, 'support', 'maps', `${name}.js`), to = path.join(ROOT, 'Src', 'Lib', 'maps', `${name}.js`);
    if (!fs.existsSync(from) || fs.existsSync(to)) continue;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    const lic = from.replace(/\.js$/, '-LICENSE.txt');
    if (fs.existsSync(lic)) fs.copyFileSync(lic, to.replace(/\.js$/, '-LICENSE.txt'));
  }
}
const isTextItem = TEXT_ITEMS.includes(item.id);
const isChart = item.type === 'chart';
// a slot counted "figure" (14.1: figure (number, figure)) is a figure: one value, a column's first
const note = (item.data ?? []).map((s) => (s.count === 'figure' ? { ...s, kind: 'figure', type: s.kind, count: 'optional' } : s));
// LY-15's note: --slot note.<slot>=COL, a column of the section's rows (a table column, added up and put on every row)
const noteSlots = {};
for (let i = slotArgs.length - 1; i >= 0; i--) {
  const m = /^note\.([a-z][\w-]*)=(.+)$/.exec(slotArgs[i]);
  if (!m) continue;
  slotArgs.splice(i, 1);
  if (wrap) noteSlots[m[1]] = m[2].split(',').map((x) => x.trim()).filter(Boolean);
}
const kindOf = Object.fromEntries(note.map((s) => [s.name, s]));
// slots the recipe gives a rule for ("low: the smaller of start and end"): they must be worked out first
const rules = {};
for (const part of String(item.recipe ?? '').split(';')) {
  const m = /^\s*([a-z][a-z0-9-]*(?:\s*,\s*[a-z][a-z0-9-]*)*)\s*[:=]\s*(.+)$/.exec(part);
  if (m) for (const n of m[1].split(',').map((x) => x.trim())) if (kindOf[n]) rules[n] = m[2].trim();
}

// ---- the table and its columns
const r = spawnSync(pythonCommand(), [path.join('Analysis', 'check.py'), '--describe-only'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
let described;
try {
  described = JSON.parse(r.stdout).describe;
} catch {
  fail(`could not read the tables: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' | ') || 'no output'}`);
}
if (!described) fail('no tables yet: load the data first (npm run pipeline)');
const table = tables[0];
const t = described[table];
if (!t) fail(`no table "${table}" (tables: ${Object.keys(described).join(', ') || 'none'})`);
const col = t.columns;
const hasCol = (c) => c === 'rows' || Boolean(col[c]);

// ---- slots: given, or defaults for --own. Nothing here stops the add: a part that cannot be filled is left on the
// item's sample data (slot set to null) and named in a MANUAL line; anything else odd is a note.
const notes = [];
const manual = [];   // [slot, what to do]
const slots = {};
for (const s of slotArgs) {
  const [k, v] = s.split(/=(.*)/s, 2);
  if (!k || v === undefined) {
    notes.push(`--slot ${s} ignored: write it as slot=column`);
    continue;
  }
  slots[k.trim()] = v.split(',').map((x) => x.trim()).filter(Boolean);
}
let AGG = (val('agg') ?? 'sum').toLowerCase();
if (!['sum', 'mean', 'count'].includes(AGG)) {
  notes.push(`--agg ${AGG} ignored (sum, mean or count): summed`);
  AGG = 'sum';
}
let BY = val('by');
if (BY && !col[BY]) {
  notes.push(`--by ${BY} ignored: no such column in ${table}`);
  BY = null;
}
let between = null;   // --compare COL=A,B: two values of one column side by side
if (val('compare')) {
  const m = /^([^=]+)=([^,]+),([^,]+)$/.exec(val('compare'));
  if (!m) notes.push('--compare ignored: write it as COL=A,B, e.g. --compare service_date=2026-04,2026-05');
  else if (!col[m[1].trim()]) notes.push(`--compare ignored: no column "${m[1].trim()}" in ${table}`);
  else between = { col: m[1].trim(), a: m[2].trim(), b: m[3].trim() };
  if (between && BY) {
    notes.push('--by ignored: --compare already splits the numbers');
    BY = null;
  }
}
for (const k of Object.keys(slots)) {
  if (!kindOf[k]) {
    notes.push(`--slot ${k} ignored: ${item.id} has no slot "${k}" (its slots: ${note.map((s) => s.name).join(', ')})`);
    delete slots[k];
  }
}
const waterfallItem = Boolean(kindOf.base && kindOf.total);
const isNumCol = (c) => c === 'rows' || col[c]?.type === 'number';
let measure = val('pareto') ?? val('waterfall') ?? (waterfallItem && slots.total?.length ? slots.total[0] : null);
if (measure && !isNumCol(measure)) {
  manual.push([waterfallItem ? 'total' : 'value', `"${measure}" is ${col[measure] ? `${col[measure].type}, not a number` : `not a column of ${table}`}; a ${waterfallItem ? 'waterfall' : 'pareto'} needs the amount column (a number) in meta.y${waterfallItem ? ' and the groups in slots.step' : ''}`]);
  if (slots.total) delete slots.total;
  measure = null;
}
// worked out here, from the columns given: a dumbbell's low and gap (from start and end), a running total (from the
// variance), a running share (pareto), parts as a % of their period (100% columns); waterfalls further down
let derive = null;
if (rules.low && rules.gap && slots.start?.length && slots.end?.length) derive = 'range';
else if (rules.running && slots.variance?.length) derive = 'running';
else if (rules.part && /%/.test(rules.part) && slots.part?.length) derive = 'percent';
if (!measure && rules.share && /running/.test(rules.share) && slots.value?.length && isNumCol(slots.value[0])) measure = slots.value[0];
const pareto = Boolean(val('pareto') || (rules.share && /running/.test(rules.share))) && measure && !waterfallItem;
const shape = waterfallItem && measure ? 'waterfall' : pareto ? 'pareto' : derive ?? (flag('share') ? 'share' : null);
const DERIVED = { waterfall: ['base', 'rise', 'fall', 'total', 'key'], pareto: ['share'], share: ['share'], range: ['low', 'high', 'gap', 'range'], running: ['running'], percent: [] };
for (const k of DERIVED[shape] ?? []) {
  if (slots[k] && !(shape === 'waterfall' && k === 'total')) notes.push(`--slot ${k} ignored: ${k} is worked out from the other columns (${rules[k] ?? 'the shape'})`);
  if (!(shape === 'waterfall' && k === 'total')) delete slots[k];
}
if (shape === 'waterfall' && AGG === 'mean') {
  notes.push('--agg mean ignored: a waterfall adds its steps up, so it is summed');
  AGG = 'sum';
}
// a column the table does not have stops here, before anything is written
for (const s of note.filter((x) => slots[x.name])) {
  const gone = slots[s.name].find((c) => !/^-?\d+(\.\d+)?$/.test(c) && c !== '*' && !hasCol(c));
  if (gone) {
    console.log(`STOP: column "${gone}" is not in ${table} (its columns: ${Object.keys(col).join(', ')}) (nothing was written)`);
    process.exit(1);
  }
}
let ownNote = null;
if (own && !slotArgs.length) {   // a blank section: a text column with few values, and the first number column
  const few = Object.keys(col).filter((c) => col[c].type === 'text' && col[c].distinct > 1 && col[c].distinct <= 30).sort((p, q) => col[p].distinct - col[q].distinct);
  const text = few[0] ?? Object.keys(col).find((c) => ['month', 'date'].includes(col[c].type));   // never a near-unique id
  if (!text) ownNote = 'no text column with few values to group by: one row per measure for now; set slots.label and meta.x';
  const num = Object.keys(col).find((c) => col[c].type === 'number');
  if (text) slots.label = [text];
  slots.value = [AGG === 'count' || !num ? 'rows' : num];
}
let stub = !Object.keys(slots).length && !measure && !between;
// a column of the wrong kind: that slot's const is left null, with a MANUAL line
for (const s of note.filter((x) => slots[x.name])) {
  const bad = slots[s.name].filter((c) => !/^-?\d+(\.\d+)?$/.test(c) && c !== '*' && (s.kind === 'number' ? !isNumCol(c) : !col[c]));
  if (!bad.length) continue;
  const c = bad[0];
  manual.push([s.name, `"${c}" is ${col[c].type}, not ${s.kind === 'text' ? 'text' : 'a number'}`]);
  slots[s.name] = slots[s.name].filter((x) => !bad.includes(x));
  if (!slots[s.name].length) slots[s.name] = null;
}

// ---- what Python works out: x (the text slot), y (the number columns), and the shape
const warnings0 = [];
// the first text part groups the rows (x); every other text part given a text column groups them too (keys: one row
// per combination); a text part given a number column shows that number (a value)
const textSlots = note.filter((s) => s.kind === 'text' && slots[s.name]?.length);
const isText = (c) => Boolean(col[c]) && col[c].type !== 'number';
const keySlots = textSlots.filter((s, i) => i === 0 || isText(slots[s.name][0]));
const textValues = textSlots.filter((s) => !keySlots.includes(s)).map((s) => slots[s.name][0]);
const X = keySlots[0] ? slots[keySlots[0].name][0] : null;
const xSlot = keySlots[0]?.name ?? null;
// more text columns in the first text part (a table with several text columns) group the rows too
const keys = [...new Set([...(keySlots[0] ? slots[keySlots[0].name].slice(1).filter(isText) : []), ...keySlots.slice(1).map((s) => slots[s.name][0])])].filter((c) => c !== X);
// how the rows are made when nothing groups them: a figure-only item takes one row; points (a chart whose parts are
// read as [col, row, part] pairs, or an item with no text part) take the table's rows as they are
const figureOnly = note.length > 0 && note.every((s) => s.kind === 'figure');
const pointChart = false;   // a visual item with no text part takes the rows as they are (below)
let layout = null;
if (!shape && !between && !BY) {
  if (figureOnly) layout = 'one';
  // no text part given, and the item needs none (a capsule grid, a scatter): the rows as they are
  else if (!X && (pointChart || !note.some((s) => s.kind === 'text' && ['one', 'one or more'].includes(s.count)))) layout = 'rows';
}
// a figure (a reference line, a plan total) is a column of the rows, its first value used (chart-scripts.md): Python adds
// it up over the filtered table and puts it on every row (meta figures), whatever shape the rows take
const figs = figureOnly ? [] : [...new Set([...note.filter((s) => s.kind === 'figure').flatMap((s) => slots[s.name] ?? []), ...Object.values(noteSlots).flat()].filter((c) => col[c]))];
if (layout === 'one') for (const s of note) if (slots[s.name]?.length && isText(slots[s.name][0]) && !keys.includes(slots[s.name][0])) keys.push(slots[s.name][0]);
const made = DERIVED[shape] ?? [];
if (shape === 'waterfall') delete slots.total;
for (const s of made) if (kindOf[s] && !slots[s]) slots[s] = [s];   // the shape's own columns fill slots of the same name
if (measure && shape !== 'waterfall') {   // the measure goes in the first number slot still empty
  const open = note.find((s) => s.kind === 'number' && !slots[s.name] && s.count !== 'optional' && s.count !== 'any');
  if (open) slots[open.name] = [measure];
}
const perMeasure = !X && !layout && !shape && !between && !BY;   // no text column: one row (tile, bar) per measure
for (const s of note) {   // a slot that takes one column, given several: the first
  if (perMeasure && s.kind === 'number') continue;
  if (['one', 'optional'].includes(s.count) && s.kind !== 'figure' && slots[s.name] && new Set(slots[s.name]).size > 1) {
    notes.push(`slot ${s.name} takes one column: ${slots[s.name][0]} used, ${slots[s.name].slice(1).join(', ')} ignored`);
    slots[s.name] = [slots[s.name][0]];
  }
}
let ys = [];
for (const s of note) {
  if (!slots[s.name] || (s.kind === 'text' && !textValues.includes(slots[s.name][0]))) continue;
  for (const c of slots[s.name]) {
    if (isText(c)) continue;
    if (/^-?\d+(\.\d+)?$/.test(c) || c === '*') continue;
    if ([...made, 'share'].includes(c) && !hasCol(c)) continue;
    if (s.kind === 'figure' && (!col[c] || !figureOnly)) continue;   // figures go in meta figures (above)
    if (!ys.includes(c)) ys.push(c);
  }
}
if (measure && !ys.includes(measure)) ys = [measure, ...ys];
if (AGG === 'count' && !ys.length) ys = ['rows'];
if ((BY || between) && ys.length > 1) {
  notes.push(`${BY ? '--by' : '--compare'} splits one value column: ${ys[0]} used, ${ys.slice(1).join(', ')} left out`);
  for (const s of note) if (slots[s.name] && s.kind === 'number') slots[s.name] = slots[s.name].filter((c) => c === ys[0]) .length ? slots[s.name].filter((c) => c === ys[0]) : null;
  for (const s of note) if (slots[s.name] === null && s.count !== 'optional' && s.count !== 'any') manual.push([s.name, `left out because ${BY ? '--by' : '--compare'} takes one value column; give it a column or remove its series from the chart`]);
  ys = [ys[0]];
}
const textGiven = note.some((s) => s.kind === 'text' && (slots[s.name] !== undefined));
const totals = !stub && !X && !layout;   // no text column: one row per measure (label, value), or A, B and the change
if (totals) {
  const label = note.find((s) => s.kind === 'text' && ['one', 'one or more'].includes(s.count));
  const value = note.find((s) => s.kind === 'number' && s.count !== 'any');
  if (label && value && ys.length) {
    slots[label.name] = ['label'];
    for (const s of note) if (s.kind === 'number' && slots[s.name] && s !== value) delete slots[s.name];
    slots[value.name] = ['value'];
    if (textGiven) manual.push([label.name, `grouped by nothing, so one bar or row per measure; put a text column in slots.${label.name} and meta.x, and delete shape: 'totals'`]);
  }
}
if ((BY || between) && !totals && shape !== 'waterfall') {   // one value column per value of BY (or for A and for B)
  const s = note.find((x) => x.kind === 'number' && slots[x.name]?.includes(ys[0]));
  if (s) slots[s.name] = ['*'];
}
// a slot the recipe has a rule for, given a column the tool did not work out: say so
for (const [n, rule] of Object.entries(rules)) {
  if (made.includes(n) || !slots[n]?.length || slots[n][0] === '*' || kindOf[n].kind === 'text') continue;
  notes.push(`slot ${n} has to be worked out first (${rule}); check that ${slots[n].join(', ')} already holds that`);
}
// a required slot nobody filled: left on the sample data, named in a MANUAL line
if (!stub) {
  for (const s of note) {
    const required = s.count === 'one' || s.count === 'one or more';
    if (slots[s.name] === undefined && required) slots[s.name] = null;
    if (slots[s.name] === null && required && !manual.some(([n]) => n === s.name)) {
      manual.push([s.name, rules[s.name] ? 'it has to be worked out first' : 'no column was given for it']);
    }
    if (slots[s.name] === null && !required) delete slots[s.name];   // an optional slot not filled: left out quietly
  }
}
if (!stub && !X && !ys.length && !between && !layout) {   // nothing to group by and nothing to add up: numbers by hand
  stub = true;
  manual.push(['numbers', 'no text or number column was given; make the analytic in Analysis/ return rows with the slot names as columns']);
}
// a stub's slots: the required parts only, each fed by a row key of its own name. An optional part (a tile's note or
// status) is named in the stub's first line instead: listed in slots it would fail check until the rows carry it
const optionalParts = stub ? note.filter((s) => s.kind !== 'figure' && !['one', 'one or more'].includes(s.count) && !slots[s.name]).map((s) => s.name) : [];
if (stub) for (const s of note) if ((s.kind !== 'figure' || isTextItem) && !optionalParts.includes(s.name)) slots[s.name] = [s.name.replace(/-/g, '_')];

const asked = val('period') ?? (flag('month') ? 'month' : null);
let period = null;
if (asked && !['month', 'quarter', 'year'].includes(asked)) notes.push(`--period ${asked} ignored (month, quarter or year)`);
else if (asked && !(X && ['date', 'month'].includes(col[X]?.type))) notes.push(`--${flag('month') ? 'month' : 'period'} ignored: it groups a date column given to the text slot (--slot ${note.find((s) => s.kind === 'text')?.name ?? 'label'}=<date column>)${X ? `; ${X} is ${col[X]?.type}` : ''}`);
else period = asked;
period = period ?? (X && col[X]?.type === 'date' ? 'month' : null);
const isTime = Boolean(period) || col[X]?.type === 'month';
let top = val('top') ? Number(val('top')) : null;
if (top !== null && !(Number.isInteger(top) && top > 0)) {
  notes.push(`--top ${val('top')} ignored: give a whole number`);
  top = null;
}
if (X && col[X]?.distinct > 200 && !top) warnings0.push(`${X} has ${col[X].distinct} different values: add --top N, or pick a column with fewer`);

// ---- words and formats for the columns
const nameOf = (c) => (c === 'rows' ? human(table) : AGG === 'mean' ? `Average ${String(c).replace(/_/g, ' ')}` : human(c));
const formatOf = (c) => (c === 'rows' ? 'comma' : MONEY.test(c) ? (AGG === 'mean' ? '$comma' : '$short') : AGG === 'mean' ? 'comma' : 'short');
const names = {};
const format = {};
if (X) names[X] = human(X);
for (const k of keys) names[k] = human(k);
for (const c of ys) {
  names[c] = nameOf(c);
  format[c] = formatOf(c);
}
if (BY || between) format['*'] = formatOf(ys[0]);
if (shape === 'waterfall') {
  for (const k of ['base', 'rise', 'fall', 'total', 'key']) format[k] = formatOf(measure);
  Object.assign(names, { base: nameOf(measure), rise: 'Rise', fall: 'Fall', total: 'Total', key: 'Largest change' });
}
if (shape === 'share' || shape === 'pareto') format.share = 'pct';
if (shape === 'range' && ys.length) for (const k of ['low', 'high', 'gap', 'range']) { names[k] = nameOf(ys[0]); format[k] = formatOf(ys[0]); }
if (shape === 'running' && ys.length) { names.running = `Running ${String(nameOf(ys[0])).toLowerCase()}`; format.running = formatOf(ys[0]); }
if (shape === 'percent') format['*'] = 'pct';
if (X && isTime && period !== 'quarter' && period !== 'year') format[X] = 'month';
if (totals && ys.length) format.value = between ? formatOf(ys[0]) : ys.every((c) => formatOf(c) === formatOf(ys[0])) ? formatOf(ys[0]) : 'short';
const did = stub ? null : [
  between ? `${between.a} against ${between.b} (${between.col})` : null,
  ys.length ? (ys.join() === 'rows' ? 'count of rows' : `${{ sum: 'sum', mean: 'average', count: 'count' }[AGG]} of ${ys.join(', ')}`) : 'no numbers yet',
  X ? `by ${period ? `${period} of ` : ''}${X} (slot ${xSlot})` : totals && !between && ys.length ? 'one row per measure' : null,
  BY ? `one column per ${BY}` : null, top ? `top ${top}` : null, shape ? `as ${{ waterfall: 'a waterfall', pareto: 'a pareto (running share)', share: 'shares', range: 'a range (low and gap worked out)', running: 'a running total', percent: '% of each period', totals: 'one row per measure' }[shape] ?? shape}` : null,
].filter(Boolean).join(', ');

// ---- existing sections, the id, the tab
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '') : '');
const { map: pageMap, error: mapError } = readMap();
if (!pageMap) fail(mapError);
const mapBefore = fs.readFileSync(MAP_FILE(), 'utf8');
const filesOnly = flag('files-only');
const sectionFiles = fs.readdirSync(SECTIONS).filter((f) => /^s\d+_.*\.jsx$/.test(f));
const analysisIds = fs.readdirSync(ANALYSIS).filter((f) => f.endsWith('.py')).flatMap((f) => [...read(path.join(ANALYSIS, f)).matchAll(/@(?:card|section)\(\s*["'](s\d+_[a-z0-9_]+)["']/g)].map((m) => m[1]));
const usedIds = new Set([...sectionFiles.map((f) => f.replace(/\.jsx$/, '')), ...analysisIds]);
const usedNumbers = new Set([...usedIds].map((i) => Number(/^s(\d+)_/.exec(i)[1])));
let id = positional[0];
if (!/^s\d+_[a-z0-9_]+$/.test(id)) {
  const name = slug(id);
  if (!name) fail(`"${id}" doesn't make a usable name (use letters and numbers, e.g. paid_by_region)`);
  id = `s${Math.max(0, ...usedNumbers) + 1}_${name}`;
}
if (usedIds.has(id)) fail(`${id} already exists`);
if (usedNumbers.has(Number(/^s(\d+)_/.exec(id)[1]))) fail(`the number in ${id} is already used; leave the number off and one is picked`);
const shortName = id.replace(/^s\d+_/, '');
const tabIds = (Array.isArray(pageMap.tabs) ? pageMap.tabs : []).map((t) => t?.id).filter(Boolean);
const page = val('page') ? slug(val('page')) : null;
let tab = null;
let addTab = null;   // { id, label }: a tab page-map.json does not have yet
if (flag('page') && !page) fail('--page takes a tab id (tabs: ' + (tabIds.join(', ') || 'none yet') + ')');
tab = page ?? tabIds[0] ?? null;
if (tab && !tabIds.includes(tab) && !filesOnly) {
  if (!val('new-tab')) fail(`no tab "${tab}" in page-map.json (tabs: ${tabIds.join(', ') || 'none'}); to make it add --new-tab "<Label>"`);
  addTab = { id: tab, label: val('new-tab') };
}
if (!tab && !filesOnly) fail('page-map.json has no tabs yet: give --page <tab id> --new-tab "<Label>"');
const analysisName = page ?? tab ?? 'overview';
if (['server', 'check', 'precompute'].includes(analysisName) || analysisName.startsWith('_')) fail(`"${analysisName}" can't be a tab name (it's reserved)`);
const filterFiles = readFilters();   // Src/Filters/<name>.filter.jsx
// a one-value filter on the column the section compares would leave one bar: the section ignores it. A multi-select,
// a date range or a search on that column narrows the comparison instead, so those are kept (Src/Filters/kinds.js)
const ignore = X && !flag('keep-filter')
  ? Object.entries(filterFiles).filter(([k, f]) => typeOf(f.spec) === 'choice' && [X].includes(f.spec.column ?? k)).map(([k]) => k)
  : [];

// ---- the copy: the item's visual script (filled once the section's rows are known), its css, js, key and basis line
const tl = (s) => `\`${String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
const isVisual = true;
const cssInJsx = item.css && !/^export const css = `/m.test(String(item.script ?? ''));   // only a text box (its css is a separate text.css) still carries css in the .jsx; a visual's css is its own export const css
const keyHtml = isVisual && item.key ? (/<div class="key"[^>]*>([\s\S]*)<\/div>\s*$/.exec(String(item.key).trim())?.[1] ?? String(item.key)).trim() : null;
const basis = isVisual && item.basis ? decode(String(item.basis)) || null : null;
const blockOf = (it) => String(it.html).replace(/^\s*<div data-item="[^"]*">\s*/, '').replace(/\s*<\/div>\s*$/, '');
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const MONEY_COL = (c) => MONEY.test(String(c ?? ''));

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (v) => (/^\d{4}-\d{2}$/.test(v) ? `${MON[Number(v.slice(5)) - 1]} ${v.slice(0, 4)}` : v);
const title = val('title') ?? (between ? `${nameOf(ys[0])}, ${when(between.a)} to ${when(between.b)}${X ? ` by ${X.replace(/_/g, ' ')}` : ''}` : totals ? human(shortName) : `${ys.length ? nameOf(ys[0]) : human(shortName)}${X ? ` by ${period ?? String(X).replace(/_/g, ' ')}` : ''}${BY ? ` and ${BY.replace(/_/g, ' ')}` : ''}`);
const desc = val('desc') ?? (isTextItem ? `${title}: ${item.name}, its figures from its analytic` : `${title}, ${{ sum: 'summed', mean: 'averaged', count: 'counted' }[AGG]}, as ${item.name}`);
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const list = (xs) => `[${xs.map(q).join(', ')}]`;

let metricsKnown = {};   // the section's metrics with every filter at All, once worked out (for the headline's comment)
const numberMetric = (k) => typeof metricsKnown[k] === 'number';
/** How a metric prints in words: money for amounts, a count otherwise. */
const wordFn = (k, c) => (MONEY_COL(c) || MONEY_COL(k) ? (/mean|avg|average/.test(k) ? 'w.money' : 'w.compact') : /share|pct|rate|change/.test(k) ? 'w.pct' : 'w.number');

/** The headline: it starts as the title, with a comment showing how to make it the finding. */
function headlineLines(fallbackTitle, example) {
  const names = Object.keys(metricsKnown);
  return `// The heading readers see: the section's finding, in words that switch with the numbers. It starts as the title.
// Make it say what the ${isTextItem ? 'item' : 'chart'} shows, as a template with {metric|format} parts or a function of the metrics (Src/Lib/words.js
// has rose/fell, above/below, one/many, "National" when nothing is chosen), e.g.
//   export const headline = '${example}';
//   export const headline = (m, f) => \`\${w.place(f.region)} \${w.rose(m.change)} \${w.pct(m.change)} on the year before\`;   (f: the filter values)
${names.length ? `// Its metrics: ${names.slice(0, 14).join(', ')}${names.length > 14 ? ' ...' : ''}\n` : ''}export const headline = ${q(fallbackTitle)};`;
}

function sectionFile(noteLines) {
  const numbers = stub ? `tables: ${list(tables)}` : [
    `tables: ${list([table])}`, X ? `x: ${q(X)}` : null, period ? `period: ${q(period)}` : null,
    ys.length && !(AGG === 'count' && ys[0] === 'rows' && ys.length === 1) ? `y: ${list(ys)}` : null, `agg: ${q(AGG)}`, BY ? `by: ${q(BY)}` : null,
    keys.length ? `keys: ${list(keys)}` : null, figs.length ? `figures: ${list(figs)}` : null,
    top ? `top: ${top}` : null, totals ? "shape: 'totals'" : shape ? `shape: ${q(shape)}` : layout ? `shape: ${q(layout)}` : null,
    between ? `compare: ${q(`${between.col}=${between.a},${between.b}`)}` : null,
    ignore.length ? `ignore: ${list(ignore)}` : null,
  ].filter(Boolean).join(', ');
  const extras = [
    keyHtml ? `const keyHtml = ${tl(keyHtml)};` : null,
    cssInJsx ? `const css = ${tl(item.css)};` : null,
    item.js ? `const js = ${tl(item.js)};` : null,
  ].filter(Boolean);
  const example = (() => {
    const first = [...(noteLines ?? [])].find(Boolean);
    return first ? first.replace(/\.$/, '').replace(/'/g, "\\'") : `${title} ...`;
  })();
  const props = [
    `use="${item.id}"`, 'script={visual}', 'rows={data.rows}', keyHtml ? 'keyHtml={keyHtml}' : null, cssInJsx ? 'css={css}' : null,
    item.js ? 'js={js}' : null, basis !== null ? 'basis={basis}' : null, 'metrics={metrics}',
  ].filter(Boolean).join(' ');
  const plain = String(item.library ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const libName = !isChart ? 'none' : !plain || plain === 'echarts' ? 'echarts' : plain;
  // the note box is the section's second <Item> (the library's .nc-side): the item's note styles follow it there
  const wrapCss = wrap ? `${String(wrap.css ?? '').replaceAll('.nc-side', ':is(.nc-side, .nc > [data-item="LY-15"])')}
[data-item="LY-15"] .nc .nc-chart .chart { flex: 1; min-height: 260px; }
[data-item="LY-15"] .nc > [data-item="LY-15"] { flex: 1 1 220px; min-width: 0; max-width: 30em; }` : null;
  const itemLine = `<Item ${props} />`;
  const body = wrap ? `  return (
    <div data-item="LY-15">
      <style>{wrapCss}</style>
      <section className="nc">
        <div className="nc-chart" data-spot="chart">
          ${itemLine}
        </div>
        <Item use="LY-15" script={noteVisual} file="${id}.visual-2.js" rows={data.rows} metrics={metrics} />
      </section>
    </div>
  );` : `  return ${itemLine};`;
  return `// ${title}: ${wrap ? `${item.id} ${item.name} with LY-15's note beside it` : `${item.id} ${item.name}`}. Its visual is ./${id}.visual.js${wrap ? `, the note ./${id}.visual-2.js` : ''}: edit freely.
// The numbers are worked out in Python ${stub ? `by its analytic in Analysis/${analysisName}.py` : 'from the meta (tables, x, y, agg ...)'}; at every filter change
// the rows go to the visual, which draws them as written.
${item.recipe ? `// Shaping (the library's recipe): ${item.recipe}\n` : ''}import Item from '../Components/Item.jsx';
import visual from './${id}.visual.js?raw';${wrap ? `\nimport noteVisual from './${id}.visual-2.js?raw';` : ''}${(item.maps ?? []).map((n) => `
import '../Lib/maps/${n}.js';   // the map it draws, loaded once by the page`).join('')}
import * as w from '../Lib/words.js';

export const meta = {
  id: '${id}', title: ${q(title)}, use: '${wrap ? wrap.id : item.id}', library: '${libName}'${val('size') === 'half' ? ", size: 'half'" : ''}${val('frame') === 'bare' || isTextItem ? ", frame: 'bare'" : ''},
  description: ${q(desc)},
  ${numbers},
};

${headlineLines(title, example)}

// The bullets under the heading: what else to read from the ${isChart ? 'chart' : 'item'}. Keep the {metric|format} parts: they fill in the
// real numbers. A function of the metrics works too: export const note = (m) => \`- ...\`.
export const note = \`${noteLines.length ? `\n${noteLines.map((l) => `- ${l.replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}`).join('\n')}\n` : ''}\`;
${basis !== null ? `export const basis = ${q(basis)};\n` : ''}${wrap ? `\nconst wrapCss = ${tl(wrapCss)};\n` : ''}${extras.length ? `\n${extras.join('\n')}\n` : ''}
export default function Section({ data, metrics }) {
${body}
}
`;
}

// ---- the page map (page-map.json): the id goes in its tab's list; --files-only leaves the map alone
const atTop = opts.top === 'true' || flag('first') || (item.sits === 'top' && !val('top'));   // a summary (item.md "sits: top") goes first on its tab
let newMap = null;
if (!filesOnly) {
  const next = JSON.parse(JSON.stringify(pageMap));
  next.tabs ??= [];
  if (addTab) next.tabs.push({ id: addTab.id, label: addTab.label, sections: [] });   // a new tab goes last
  const t = next.tabs.find((x) => x.id === tab);
  t.sections ??= [];
  if (atTop) t.sections.unshift(id);
  else t.sections.push(id);
  newMap = mapText(next);
}

// ---- the analytic stub (no --slot)
const analysisFile = path.join(ANALYSIS, `${analysisName}.py`);
let analysisSrc = read(analysisFile);
if (stub) {
  const defs = new Set([...analysisSrc.matchAll(/^def\s+([A-Za-z_]\w*)/gm)].map((m) => m[1]));
  let fn = /^[a-z_]/.test(shortName) ? shortName : `section_${shortName}`;
  for (let i = 2; defs.has(fn); i++) fn = `${shortName}_${i}`;
  const need = Object.keys(slots).filter((k) => slots[k] !== null);
  const head = analysisSrc ? '' : `"""${analysisName.replace(/_/g, ' ')}: the analytics for this tab's sections (one function per section)."""\nfrom Shared.registry import section\n`;
  if (analysisSrc && !/from\s+Shared\.registry\s+import[^\n]*\bsection\b/.test(analysisSrc)) analysisSrc = `from Shared.registry import section\n${analysisSrc}`;
  if (isTextItem) {   // the one row of figures the text box reads: placeholders worked out from the table, to replace
    const figSlots = note.filter((s) => s.kind === 'figure');
    const nums = Object.keys(col).filter((c) => col[c].type === 'number');
    const texts = Object.keys(col).filter((c) => col[c].type === 'text');
    const kinds = [['sum', 0], ['count'], ['mean', 0], ['sum', 1], ['max', 0], ['min', 0]];
    let n = 0;
    const lines = figSlots.map((s) => {
      const key = s.name.replace(/-/g, '_');
      if (s.type === 'text') {
        const c = texts[0];
        return `        "${key}": ${c ? `str(d["${c}"].mode().iat[0]) if len(d) else ""` : '""'},   # ${c ? `the commonest ${c}` : 'a label'}: a placeholder`;
      }
      const [how, which] = kinds[n++ % kinds.length];
      const c = nums.length ? nums[(which ?? 0) % nums.length] : null;
      const expr = how === 'count' || !c ? 'int(len(d))' : `float(d["${c}"].${how}()) if len(d) else 0.0`;
      return `        "${key}": ${expr},   # ${how === 'count' || !c ? 'rows' : `${how} of ${c}`}: a placeholder`;
    });
    analysisSrc = `${analysisSrc ? analysisSrc.replace(/\s*$/, '\n') : head}\n\n@section("${id}", tables=[${tables.map((x) => `"${x}"`).join(', ')}])\ndef ${fn}(t):\n    """${title}: the one row of figures ${item.id}'s text box reads. Each is a placeholder; work out the real one\n    (a change on the year, a rank, a share). The same figures are the metrics, for the heading's {metric|format} parts."""\n    d = t.${table}\n    m = {\n${lines.join('\n')}\n    }\n    return {"data": {"rows": [m]}, "metrics": m}\n`;
  } else analysisSrc = `${analysisSrc ? analysisSrc.replace(/\s*$/, '\n') : head}\n\n@section("${id}", tables=[${tables.map((x) => `"${x}"`).join(', ')}])\ndef ${fn}(t):\n    """${title}. Not built yet: return one row per ${isChart ? 'point' : 'tile or table row'} with the keys ${need.join(', ')}.${optionalParts.length ? `\n    Optional parts, left out: ${optionalParts.join(', ')}. To use one, return it in every row and name it in\n    Src/Sections/${id}.visual.js (const ${optionalParts[0].replace(/-/g, '_')} = "${optionalParts[0]}";).\n    ` : ''}"""\n    # tables arrive filtered as t.<table> (pandas). ${item.recipe ? `Shaping: ${item.recipe}` : ''}\n    rows = []\n    return {"data": {"rows": rows}, "metrics": {}}\n`;
}

// ---- a report (optional)
let reportFile = null;
if (val('report')) {
  reportFile = path.join(ROOT, 'Reports', `${val('report')}.json`);
  if (!fs.existsSync(reportFile)) fail(`no report Reports/${val('report')}.json`);
  if (!Array.isArray(readJsonFile(reportFile).sections)) fail(`Reports/${val('report')}.json lists "tabs" or "reportTabs", not "sections"; add ${id} by hand`);
}

// ---- write, work out the rows once, then fill the visual's header with their columns
const visualFile = path.join(SECTIONS, `${id}.visual.js`);
const jsxFile = path.join(SECTIONS, `${id}.jsx`);
if (fs.existsSync(visualFile)) fail(`Src/Sections/${id}.visual.js already exists`);
const reportBefore = reportFile ? fs.readFileSync(reportFile, 'utf8') : null;
const analysisBefore = fs.existsSync(analysisFile) ? fs.readFileSync(analysisFile, 'utf8') : null;
const noteFile = path.join(SECTIONS, `${id}.visual-2.js`);
function undo() {   // a stop after the first write: everything put back as it was
  fs.rmSync(jsxFile, { force: true });
  fs.rmSync(visualFile, { force: true });
  fs.rmSync(noteFile, { force: true });
  if (newMap) fs.writeFileSync(MAP_FILE(), mapBefore);
  if (stub) (analysisBefore === null ? fs.rmSync(analysisFile, { force: true }) : fs.writeFileSync(analysisFile, analysisBefore));
  if (reportFile) fs.writeFileSync(reportFile, reportBefore);
}
fs.writeFileSync(jsxFile, sectionFile([]));
if (newMap) fs.writeFileSync(MAP_FILE(), newMap);
if (stub) fs.writeFileSync(analysisFile, analysisSrc);
if (reportFile) {
  const rep = readJsonFile(reportFile);
  rep.sections.push(id);
  fs.writeFileSync(reportFile, `${JSON.stringify(rep, null, 2)}\n`);
}

let result = {};
const shown = spawnSync(pythonCommand(), [path.join('Analysis', 'check.py'), '--show', id], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
try {
  result = JSON.parse(shown.stdout);
} catch {
  result = { error: (shown.stderr || shown.stdout || 'no output').trim().split('\n').slice(-2).join(' | ') };
}
const rows = Array.isArray(result.data?.rows) ? result.data.rows : [];
const metrics = result.metrics ?? {};
metricsKnown = metrics;
const warnings = [...warnings0];
if (result.error) warnings.push(`the numbers failed: ${result.error}`);
if (ownNote) warnings.push(ownNote);

// the visual: the item's script, its header naming the section id and the rows' columns
let made2 = null;
let checks = [];
if (isVisual) {
  const rowCols = [...new Set(rows.slice(0, 200).flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : [])))];
  const numeric = (c) => rows.some((r) => typeof r?.[c] === 'number');
  const named = new Set(Object.values(slots).flatMap((v) => v ?? []).filter((c) => c !== '*'));
  const cols = {};
  for (const s of note) {
    const v = slots[s.name];
    if (!v) continue;
    const figures = v.filter((c) => /^-?\d+(\.\d+)?$/.test(c));
    if (figures.length) notes.push(`slot ${s.name}: ${figures.join(', ')} is a number, not a column; a figure is a column of the rows (its first value): add it in Python`);
    const cs = v.flatMap((c) => (c === '*' ? rowCols.filter((x) => !named.has(x) && numeric(x)) : [c])).filter((c) => !/^-?\d+(\.\d+)?$/.test(c));
    if (cs.length) cols[s.name] = [...new Set(cs)];
  }
  const formats = {};
  if (ys.length && ys.every((c) => c === 'rows')) formats.value = ',';
  for (const s of note) if (s.kind === 'figure' && s.type === 'text' && cols[s.name]) formats[s.name] = 'text';   // a label figure shows as is
  try {
    if (isTextItem) {   // a text box: its folder's script, header filled here
      for (const c of Object.values(cols).flat()) if (rows.length && !rowCols.includes(c)) throw new Error(`column "${c}" is not in ${id} (its columns: ${rowCols.join(', ')})`);
      made2 = fillText(item.script, id, cols, formats, rows, note);
    } else made2 = LIB.scriptOf(LIB.get(item.id), { file: id, rows: rows.length ? rows : null, cols, formats });
  } catch (e) {
    undo();
    console.log(`STOP: ${e.message} (nothing was written)`);
    process.exit(1);
  }
  let text = made2.script;
  if (own) text = text.replace(/^\/\/ [A-Z]{2}-\d{2,} [^\n]*, copied from the design library\. Edit freely\./, `// own, started from ${item.id} ${item.name}. Edit freely.`);
  if (!isChart) text = text.replace(/(<div class="lib-panelhead">\s*<div>)\s*<h2>[\s\S]*?<\/h2>/, '$1');   // the section's title is the heading
  fs.writeFileSync(visualFile, text);
  made2.script = text;
  let samples = [];
  if (!isTextItem) { try { samples = LIB.sampleTexts(LIB.get(item.id)); } catch { samples = []; } }
  const run = LIB.CORE.run(text, { [id]: rows }, themeTokens(LIB.CORE), { words: LIB.sampleWords(), samples, basis });
  checks = run.checks.filter((c) => !/^MANUAL: /.test(c));
}
// LY-15's note: its folder's text.visual.js, header filled, reading the same rows
let noteMade = null;
if (wrap) {
  const rowCols = [...new Set(rows.slice(0, 200).flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : [])))];
  try {
    for (const c of Object.values(noteSlots).flat()) if (rows.length && !rowCols.includes(c)) throw new Error(`column "${c}" is not in ${id} (its columns: ${rowCols.join(', ')})`);
    noteMade = fillText(wrap.script, id, noteSlots, {}, rows, wrap.data);
  } catch (e) {
    undo();
    console.log(`STOP: LY-15's note: ${e.message} (nothing was written)`);
    process.exit(1);
  }
  fs.writeFileSync(noteFile, noteMade.script);
}
copyMaps();

const fmt = format[ys[0]] === '$short' ? 'compact' : format[ys[0]] === 'comma' ? 'int' : format[ys[0]] === '$comma' ? 'money' : 'short';
const pool = between
  ? [`{end_label|name}: {end|${fmt}}, {change|change} on {start_label|name} ({start|${fmt}}).`,
    ...(shape === 'waterfall' ? [`{largest_step_label|name} moved most: {largest_step|${fmt}}.`] : [])]
  : totals ? [] : isTime
  ? [`{latest|${fmt}} in {latest_label|month}, {change|change} {change_label|name}.`, `Highest: {largest_label|month}, with {largest|${fmt}}.`]
  : [`{largest_label|name} is largest, with {largest|${fmt}}${AGG === 'mean' ? '' : ' ({largest_share|pct:0} of the total)'}.`, `{smallest_label|name} is smallest, with {smallest|${fmt}}.`];
const given = val('note') ? val('note').split(/\s+\|\s+/).map((l) => l.trim()).filter(Boolean) : null;
const noteLines = isTextItem || wrap ? [] : (given ?? pool).filter((l) => [...l.matchAll(/\{([^{}|]+)\|/g)].every((m) => m[1].trim() in metrics));
if (given && noteLines.length < given.length) warnings.push(`--note lines using metrics this section lacks were left out (metrics: ${Object.keys(metrics).join(', ') || 'none'})`);
fs.writeFileSync(jsxFile, sectionFile(noteLines));

// ---- what was written, the words to write, and every MANUAL, info, note and check line
const say = (s) => console.log(s);
const vrel = `Src/Sections/${id}.visual.js`;
say(`${id}: Src/Sections/${id}.jsx and ${vrel}${wrap ? ` and Src/Sections/${id}.visual-2.js (the note)` : ''} (${item.id} ${item.name}${tab ? `, tab ${tab}` : ''}${addTab ? ', a new tab' : ''}${filesOnly ? ', not listed in page-map.json' : ''})`);
if (isTextItem && stub) say(`  its one row of figures: ${id}'s function in Analysis/${path.basename(analysisFile)} (figure, figure_2 ...: placeholders)`);
else if (stub) say(`  write its numbers: ${path.basename(analysisFile)} in Analysis/ (rows with the columns ${Object.keys(slots).join(', ')})`);
if (did) say(`  numbers: ${did}`);
if (made2) {
  say(`Its visual's header (${vrel}):`);
  const lines = made2.script.split('\n');
  for (const l of lines.slice(0, LIB.CORE.header(made2.script).lines)) if (l.trim()) say(`  ${l}`);
}
say('Words to write:');
say(`  title: ${title} (Src/Sections/${id}.jsx, headline)`);
for (const l of noteLines) say(`  note: - ${l}`);
if (basis) say(`  basis: ${basis}`);
if (isVisual) say(`  column words: the visual shows h.title(<column>) ("paid_amount" as "Paid amount"); write the reader's words in ${vrel} where they differ`);
if (!filesOnly) for (const a of recordStandardCards(lib)) say(`  card frame: ${a}: that card stays in the standard card (recorded in page-map.json card_frames as "standard")`);
for (const w of warnings) say(`  check: ${w}`);
for (const c of checks) say(`check: ${id}.visual.js: ${c}`);
for (const n of [...notes, ...(made2?.notes ?? [])]) say(`note: ${n}`);
for (const i of made2?.info ?? []) say(`info: ${i}`);
for (const m of made2?.manual ?? []) say(`MANUAL: ${m} - edit ${vrel} (the const's line), and give the rows that column: meta x or y in Src/Sections/${id}.jsx`);
for (const [slot, what] of manual) {
  if (slot === 'numbers') say(`MANUAL: numbers - edit Analysis/${analysisName}.py: ${what}`);
  else say(`MANUAL: ${slot} - ${what}; give it a ${kindOf[slot]?.kind === 'text' ? 'text' : 'number'} column of ${table}: in Src/Sections/${id}.jsx add it to meta (${kindOf[slot]?.kind === 'text' ? 'x or keys' : 'y'}), then in ${vrel} set const ${slot.replace(/-/g, '_')} to that column${rules[slot] ? `. Work it out first: ${rules[slot]} (a column of its own, in a Pipeline script or Analysis/${analysisName}.py)` : ''}`);
}
for (const m of noteMade?.manual ?? []) say(`MANUAL: ${m} - edit Src/Sections/${id}.visual-2.js`);
for (const i of noteMade?.info ?? []) say(`info: ${id}.visual-2.js: ${i}`);
for (const n of noteMade?.notes ?? []) say(`note: ${id}.visual-2.js: ${n}`);
if (isTextItem || wrap) say(`MANUAL: the sentences are the library's sample wording - rewrite them in Src/Sections/${id}.visual${wrap ? '-2' : ''}.js, true for every filter choice; its figures come from the row (h.first(rows, figure)), never typed.`);
if (isTextItem && stub) say(`MANUAL: the figures are placeholders (a total, a count, an average) - edit Analysis/${analysisName}.py: work out the ones the sentences need in ${id}'s function (the one row it returns).`);
if (atTop) say(`  placed first on ${tab ? `tab ${tab}` : 'the page'}`);
if (filesOnly) say(`  page-map.json not touched: list ${id} in a tab's "sections", then npm run check`);
