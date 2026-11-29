// npm run new-section: writes one section file from a design library item (or a blank one). Usage: npm run
// new-section -- --help. Never overwrites anything.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, pythonCommand, readJsonFile } from './py.mjs';
import { findLibrary, itemJs } from './library.mjs';
import { SAMPLE_WORDS, checkSlots, fillChart, seriesPerSlot } from '../Src/Lib/fill.js';
import { typeOf } from '../Src/Filters/kinds.js';

const SECTIONS = path.join(ROOT, 'Src', 'Sections');
const INDEX = path.join(SECTIONS, 'index.js');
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
npm run new-section -- NAME --use <LY-10 to LY-14> --page <tab> --tables <table> [--top]     a text section
npm run new-section -- NAME --use LY-15 [--chart <CT id>] --page <tab> --tables <table> --slot ...   a chart with words beside it

Writes Src/Sections/sN_NAME.jsx: the library item wired to the table's columns, a title and a note, and adds it to
Src/Sections/index.js. Prints the lines to reword.

  --slot SLOT=COL[,COL]   which column fills a slot (the item's data: line in the library index); a number for a
                          figure (--slot target=80); the column "rows" counts rows. --own html takes several text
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
  --top (no number)       puts the section first on its tab (a summary); --frame bare: no card around it
  Text items (LY-10 summary with findings, LY-11 change-why-act, LY-12 summary band, LY-13 findings list, LY-14
  callout): no chart; their figure spots are filled from an analytic stub in Analysis/<tab>.py (metrics figure,
  figure_2 ...) and their sentences are yours to write from those metrics. LY-15 wraps a chart (--chart, default a
  blank chart) with words beside it.

Every section gets a headline (its title, shown as the heading): it starts as the title; make it the finding.
No --slot: the copy plus an analytic stub in Analysis/<tab>.py returning rows with the required slot names as keys.`;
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
const OWN = {
  chart: {
    id: 'own-chart', type: 'chart', name: 'own chart', recipe: '',
    data: [{ name: 'label', kind: 'text', count: 'one' }, { name: 'value', kind: 'number', count: 'one or more' }],
    html: '<div class="chart" data-echart><script type="application/json">{"legend":{"top":0,"right":0},"grid":{"left":8,"right":8,"top":40,"bottom":8,"containLabel":true},"xAxis":{"slot":"label","type":"category","data":["Group A","Group B"]},"yAxis":{"type":"value"},"series":[{"slot":"value","type":"bar","barMaxWidth":64,"label":{"show":true,"position":"top"},"data":[60,45]}]}</script></div>\n<p class="basis">What is measured, the period and the basis.</p>',
  },
  html: {
    id: 'own-html', type: 'table', name: 'own html', recipe: '',
    data: [{ name: 'label', kind: 'text', count: 'one or more' }, { name: 'value', kind: 'number', count: 'one or more' }],
    html: '<div class="lib-panel">\n<p class="cap">Caption: the measure and the period</p>\n<table class="lib-table">\n<thead><tr><th class="left" data-slot="label">Label</th><th data-slot="value">Value</th></tr></thead>\n<tbody data-rows>\n<tr><td class="left" data-slot="label">Group A</td><td data-slot="value">60</td></tr>\n</tbody>\n</table>\n<p class="lib-source">Sample values</p>\n</div>',
  },
};
// the text items: no chart of their own; their figure spots are filled from the section's metrics
const TEXT_ITEMS = ['LY-10', 'LY-11', 'LY-12', 'LY-13', 'LY-14'];
let item;
let wrap = null;   // LY-15: the chart item goes inside it
if (val('own')) {
  item = OWN[val('own')];
  if (!item) fail('--own takes chart or html');
} else {
  const id = val('use').toUpperCase();
  if (!/^(CT|TB|HC|LY)-\d\d$/.test(id)) fail(`--use takes a chart, table, hero card or text item id (CT-34, TB-09, HC-15, LY-10), not "${val('use')}"`);
  if (/^LY-/.test(id) && !TEXT_ITEMS.includes(id) && id !== 'LY-15') fail(`${id} is a page layout, not a section; the text items are ${TEXT_ITEMS.join(', ')} and LY-15 (a chart with words beside it)`);
  const lib = findLibrary(val('library'));
  item = itemJs(lib, [id, '--json'])[0];
  if (!item) fail(`no item ${id} in the library`);
  if (id === 'LY-15') {   // words beside a chart: the chart is an item of its own, wrapped in LY-15's markup
    wrap = item;
    const c = val('chart')?.toUpperCase();
    if (c) {
      if (!/^CT-\d\d$/.test(c)) fail(`--chart takes a chart id (CT-20 ...), not "${val('chart')}"`);
      item = itemJs(lib, [c, '--json'])[0];
      if (!item || item.type !== 'chart' || item.draw) fail(`${c} is not an ECharts chart in the library (LY-15 wraps one)`);
    } else item = OWN.chart;
  }
  // a map it draws (the library's support/maps/<name>.js): copied once into Src/Lib/maps/ and imported by the section file,
  // which sets window.ItemMaps; Item.jsx registers it with the page's ECharts before drawing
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
if (isTextItem && slotArgs.length) console.log(`new-section: --slot ignored: a text item has no slots; its figures come from the metrics of its analytic`);
if (isTextItem) slotArgs.length = 0;
const isDraw = Boolean(item.draw);   // a freeform item: any drawing library, one draw function (no ECharts option)
const isChart = item.type === 'chart' && !isDraw;
const note = item.data ?? [];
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
let ownNote = null;
if ((val('own') || item.id === 'own-chart') && !slotArgs.length) {   // a blank section: a text column with few values, and the first number column
  const few = Object.keys(col).filter((c) => col[c].type === 'text' && col[c].distinct > 1 && col[c].distinct <= 30).sort((p, q) => col[p].distinct - col[q].distinct);
  const text = few[0] ?? Object.keys(col).find((c) => ['month', 'date'].includes(col[c].type));   // never a near-unique id
  if (!text) ownNote = 'no text column with few values to group by: one row per measure for now; set slots.label and meta.x';
  const num = Object.keys(col).find((c) => col[c].type === 'number');
  if (text) slots.label = [text];
  slots.value = [AGG === 'count' || !num ? 'rows' : num];
}
let stub = !Object.keys(slots).length && !measure && !between;
// a column that is not there, or of the wrong kind: that slot stays on sample data
for (const s of note.filter((x) => slots[x.name])) {
  const bad = slots[s.name].filter((c) => !/^-?\d+(\.\d+)?$/.test(c) && c !== '*' && (s.kind === 'number' ? !isNumCol(c) : !col[c]));
  if (!bad.length) continue;
  const c = bad[0];
  manual.push([s.name, `"${c}" is ${col[c] ? `${col[c].type}, not ${s.kind === 'text' ? 'text' : 'a number'}` : `not a column of ${table}`}; put a ${s.kind === 'text' ? 'text' : 'number'} column of ${table} in slots.${s.name}${s.kind === 'text' ? ' and meta.x' : ' and meta.y'}`]);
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
const pointChart = isChart && /"slot":\s*"[^":=]*,[^"]*"/.test(String(item.html));
let layout = null;
if (!shape && !between && !BY) {
  if (figureOnly) layout = 'one';
  else if (!X && (pointChart || !note.some((s) => s.kind === 'text'))) layout = 'rows';
}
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
    if (s.kind === 'figure' && !col[c]) continue;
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
if (stub) for (const s of note) if (s.kind !== 'figure' && !optionalParts.includes(s.name)) slots[s.name] = [s.name];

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
const indexSrc = read(INDEX);
if (!indexSrc) fail('Src/Sections/index.js not found (run this inside a dashboard folder)');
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
const fillBlock = (block, body) => block.slice(0, block.indexOf('[') + 1) + body + block.slice(block.lastIndexOf(']'));
const tabsBlock = /export\s+const\s+tabs\s*=\s*\[([\s\S]*?)\]\s*;/.exec(indexSrc);
const tabIds = tabsBlock ? [...tabsBlock[1].matchAll(/id\s*:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]) : [];
const defaultBlock = /export\s+default\s+\[([\s\S]*?)\]\s*;/.exec(indexSrc);
const hasSections = defaultBlock ? /[A-Za-z_]/.test(defaultBlock[1].replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')) : sectionFiles.length > 0;
const page = val('page') ? slug(val('page')) : null;
let tab = null;
let addTab = null;
if (tabIds.length) {
  tab = page ?? tabIds[0];
  if (!tabIds.includes(tab) && !flag('new-tab')) fail(`no tab "${tab}" (tabs: ${tabIds.join(', ')}); add --new-tab to make it`);
  if (!tabIds.includes(tab)) addTab = tab;
} else if (page && !hasSections) (tab = page), (addTab = page);
const analysisName = page ?? tab ?? 'overview';
if (['server', 'check', 'precompute'].includes(analysisName) || analysisName.startsWith('_')) fail(`"${analysisName}" can't be a tab name (it's reserved)`);
const config = readJsonFile(path.join(ROOT, 'dashboard.config.json'));
// a one-value filter on the column the section compares would leave one bar: the section ignores it. A multi-select,
// a date range or a search on that column narrows the comparison instead, so those are kept (Src/Filters/kinds.js)
const ignore = X && !flag('keep-filter')
  ? Object.entries(config.filters ?? {}).filter(([k, f]) => !k.startsWith('_') && typeOf(f ?? {}) === 'choice' && [X].includes(f?.column ?? k)).map(([k]) => k)
  : [];

// ---- the copy
const tl = (s) => `\`${String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
let option = null;
let keyHtml = null;
let basis = null;
let html = null;
const block = String(item.html).replace(/^\s*<div data-item="[^"]*">\s*/, '').replace(/\s*<\/div>\s*$/, '');
let template = null;
let drawJs = null;
if (isChart || isDraw) {
  keyHtml = /<div class="key"[^>]*>([\s\S]*?)<\/div>/.exec(block)?.[1]?.trim() ?? null;
  basis = decode(/<p class="basis"[^>]*>([\s\S]*?)<\/p>/.exec(block)?.[1] ?? '') || null;
}
if (isChart) {
  option = JSON.parse(/<script type="application\/json">([\s\S]*?)<\/script>/.exec(block)?.[1] ?? '{}');
} else if (isDraw) {
  // the data's shape (every slot, a list where a slot takes several columns; figures); its rows are filled at every draw
  const sample = JSON.parse(/<script type="application\/draw\+json">([\s\S]*?)<\/script>/.exec(block)?.[1] ?? '{}');
  template = {
    names: Object.fromEntries(Object.entries(sample.names ?? {}).map(([k, v]) => [k, Array.isArray(v) ? [] : null])),
    figures: Object.fromEntries(Object.keys(sample.figures ?? {}).map((k) => [k, null])),
    rows: [],
  };
  // the item's registration becomes this file's own function: (window.ItemDraw ...)['CT-38'] = function (...) -> function draw(...)
  const reg = /\(\s*window\.ItemDraw\s*=\s*window\.ItemDraw\s*\|\|\s*\{\s*\}\s*\)\s*\[\s*['"][A-Z]{2}-\d{2,}['"]\s*\]\s*=\s*function\s*\w*\s*\(/;
  const js = String(item.js ?? '').trim();
  drawJs = reg.test(js) ? js.replace(reg, 'function draw(').replace(/\}\s*;\s*$/, '}')
    : `${js}\nconst draw = (el, data, theme) => window.ItemDraw?.['${item.id}']?.(el, data, theme);`;
} else if (!isTextItem) {
  html = block.replace(/(<div class="lib-panelhead">\s*<div>)\s*<h2>[\s\S]*?<\/h2>/, '$1');   // the section's title is the heading
}
const blockOf = (it) => String(it.html).replace(/^\s*<div data-item="[^"]*">\s*/, '').replace(/\s*<\/div>\s*$/, '');
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const SPOT = (name) => new RegExp(`(<(\\w+)[^>]*\\bdata-spot="${name}"[^>]*>)([\\s\\S]*?)(<\\/\\2>)`);
/** A text item's block as the body of a template literal: each figure spot filled by fill(spot) (a JS expression),
 *  the headline spot (if any) replaced by ${head(m)}; returns { body, head, figures, texts }. */
function textTemplate(markup, fill) {
  let body = esc(markup);
  const figures = [...body.matchAll(/data-spot="(figure(?:-\d+)?)"/g)].map((m) => m[1]);
  for (const f of figures) body = body.replace(SPOT(f), (all, open, tag, inner, close) => `${open}\${${fill(f)}}${close}`);
  let head = null;
  const h = SPOT('headline').exec(body);
  if (h) {
    head = h[3].trim();
    body = body.replace(SPOT('headline'), (all, open, tag, inner, close) => `${open}\${head(m)}${close}`);
  }
  const texts = [...markup.matchAll(/data-spot="((?:kicker|headline|text|bullets|footnote)(?:-\d+)?)"/g)].map((m) => m[1]);
  return { body, head, figures, texts };
}
const MONEY_COL = (c) => MONEY.test(String(c ?? ''));

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (v) => (/^\d{4}-\d{2}$/.test(v) ? `${MON[Number(v.slice(5)) - 1]} ${v.slice(0, 4)}` : v);
const title = val('title') ?? (between ? `${nameOf(ys[0])}, ${when(between.a)} to ${when(between.b)}${X ? ` by ${X.replace(/_/g, ' ')}` : ''}` : totals ? human(shortName) : `${ys.length ? nameOf(ys[0]) : human(shortName)}${X ? ` by ${period ?? String(X).replace(/_/g, ' ')}` : ''}${BY ? ` and ${BY.replace(/_/g, ' ')}` : ''}`);
const desc = val('desc') ?? (isTextItem ? `${title}: ${item.name}, its figures from its analytic` : `${title}, ${{ sum: 'summed', mean: 'averaged', count: 'counted' }[AGG]}, as ${item.name}`);
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const list = (xs) => `[${xs.map(q).join(', ')}]`;
const wire = (o) => (!Object.keys(o).length ? '{}' : `{ ${Object.entries(o).map(([k, v]) => `${/^[a-z_$][\w$]*$/i.test(k) ? k : q(k)}: ${Array.isArray(v) ? (v.length === 1 && !kindOf[k]?.count?.includes('more') ? lit(v[0]) : `[${v.map(lit).join(', ')}]`) : lit(v)}${v === null ? ' /* MANUAL: not filled yet */' : ''}`).join(', ')} }`);
const lit = (v) => (v === null ? 'null' : typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(String(v)) ? String(v) : q(v));

function jsOf(v, ind = '') {
  const pad = `${ind}  `;
  const key = (k) => (/^[a-z_$][\w$]*$/i.test(k) ? k : JSON.stringify(k));
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    if (v.every((x) => x === null || typeof x !== 'object')) {
      const parts = v.map((x) => JSON.stringify(x));
      const one = `[${parts.join(', ')}]`;
      if (one.length <= 90) return one;
      const lines = [];
      for (let i = 0; i < parts.length; i += 10) lines.push(pad + parts.slice(i, i + 10).join(', '));
      return `[\n${lines.join(',\n')},\n${ind}]`;
    }
    return `[\n${v.map((x) => pad + jsOf(x, pad)).join(',\n')},\n${ind}]`;
  }
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (!keys.length) return '{}';
    const one = `{ ${keys.map((k) => `${key(k)}: ${jsOf(v[k], pad)}`).join(', ')} }`;
    if (one.length <= 90 && !one.includes('\n')) return one;
    return `{\n${keys.map((k) => `${pad}${key(k)}: ${jsOf(v[k], pad)}`).join(',\n')},\n${ind}}`;
  }
  return JSON.stringify(v);
}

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

/** LY-15's words beside the chart: its side panel, figures filled from the section's own metrics. */
function sideHtml() {
  const side = /<div class="nc-side">[\s\S]*?<\/div>/.exec(blockOf(wrap))?.[0] ?? '<div class="nc-side"></div>';
  const nums = Object.keys(metricsKnown).filter(numberMetric);
  const t = textTemplate(side, (f) => {
    const k = nums[(f === 'figure' ? 0 : Number(f.split('-')[1]) - 1) % Math.max(1, nums.length)];
    return k ? `w.esc(${wordFn(k, ys[0])}(m.${k}))` : `'n/a'`;
  });
  const body = t.head ? t.body.replace('${head(m)}', t.head) : t.body;
  return { body, figures: t.figures, texts: t.texts };
}

/** A text item's section file (LY-10 to LY-14). */
function textSectionFile() {
  const t = textTemplate(blockOf(item), (f) => `w.esc(${FIG_WORDS[f] ?? 'w.number'}(m.${f.replace('-', '_')}))`);
  const bare = true;
  return `// ${title}: ${item.id} ${item.name}, copied from the design library. Change anything in this file.
// The numbers are worked out in Python by its analytic in Analysis/${analysisName}.py (the metrics figure, figure_2 ...).
// The words are yours: write each sentence from the metrics with Src/Lib/words.js, so it stays true for every filter
// choice (rose or fell, above or below, the place chosen). The library's sample wording below is flagged MANUAL by
// npm run check until it is replaced.
import Item from '../Components/Item.jsx';
import * as w from '../Lib/words.js';

export const meta = {
  id: '${id}', title: ${q(title)}${tab ? `, tab: '${tab}'` : ''}, use: '${item.id}', library: 'none'${bare ? ", frame: 'bare'" : ''},
  description: ${q(desc)},
  tables: ${list(tables)},
};
${t.head ? `
// The item's headline sentence (HTML, its figures in spans); the section's heading is the same words as plain text.
const head = (m) => \`${t.head}\`;
export const headline = (m) => w.plain(head(m));
` : `\n${headlineLines(title, '{figure|compact} ...')}\n`}
// The item's block, its figure spots filled from the metrics at every filter change.
export const html = (m) => \`${t.body}\`;
${item.css ? `\nconst css = ${tl(item.css)};\n` : ''}
export default function Section({ data, metrics }) {
  return <Item use="${item.id}" html={html}${item.css ? ' css={css}' : ''} rows={data.rows} slots={{}} metrics={metrics} />;
}
`;
}
// the format each figure spot prints in, matching what the analytic stub puts there (figure: a total, figure_2: a count ...)
const FIG_WORDS = {};

function sectionFile(noteLines) {
  if (isTextItem) return textSectionFile();
  const numbers = stub ? `tables: ${list(tables)}` : [
    `tables: ${list([table])}`, X ? `x: ${q(X)}` : null, period ? `period: ${q(period)}` : null,
    ys.length && !(AGG === 'count' && ys[0] === 'rows' && ys.length === 1) ? `y: ${list(ys)}` : null, `agg: ${q(AGG)}`, BY ? `by: ${q(BY)}` : null,
    keys.length ? `keys: ${list(keys)}` : null,
    top ? `top: ${top}` : null, totals ? "shape: 'totals'" : shape ? `shape: ${q(shape)}` : layout ? `shape: ${q(layout)}` : null,
    between ? `compare: ${q(`${between.col}=${between.a},${between.b}`)}` : null,
    ignore.length ? `ignore: ${list(ignore)}` : null,
  ].filter(Boolean).join(', ');
  const visual = isChart
    ? `const chart = ${jsOf(option)};`
    : isDraw
      ? `// The data draw gets: { names, figures, rows }, every row keyed by slot name. This is its shape; the rows are filled\n// from the section's data at every draw (each filter change), with names in the words set above.\nconst template = ${jsOf(template)};\n// Its drawing library (${item.library}), loaded once by the page.\nconst scripts = ${list(item.scripts ?? [])};\n\n${drawJs}`
      : `const html = ${tl(html)};`;
  const extras = [
    keyHtml ? `const keyHtml = ${tl(keyHtml)};` : null,
    item.css ? `const css = ${tl(item.css)};` : null,
    item.js && !isDraw ? `const script = ${tl(item.js)};` : null,
  ].filter(Boolean);
  const example = (() => {
    const first = [...(noteLines ?? [])].find(Boolean);
    return first ? first.replace(/\.$/, '').replace(/'/g, "\\'") : `${title} ...`;
  })();
  const props = [
    `use="${item.id}"`, isChart ? 'chart={chart}' : isDraw ? 'draw={draw} template={template} scripts={scripts}' : 'html={html}', keyHtml ? 'keyHtml={keyHtml}' : null, item.css ? 'css={css}' : null,
    item.js && !isDraw ? 'script={script}' : null, basis !== null ? 'basis={basis}' : null,
  ].filter(Boolean).join(' ');
  const libName = isChart ? 'echarts' : isDraw ? String(item.library ?? 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'other' : 'none';
  const side = wrap ? sideHtml() : null;
  const wrapCss = wrap ? `${wrap.css ?? ''}
[data-item="LY-15"] .nc .nc-chart .chart { flex: 1; min-height: 260px; }
[data-item="LY-15"] .nc > [data-item="LY-15"] { flex: 1 1 220px; min-width: 0; max-width: 30em; }` : null;
  const itemLine = `<Item ${props} rows={data.rows} slots={slots} names={names} format={format} metrics={metrics} />`;
  const body = wrap ? `  return (
    <div data-item="LY-15">
      <style>{wrapCss}</style>
      <section className="nc">
        <div className="nc-chart" data-spot="chart">
          ${itemLine}
        </div>
        <Item use="LY-15" html={html} rows={[]} slots={{}} metrics={metrics} />
      </section>
    </div>
  );` : `  return ${itemLine};`;
  return `// ${title}: ${wrap ? `${item.id} ${item.name} inside LY-15 note-beside-chart` : `${item.id} ${item.name}`}, ${val('own') || (wrap && !val('chart')) ? 'a blank item' : 'copied from the design library'}. Change anything in this file.
// The numbers are worked out in Python ${stub ? `by its analytic in Analysis/${analysisName}.py` : 'from the meta (tables, x, y, agg ...)'}. At every draw the
${isDraw ? '// rows go to function draw below (it is called again at every filter change); the drawing is yours to edit.' : `// data lists in the ${isChart ? 'chart' : 'html'} below are refilled; names, colours, labels and axis settings stay as written.`}
${item.recipe ? `// Shaping (the library's recipe): ${item.recipe}\n` : ''}import Item from '../Components/Item.jsx';${(item.maps ?? []).map((n) => `
import '../Lib/maps/${n}.js';   // the map it draws, loaded once by the page`).join('')}
import * as w from '../Lib/words.js';

export const meta = {
  id: '${id}', title: ${q(title)}${tab ? `, tab: '${tab}'` : ''}, use: '${wrap ? wrap.id : item.id}', library: '${libName}'${val('size') === 'half' ? ", size: 'half'" : ''}${val('frame') === 'bare' ? ", frame: 'bare'" : ''},
  description: ${q(desc)},
  ${numbers},
};

// Which column fills which slot of the item; the words readers see for a column; number formats.
export const slots = ${wire(slots)};
export const names = ${wire(names)};
export const format = ${wire(format)};

${headlineLines(title, example)}

// The bullets under the heading: what else to read from the ${isChart ? 'chart' : 'item'}. Keep the {metric|format} parts: they fill in the
// real numbers. A function of the metrics works too: export const note = (m) => \`- ...\`.
export const note = \`${noteLines.length ? `\n${noteLines.map((l) => `- ${l.replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}`).join('\n')}\n` : ''}\`;
${basis !== null ? `export const basis = ${q(basis)};\n` : ''}${side ? `
// The words beside the chart: LY-15's side panel. Its figures come from this section's metrics; its sentences are the
// library's sample wording (flagged MANUAL by npm run check) until written from the metrics with Src/Lib/words.js.
export const html = (m) => \`${side.body}\`;
const wrapCss = ${tl(wrapCss)};
` : ''}
${visual}
${extras.length ? `\n${extras.join('\n')}\n` : ''}
export default function Section({ data, metrics }) {
${body}
}
`;
}

// ---- the registry (index.js)
const atTop = opts.top === 'true' || flag('first');
let newIndex = null;
if (defaultBlock) {
  let src = indexSrc;
  const importsFound = [...src.matchAll(/^import[^\n]*\n/gm)];
  const lead = /^(?:\s*\/\/[^\n]*\n)*/.exec(src)[0].length;
  const at = importsFound.length ? importsFound.at(-1).index + importsFound.at(-1)[0].length : lead;
  src = `${src.slice(0, at)}import * as ${id} from './${id}.jsx';\n${src.slice(at)}`;
  if (addTab) {
    const tb = /export\s+const\s+tabs\s*=\s*\[([\s\S]*?)\]\s*;/.exec(src);
    if (tb) {
      const inner = tb[1].replace(/\s+$/, '');
      const sep = inner.trim() && !inner.trim().endsWith(',') ? ',' : '';
      src = src.slice(0, tb.index) + fillBlock(tb[0], `${inner}${sep}\n  { id: '${addTab}', label: '${human(addTab)}' },\n`) + src.slice(tb.index + tb[0].length);
    }
  }
  const db = /export\s+default\s+\[([\s\S]*?)\]\s*;/.exec(src);
  const inner = db[1].replace(/\s+$/, '');
  const bare = inner.replace(/\/\/.*$/gm, '').trim();
  if (atTop) {   // before the first section of its tab (or first of all on a page without tabs)
    const listed = [...inner.matchAll(/^\s*(s\d+_[a-z0-9_]+)\s*,?\s*$/gm)].map((m) => m[1]);
    const tabOfFile = (sid) => /\btab:\s*['"]([^'"]+)['"]/.exec(read(path.join(SECTIONS, `${sid}.jsx`)))?.[1] ?? null;
    const before = listed.find((sid) => !tab || tabOfFile(sid) === tab);
    const lines = inner.split('\n');
    const at = before ? lines.findIndex((l) => new RegExp(`^\\s*${before}\\s*,?\\s*$`).test(l)) : -1;
    if (at >= 0) lines.splice(at, 0, `  ${id},`);
    else lines.push(`${bare && !bare.endsWith(',') ? ',' : ''}\n  ${id},`);
    src = src.slice(0, db.index) + fillBlock(db[0], `${lines.join('\n')}\n`) + src.slice(db.index + db[0].length);
  } else src = src.slice(0, db.index) + fillBlock(db[0], `${inner}${bare && !bare.endsWith(',') ? ',' : ''}\n  ${id},\n`) + src.slice(db.index + db[0].length);
  newIndex = src;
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
  if (isTextItem) {   // the figures the item's spots show: placeholders worked out from the table, to replace with the real ones
    const figs = [...blockOf(item).matchAll(/data-spot="(figure(?:-\d+)?)"/g)].map((m) => m[1]);
    const nums = Object.keys(col).filter((c) => col[c].type === 'number');
    const kinds = [['sum', 0], ['count'], ['mean', 0], ['sum', 1], ['max', 0], ['min', 0]];
    const lines = figs.map((f, i) => {
      const [how, which] = kinds[i % kinds.length];
      const c = nums.length ? nums[(which ?? 0) % nums.length] : null;
      FIG_WORDS[f] = how === 'count' || !c ? 'w.number' : MONEY_COL(c) ? (how === 'sum' ? 'w.compact' : 'w.money') : 'w.number';
      const expr = how === 'count' || !c ? `int(len(d))` : `float(d["${c}"].${how}())`;
      return `            "${f.replace('-', '_')}": ${expr},   # ${how === 'count' || !c ? 'rows' : `${how} of ${c}`}: a placeholder`;
    });
    analysisSrc = `${analysisSrc ? analysisSrc.replace(/\s*$/, '\n') : head}\n\n@section("${id}", tables=[${tables.map((x) => `"${x}"`).join(', ')}])\ndef ${fn}(t):\n    """${title}: the figures ${item.id}'s sentences need. Each is a placeholder; work out the real one (a\n    change on the year, a rank, a share) and add any other metric the sentences use."""\n    d = t.${table}\n    return {\n        "data": {"rows": []},\n        "metrics": {\n${lines.join('\n')}\n        },\n    }\n`;
  } else analysisSrc = `${analysisSrc ? analysisSrc.replace(/\s*$/, '\n') : head}\n\n@section("${id}", tables=[${tables.map((x) => `"${x}"`).join(', ')}])\ndef ${fn}(t):\n    """${title}. Not built yet: return one row per ${isChart ? 'point' : 'tile or table row'} with the keys ${need.join(', ')}.${optionalParts.length ? `\n    Optional parts, left out: ${optionalParts.join(', ')}. To use one, return it in every row and add it to slots in\n    Src/Sections/${id}.jsx (${optionalParts[0]}: '${optionalParts[0]}').\n    ` : ''}"""\n    # tables arrive filtered as t.<table> (pandas). ${item.recipe ? `Shaping: ${item.recipe}` : ''}\n    rows = []\n    return {"data": {"rows": rows}, "metrics": {}}\n`;
}

// ---- a report (optional)
let reportFile = null;
if (val('report')) {
  reportFile = path.join(ROOT, 'Reports', `${val('report')}.json`);
  if (!fs.existsSync(reportFile)) fail(`no report Reports/${val('report')}.json`);
  if (!Array.isArray(readJsonFile(reportFile).sections)) fail(`Reports/${val('report')}.json lists "tabs" or "reportTabs", not "sections"; add ${id} by hand`);
}

// ---- write, then fill the copy with the real numbers once
fs.writeFileSync(path.join(SECTIONS, `${id}.jsx`), sectionFile([]));
if (newIndex) fs.writeFileSync(INDEX, newIndex);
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
const rows = result.data?.rows ?? [];
if (!stub && rows.length) {
  const have = new Set(rows.flatMap((r) => Object.keys(r)));
  for (const [k, v] of Object.entries(slots)) {
    const missing = (v ?? []).filter((c) => typeof c === 'string' && c !== '*' && !/^-?\d+(\.\d+)?$/.test(c) && !have.has(c));
    if (!missing.length) continue;
    manual.push([k, `the numbers worked out have no column "${missing[0]}" (they have ${[...have].join(', ')})`]);
    slots[k] = null;
  }
}
const metrics = result.metrics ?? {};
metricsKnown = metrics;
const warnings = [...warnings0];
if (result.error) warnings.push(`the numbers failed: ${result.error}`);
if (isChart && !stub) {   // several series sharing a slot that takes one column: the column fills each of them
  for (const [k, n] of Object.entries(seriesPerSlot(option))) {
    if (n > 1 && slots[k] && slots[k].length === 1 && slots[k][0] !== '*' && ['one', 'optional'].includes(kindOf[k]?.count)) slots[k] = Array(n).fill(slots[k][0]);
  }
}
if (ownNote) warnings.push(ownNote);
if (isChart) warnings.push(...fillChart(option, stub ? [] : rows, { slots: Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, v === null ? null : v.length === 1 && !kindOf[k]?.count?.includes('more') ? v[0] : v])), names, format }, { first: true }));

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
fs.writeFileSync(path.join(SECTIONS, `${id}.jsx`), sectionFile(noteLines));

// ---- what to reword
const say = (s) => console.log(s);
say(`${id}: Src/Sections/${id}.jsx (${item.id} ${item.name}${tab ? `, tab ${tab}` : ''}${addTab ? ', a new tab' : ''})`);
if (isTextItem) say(`  its figures: ${id}'s function in Analysis/${path.basename(analysisFile)} (metrics figure, figure_2 ...)`);
else if (stub) say(`  write its numbers: ${path.basename(analysisFile)} in Analysis/ (rows with the columns ${Object.keys(slots).join(', ')})`);
if (did) say(`  numbers: ${did}`);
say('Reword in that file:');
say(`  title: ${title}`);
for (const l of noteLines) say(`  note: - ${l}`);
for (const [c, n] of Object.entries(names)) if (!['base', 'rise', 'fall', 'total', 'key', 'share'].includes(c) && (n === human(c) || n === nameOf(c))) say(`  names: ${c} shows as "${n}" (column words; write the reader's)`);
if (basis) say(`  basis: ${basis}`);
for (const a of isChart ? ['xAxis', 'yAxis'].flatMap((k) => [].concat(option[k] ?? [])) : []) if (a?.name) say(`  axis name: ${a.name}`);
const literals = [];
const walk = (x) => {
  if (Array.isArray(x)) x.forEach(walk);
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (k !== 'data') (k === 'formatter' && typeof v === 'string' && !v.includes('{') ? literals.push(v) : walk(v));
};
walk(option);
for (const l of new Set(literals)) say(`  label: ${l}`);
if (html) for (const w of SAMPLE_WORDS) for (const m of html.matchAll(new RegExp(`>([^<>]*${w}[^<>]*)<`, 'g'))) say(`  html: ${m[1].trim()}`);
for (const w of warnings.filter((x) => !x.includes("(MANUAL)"))) say(`  check: ${w}`);
for (const n of notes) say(`  note: ${n}`);
const yList = (xs) => `y: [${xs.map((c) => `'${c}'`).join(', ')}]`;
for (const [slot, what] of manual) {
  const file = slot === 'numbers' ? `Analysis/${analysisName}.py` : `Src/Sections/${id}.jsx`;
  const cause = what.replace(/;?\s*put a [\s\S]*$/, '').trim() || 'no column was given for it';
  const k = kindOf[slot]?.kind;
  const c = k === 'text' ? `<a text column of ${table}>` : `<a number column of ${table}>`;
  const rule = rules[slot] ? ` Work it out first: ${rules[slot]}. A rule like this needs its own column: add it to the table in a Pipeline script, or write the numbers in Analysis/${analysisName}.py.` : '';
  let edit;
  if (slot === 'numbers' || !k) edit = '';
  else if (k === 'figure') edit = ` Type: in slots, change ${slot}: null to ${slot}: 80 (a number) or ${slot}: '<a column of ${table}>' (its first value is used).`;
  else if (k === 'text') edit = ` Type: in slots, change ${slot}: null to ${slot}: '${c}'; in meta, ${X && slot !== xSlot ? (keys.length ? `change keys: [${keys.map((x) => `'${x}'`).join(', ')}] to keys: [${[...keys, c].map((x) => `'${x}'`).join(', ')}]` : `add keys: ['${c}'],`) + ' (one row per combination)' : X ? `change x: '${X}' to x: '${c}'` : `add x: '${c}',`}${totals ? " and delete shape: 'totals'" : ''}.`;
  else edit = ` Type: in slots, change ${slot}: null to ${slot}: '${c}'; in meta, ${ys.length ? `change ${yList(ys)} to ${yList([...ys, c])}` : `add ${yList([c])},`} (add to the list, keep what is there); in format, add '<that column>': '$short' (money) or 'comma' (counts).`;
  say(`MANUAL: ${slot} not filled - edit ${file}: ${cause}.${rule}${edit}`);
}
if (isTextItem || wrap) {
  const spots = isTextItem ? textTemplate(blockOf(item), () => "''").texts : sideHtml().texts;
  const file = `Src/Sections/${id}.jsx`;
  say(`MANUAL: ${spots.join(', ')} still hold the library's sample wording - edit ${file}: write each sentence from the metrics with Src/Lib/words.js (w.rose, w.side, w.place ...), so it reads true for every filter choice.`);
  if (isTextItem) say(`MANUAL: figure spots show placeholders (a total, a count, an average) - edit Analysis/${analysisName}.py: work out the figures the sentences need in ${id}'s function and keep their names (figure, figure_2 ...) or rename them in both files.`);
}
if (atTop) say(`  placed first on ${tab ? `tab ${tab}` : 'the page'}`);
if (!defaultBlock) say(`  check: add ${id} to Src/Sections/index.js by hand`);
