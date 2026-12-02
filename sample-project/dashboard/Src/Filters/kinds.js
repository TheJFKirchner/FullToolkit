// Filter types and the design-library control each is drawn with. Pure functions: the page, the tools (check,
// export) and Analysis/Shared/tables.py (the same rules in Python) agree on them.
//
// dashboard.config.json "filters": { "<name>": { "label", "column", "type", "control", ... } }
//   type     choice (default) | multi | dates | search | toggle | period | range
//   control  a library control id; left out = the type's default. Given without a type, the type follows it.
// Every value is one string, so the filter state, the URL hash, the server's query and the export's precomputed
// keys work the same for every type ("All" = not narrowed):
//   choice "East"   multi "East|West"   dates "2026-01-01..2026-06-30"   search "smith"   toggle "on"   period "q"
//   range "100..250" (a number column, or a per-row measure: "measure" in the config; either side may be empty)
export const ALL = 'All';
export const SEP = '|';
export const TYPES = ['choice', 'multi', 'dates', 'search', 'toggle', 'period', 'range'];
/** the control a type is drawn with by default */
export const TYPE_CONTROL = { choice: 'CL-05', multi: 'CL-06', dates: 'CL-07', toggle: 'CL-08', search: 'CL-09', period: 'CL-02', range: 'CL-03' };
/** the controls a type may be drawn with (config "control"); the first is the default */
export const TYPE_CONTROLS = { choice: ['CL-05', 'CL-02'], multi: ['CL-06'], dates: ['CL-07'], toggle: ['CL-08'], search: ['CL-09'], period: ['CL-02', 'CL-05'], range: ['CL-03'] };
/** the type a control stands for, when the config names a control and no type (CL-02 with a column: choice) */
export const CONTROL_TYPE = { 'CL-05': 'choice', 'CL-06': 'multi', 'CL-07': 'dates', 'CL-08': 'toggle', 'CL-09': 'search', 'CL-02': 'period', 'CL-03': 'range' };
/** every control a dashboard copies: the seven filter controls and the active-filter chips */
export const CONTROLS = ['CL-01', 'CL-02', 'CL-03', 'CL-05', 'CL-06', 'CL-07', 'CL-08', 'CL-09'];
/** What a control stands for beyond its default type, read by the page and the tools (no special case by id elsewhere):
 *  withColumn: the type it takes when the filter names a column (a switch over a column's values is a choice);
 *  clears: header consts its library copy carries for the other use, set to null when it is used for that type. */
export const CONTROL_FACTS = { 'CL-02': { withColumn: 'choice', clears: { choice: ['options'] } } };
/** The control that draws a slow filter (a pipeline parameter) and any filter with no file of its own. */
export const SLOW_CONTROL = 'CL-05';
export const PERIOD_LABELS = { m: 'Month', q: 'Quarter', y: 'Year' };

export function typeOf(spec = {}) {
  const t = String(spec.type ?? '').toLowerCase();
  if (TYPES.includes(t)) return t;
  const c = String(spec.control ?? '').toUpperCase();
  if (CONTROL_FACTS[c]?.withColumn && spec.column) return CONTROL_FACTS[c].withColumn;   // without a column: the control's own type
  return CONTROL_TYPE[c] ?? 'choice';
}

export function controlOf(spec = {}) {
  const t = typeOf(spec);
  const c = String(spec.control ?? '').toUpperCase();
  return TYPE_CONTROLS[t].includes(c) ? c : TYPE_CONTROL[t];
}

/** A value's parts: multi -> [values] ([] = all); dates -> [from, to]; anything else -> the value. */
export const multiOf = (v) => (v && v !== ALL ? String(v).split(SEP).filter(Boolean) : []);
export const datesOf = (v) => {
  const [from = '', to = ''] = v && v !== ALL ? String(v).split('..') : [];
  return [from, to];
};
/** A range's bounds as numbers, null for an open side: "100..250" -> [100, 250]; "..250" -> [null, 250]. */
export const rangeOf = (v) => {
  const [lo = '', hi = ''] = v && v !== ALL ? String(v).split('..') : [];
  const num = (s) => (s === '' || !Number.isFinite(Number(s)) ? null : Number(s));
  return [num(lo), num(hi)];
};
export const rangeValue = (lo, hi) => (lo === null && hi === null ? ALL : `${lo ?? ''}..${hi ?? ''}`);
export const multiValue = (list) => (list.length ? list.join(SEP) : ALL);
export const datesValue = (from, to) => (from || to ? `${from ?? ''}..${to ?? ''}` : ALL);

/** Can the filter take this value? spec = the filter as the page gets it ({ type, options ... }). */
export function validValue(spec, v) {
  const t = typeOf(spec);
  const options = spec?.options ?? [];
  if (v === undefined || v === null || v === '' || v === ALL) return t !== 'period' || options.includes(v);
  if (t === 'multi') return multiOf(v).every((x) => options.includes(x));
  if (t === 'dates') return /^(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?$/.test(String(v));
  if (t === 'search') return true;
  if (t === 'range') return /^(-?\d+(\.\d+)?)?\.\.(-?\d+(\.\d+)?)?$/.test(String(v)) && String(v) !== '..';
  return options.includes(v);
}

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = (s) => {
  const p = String(s ?? '').slice(0, 10).split('-');
  return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null;
};
/** CL-07's quick ranges: whole months counted back from the data's last date, ending on it; 'ytd' from 1 January. */
export function quickRange(key, latest, earliest) {
  const end = day(latest) ?? new Date();
  let start = key === 'ytd' ? new Date(end.getFullYear(), 0, 1) : new Date(end.getFullYear(), end.getMonth() - Number(key) + 1, 1);
  const first = day(earliest);
  if (first && start < first) start = first;
  return [iso(start), iso(end)];
}

/** The value a filter starts at: a period switch its grain, a date range its preset (if any), the rest All. */
export function startValue(spec) {
  const t = typeOf(spec);
  if (t === 'period') return spec.default ?? spec.options?.[0] ?? 'm';
  if (t === 'dates' && spec.preset && spec.range?.[1]) return datesValue(...quickRange(spec.preset, spec.range[1], spec.range[0]));
  return ALL;
}

/** Does the filter narrow the data at this value? (a period switch never does: it changes the grain) */
export const narrows = (spec, v) => typeOf(spec) !== 'period' && v !== undefined && v !== null && v !== '' && v !== ALL;

/** A range bound in words, in the filter's "format" ($ for money, % for a percent already in percent). */
export function numberText(x, format = '') {
  if (x === null || x === undefined) return '';
  const f = String(format ?? '');
  const n = Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: Math.abs(x) < 10 ? 2 : Math.abs(x) < 1000 ? 1 : 0 });
  return `${x < 0 ? '-' : ''}${f.startsWith('$') ? '$' : ''}${n}${f.includes('%') || f === 'pct' ? '%' : ''}`;
}

const shortDate = (s) => {
  const d = day(s);
  return d ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
};
/** The words for a value, as a chip or a tag says it: "East, West", "Jan 1, 2026 to Jun 30, 2026", "\"smith\"". */
export function valueText(spec, v) {
  const t = typeOf(spec);
  if (!narrows(spec, v)) return t === 'period' ? (spec.labels?.[v] ?? PERIOD_LABELS[v] ?? v) : 'all';
  if (t === 'multi') {
    const list = multiOf(v);
    return list.length <= 2 ? list.join(', ') : `${list.length} chosen`;
  }
  if (t === 'dates') {
    const [from, to] = datesOf(v);
    return from && to ? `${shortDate(from)} to ${shortDate(to)}` : from ? `from ${shortDate(from)}` : `to ${shortDate(to)}`;
  }
  if (t === 'search') return `"${v}"`;
  if (t === 'range') {
    const [lo, hi] = rangeOf(v);
    const n = (x) => numberText(x, spec.format);
    return lo !== null && hi !== null ? `${n(lo)} to ${n(hi)}` : lo !== null ? `${n(lo)} or more` : `up to ${n(hi)}`;
  }
  if (t === 'toggle') return 'on';
  return String(v);
}
