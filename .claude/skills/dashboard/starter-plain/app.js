// The dashboard frame: masthead, tabs, rows and section boxes, drawn from the page map.
// Reads: page-map.json, each section's words (words/<topic>.json) and picture (the block // ==== <id> ==== in
//   visuals/<topic>.visual.js, asked of the server as api/picture/<id>, which cuts it out): whereIs() below says where;
//   the commentary file in use (optional: [[C1]] notes and
//   commentary units; commentary/<version filter's value>.json, else commentary/<page map "version">.json, else
//   commentary/commentary.json; a version with no file shows none),
//   the theme (and its theme-fonts.css beside it, when the theme names a font of its own), font set, card frame, nav
//   (nav.js: its html and css only) and motion files (motion/<name>.js) the page map names (paths relative to this folder); each section's rows
//   and figures from getSection(), the filters' choices from getFilterState() and the masthead's words from getMeta() of the
//   data source the import map in index.html names; controls/<kind>.js, a copy of a library control per filter kind used.
//   Writes nothing but the address (#tab=detail&claim_type=facility).
// Run: open the address the local server prints (it serves this folder). Plain JavaScript, no build:
//   h(type, props, ...children) is React.createElement.
// Built by hand from library copies: a section's kind is the page map's "kind" line for it, else what its picture's line 1 names
//   (CT, AN chart; TB table; HC hero; LY text); a visual reads its own section's rows whatever its const file says; its
//   "// loads:" urls and "// maps:" names (lib/maps/<name>.js) load before it draws; its "// frames:" line keeps the page's
//   card frame off it when the frame is not named there. The page map's "purpose" lines are for builders: not shown.
// Nav: page map "nav" (a library nav's copy, NV-01 tabs or NV-02 rail; "nav_sits": "side" puts it in a column left of the
//   sections). The frame draws its tab links with the nav's markup and css and keeps the tab state and #tab=<id> itself; the
//   nav's own script never readies it. No line: the starter's own tab row.
// Motion: page map "motion" ({ section id: "grow" or { "kind": "focus", "on": "West" } }): the section's box carries
//   data-motion; lib/host-runtime.js plays it once as it first comes into view (a filter redraw does not replay it).
// Filters: the page map's "filters" list, one line each ({ name, label, kind, column, place }); one state object (filters).
//   window.__dash.setFilter(name, value) changes one (undefined: back to All), writes the address and re-asks every section.
//   Dependent filters: after each change the frame asks getFilterState() again: each list shows only the values found with
//   the others, and a value left with no rows goes back to All (said in a line under the filter band). Kinds: dropdown,
//   multi-select, date-range, search, toggle, period (a grain: m, q, y; narrows nothing), range ({ low, high }).
//   Slow filter: a line with "slow": true: its dropdown offers the values that have a saved copy (python load.py --set);
//   the reader's pick travels with every request and the server answers from that copy (nothing is loaded, nothing changes
//   for other readers). It reaches every section and is never ignored. In the address only when it is not the default.
//   "version": true on one: it also picks the commentary file. Non-version slow filters take part in commentary matching.
// Masthead: page map "masthead": "masthead.html" (a library masthead's copy, with masthead.css and masthead*.visual.js
//   beside it; see LibMasthead below). No line: the frame's own page top.
// Dev mode: ?dev=1 in the address loads lib/dev.js and lib/dev.css (labels, marks, source cards; editing with
//   python server.py --dev). Without it D stays null: none of that code runs and none of its css loads.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { getFilterState, getMeta, getSection } from 'dashboard-data';
import { FORMATS, parseRefs } from './lib/format.js';
import { categoryPatch, drawingFaults, faultLines, fitPatch, htmlFaults, partsOf } from './lib/fit.js';

const h = React.createElement;
const { useEffect, useLayoutEffect, useRef, useState } = React;
const host = () => window.ItemHost;
const DEV = new URLSearchParams(window.location.search).get('dev') === '1';
let D = null;   // lib/dev.js once loaded (?dev=1 only)

/* ---------- filters: one state object; refresh() re-asks every section on screen ---------- */
export const filters = {};
let version = 0;
const listeners = new Set();
export function refresh() {
  version += 1;
  listeners.forEach((fn) => fn(version));
}
export async function setFilter(name, value) {
  const slow = SPECS.find((f) => f.name === name)?.slow;
  if (slow && value === undefined) return;   // a slow filter always holds a saved copy's value
  if (value === undefined) delete filters[name];
  else filters[name] = value;
  NOTICE = '';
  if (slow) {   // another saved copy: its lists, its commentary, its masthead words (nothing is loaded)
    await reconcile(name);
    keepValid();
    await Promise.all([loadCommentary(), getMeta(slowParams()).then((m) => { META = m ?? {}; }, () => {})]);
  } else if (cascading()) await reconcile(name);   // other lists narrowed, a value left with no rows back to All
  writeHash();
  refresh();
}
window.__dash = { filters, setFilter, refresh };

/* ---------- the filters the page map lists, their choices, and the address that keeps them over a reload ---------- */
const KINDS = ['dropdown', 'multi-select', 'date-range', 'search', 'toggle', 'period', 'range'];
const CASCADE = ['dropdown', 'multi-select', 'search'];   // the kinds that narrow, and are narrowed by, each other
let SPECS = [];          // the page map's filter lines, checked; type: the kind without a copy's number (dropdown-2 -> dropdown)
let CHOICES = {};        // getFilterState(): { name: { choices } or { min, max } or { choices, value } or {} }
let CHOICES_ERROR = '';  // the choices could not load: said in each filter bar
let NOTICE = '';         // the filters the last change set back to All, in words
const MOUNT = {};        // per filter: a new number redraws its control (its choices changed, or the server reset it)
let TAB = null;          // the tab on screen, for the address
let OLD_FILTERS = false; // the page map's filters are in the old object form: said in the filter band
function filterSpecs(map) {
  if (map.filters && !Array.isArray(map.filters)) {
    console.warn('page-map.json "filters" must be a list: [{ "name", "label", "kind", "column", "place" }]; no filters shown');
    OLD_FILTERS = true;
    return [];
  }
  return (map.filters ?? []).filter((f) => {
    if (!f || typeof f.name !== 'string' || !f.name) { console.warn('a page-map filter has no "name"; left out'); return false; }
    if ('reloads' in f) { console.warn(`filter ${f.name}: "reloads" is an old word: rename it to "slow" in page-map.json; left out`); return false; }
    const type = String(f.kind ?? 'dropdown').replace(/-\d+$/, '');
    if (!KINDS.includes(type)) { console.warn(`filter ${f.name}: kind "${f.kind}" is not one of ${KINDS.join(', ')}; left out`); return false; }
    return true;
  }).map((f) => ({ kind: 'dropdown', label: f.name, column: f.name, place: 'dashboard', ...f, type: String(f.kind ?? 'dropdown').replace(/-\d+$/, '') }));
}
const placed = (where) => SPECS.filter((f) => f.place === where);
let SECTION_TAB = {};    // section id -> its tab in the page map (rows and ":N" shares included)
/** Does filter f reach section id? "dashboard": every section; "tab:<id>": that tab's only; "section:<id>": that one only
 *  A section's "ignores" is apart. The server drops the same filters. A slow filter picks the data: it reaches every one. */
function reaches(f, id) {
  if (f.slow) return true;
  const p = String(f.place ?? 'dashboard');
  if (p.startsWith('section:')) return p.slice(8) === id;
  if (p.startsWith('tab:')) return SECTION_TAB[id] === p.slice(4);
  return true;
}
function sectionTabs(map) {
  const out = {};
  for (const t of Array.isArray(map.tabs) ? map.tabs : []) {
    for (const e of t && Array.isArray(t.sections) ? t.sections : []) {
      for (const x of [].concat(e)) if (typeof x === 'string' && !(x.split(':')[0] in out)) out[x.split(':')[0]] = t.id;
    }
  }
  return out;
}
const cascading = () => SPECS.filter((f) => CASCADE.includes(f.type) && !f.slow).length > 1;
const slowNames = () => SPECS.filter((f) => f.slow).map((f) => f.name);
let VERSION = null;      // the slow filter line with "version": true, or null
/** The slow filters' values as address words: what picks the saved copy (getMeta). */
function slowParams() {
  const p = new URLSearchParams();
  for (const n of slowNames()) if (filters[n] !== undefined) p.set(n, String(filters[n]));
  return p;
}

// In the address: dropdown, search and period their text, multi-select the name once per value, date-range from..to,
// range low..high (either side may be empty), toggle on. A slow filter its value (writeHash leaves out its default).
function readHash() {
  const p = new URLSearchParams(window.location.hash.slice(1));
  for (const f of SPECS) {
    const all = p.getAll(f.name).filter((x) => x !== '');
    if (!all.length) continue;
    if (f.type === 'multi-select') filters[f.name] = all;
    else if (f.type === 'date-range') { const [from, to] = all[0].split('..'); if (from && to) filters[f.name] = { from, to }; }
    else if (f.type === 'range') {
      const [lo, hi] = all[0].split('..').map((x) => (x === '' || x === undefined || !Number.isFinite(Number(x)) ? null : Number(x)));
      if (lo !== null || hi !== null) filters[f.name] = { low: lo, high: hi };
    } else if (f.type === 'toggle') { if (all[0] === 'on') filters[f.name] = true; }
    else filters[f.name] = all[0];
  }
}
/** The filters in force as address words (no tab). */
function filterParams() {
  const p = new URLSearchParams();
  for (const f of SPECS) {
    const v = filters[f.name];
    if (v === undefined) continue;
    if (Array.isArray(v)) v.forEach((x) => p.append(f.name, x));
    else if (f.type === 'date-range') p.set(f.name, `${v.from}..${v.to}`);
    else if (f.type === 'range') p.set(f.name, `${v.low ?? ''}..${v.high ?? ''}`);
    else if (v === true) p.set(f.name, 'on');
    else p.set(f.name, String(v));
  }
  return p;
}
function writeHash() {
  const p = new URLSearchParams();
  const tab = TAB ?? new URLSearchParams(window.location.hash.slice(1)).get('tab');
  if (tab) p.set('tab', tab);
  const quiet = new Set(SPECS.filter((f) => f.slow && filters[f.name] === CHOICES[f.name]?.default).map((f) => f.name));
  for (const [k, v] of filterParams()) if (!quiet.has(k)) p.append(k, v);
  const text = p.toString();
  window.history.replaceState(null, '', text ? `#${text}` : window.location.pathname + window.location.search);
}
/** A value from the address that is not among the filter's choices is dropped (the control would show All). */
function keepValid() {
  for (const f of SPECS) {
    const list = CHOICES[f.name]?.choices;
    const v = filters[f.name];
    if (f.slow) {   // a value with no saved copy: the copy the server answered from
      if (v === undefined || !list?.includes(v)) { const now = CHOICES[f.name]?.value; if (now == null) delete filters[f.name]; else filters[f.name] = String(now); }
      continue;
    }
    if (!Array.isArray(list) || v === undefined) continue;
    if ((f.type === 'dropdown' || f.type === 'period') && !list.includes(v)) delete filters[f.name];
    if (f.type === 'multi-select') { const ok = v.filter((x) => list.includes(x)); if (ok.length) filters[f.name] = ok; else delete filters[f.name]; }
  }
}
/** New choices from the server: a filter whose choices changed gets its control drawn again. */
function applyChoices(next) {
  for (const f of SPECS) if (JSON.stringify(next[f.name]) !== JSON.stringify(CHOICES[f.name])) MOUNT[f.name] = (MOUNT[f.name] ?? 0) + 1;
  CHOICES = next;
}
/** getFilterState() applied: the lists, and each value the server set back to All (said in NOTICE). */
function applyState({ filters: next, changes }) {
  applyChoices(next);
  for (const f of SPECS.filter((x) => x.slow)) {   // the copy the server answered from is the value in force
    const v = next[f.name]?.value;
    if (v == null) delete filters[f.name];
    else if (filters[f.name] !== String(v)) { filters[f.name] = String(v); MOUNT[f.name] = (MOUNT[f.name] ?? 0) + 1; }
  }
  const words = [];
  for (const c of changes) {
    if (filters[c.name] === undefined) continue;
    delete filters[c.name];
    MOUNT[c.name] = (MOUNT[c.name] ?? 0) + 1;
    const spec = SPECS.find((f) => f.name === c.name), by = SPECS.find((f) => f.name === c.because);
    words.push(`${spec?.label ?? c.name} set back to All${by ? `: none left with the ${String(by.label).toLowerCase()} chosen` : ''}.`);
  }
  NOTICE = words.join(' ');
}
/** Asks the server for every filter's choices given the values in force; changed: the filter just changed (it stands). */
async function reconcile(changed = '') {
  try { applyState(await getFilterState(filterParams(), changed)); } catch (e) { console.warn(`filter choices: ${e.message}`); }
}

let META = {};        // getMeta(): the masthead's and footer's words for the saved copy on screen

/* ---------- a filter control: the library kind's own html, css and script (controls/<kind>.js), as they are ---------- */
// The frame fills the markup ({{name}}, {{label}}), writes the choices and the starting value as the instance's
// script[data-settings] (each option with no targets, so the script shows and hides nothing), then runs the kind's
// script, which readies every instance not yet ready. Its item:change { value } becomes setFilter(name, value).
const kindFiles = {};
const kindCss = new Set();
let runs = 0;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function monthsBetween(a, b) {
  const x = /^(\d{4})-(\d{2})/.exec(a ?? ''), y = /^(\d{4})-(\d{2})/.exec(b ?? '');
  return x && y ? (y[1] - x[1]) * 12 + (y[2] - x[2]) + 1 : 12;
}
/** The library settings for one filter: its choices and where it starts (the value in force, else All). */
const periodLabels = (choice) => ({ m: 'Month', q: 'Quarter', y: 'Year', ...(choice.labels ?? {}) });
/** A range's slider ends: the column's lowest and highest number, out to whole steps. */
function rangeEnds(f, choice) {
  const step = Number(f.step ?? choice.step ?? 1) || 1;
  return { min: Math.floor((choice.min ?? 0) / step) * step, max: Math.ceil((choice.max ?? 100) / step) * step, step };
}
function settingsFor(f, choice) {
  const v = filters[f.name];
  const options = (list) => Object.fromEntries(list.map((x) => [x, []]));
  if (f.slow) return { options: options(choice.choices ?? []), start: v ?? choice.value };   // the saved copies' values; no All
  if (f.type === 'dropdown') return { options: options(['All', ...(choice.choices ?? [])]), start: v ?? 'All' };
  if (f.type === 'multi-select') return { options: options(choice.choices ?? []), start: v ?? [], all: 'All' };
  if (f.type === 'date-range') return { earliest: choice.min, latest: choice.max, start: String(monthsBetween(choice.min, choice.max)) };   // the whole span
  if (f.type === 'toggle') return { start: v === true ? 'on' : 'off' };
  if (f.type === 'period') { const L = periodLabels(choice); return { options: options((choice.choices ?? []).map((g) => L[g] ?? g)), start: L[v ?? choice.default] }; }
  if (f.type === 'range') return rangeEnds(f, choice);
  return {};
}
/** What a control sent, as the filter's value; undefined when it means no filter (All, none ticked, the whole span, empty,
 *  off, the period's default, both range ends at the column's own). */
function fromControl(f, v, choice) {
  if (f.slow) return v == null || v === 'All' ? undefined : String(v);
  if (f.type === 'dropdown') return v == null || v === 'All' ? undefined : String(v);
  if (f.type === 'multi-select') return Array.isArray(v) && v.length ? v.map(String) : undefined;
  if (f.type === 'date-range') return v?.from && v?.to && !(v.from === choice.min && v.to === choice.max) ? { from: v.from, to: v.to } : undefined;
  if (f.type === 'toggle') return v === true ? true : undefined;
  if (f.type === 'period') {
    const L = periodLabels(choice);
    const g = (choice.choices ?? []).find((x) => (L[x] ?? x) === v) ?? v;
    return g === choice.default ? undefined : g;
  }
  if (f.type === 'range') {
    const { min, max } = rangeEnds(f, choice);
    const low = v?.low > min ? v.low : null, high = v?.high < max ? v.high : null;
    return low === null && high === null ? undefined : { low, high };
  }
  return v ? String(v) : undefined;
}
function Control({ spec, choice }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    let gone = false;
    const onChange = (e) => {
      e.stopPropagation();
      const value = fromControl(spec, e.detail?.value, choice);
      if (spec.slow && (value === undefined || value === filters[spec.name])) return;
      setFilter(spec.name, value);
    };
    el.addEventListener('item:change', onChange);
    (async () => {
      const file = `./controls/${spec.kind}.js`;
      const mod = await (kindFiles[spec.kind] ??= import(file));
      if (gone) return;
      if (!kindCss.has(spec.kind)) {
        kindCss.add(spec.kind);
        const style = document.createElement('style');
        style.setAttribute('data-control-css', spec.kind);
        style.textContent = mod.css ?? '';
        document.head.appendChild(style);
      }
      el.innerHTML = String(mod.html ?? '').split('{{name}}').join(esc(spec.name)).split('{{label}}').join(esc(spec.label));
      const root = el.querySelector('[data-control]');
      if (!root) throw new Error(`${file} has no [data-control] element`);
      const st = document.createElement('script');
      st.type = 'application/json';
      st.setAttribute('data-settings', '');
      st.textContent = JSON.stringify(settingsFor(spec, choice));
      root.appendChild(st);
      const v = filters[spec.name];
      if (spec.type === 'search' && v) root.querySelector('input').value = v;   // read by the script as its first text
      runs += 1;
      await import(`${file}?run=${runs}`);   // the kind's script again: readies this instance
      if (spec.type === 'date-range' && v) {   // the library starts on a quick range: the dates in force are set after
        root.querySelector('.cl-from').value = v.from;
        root.querySelector('.cl-to').value = v.to;
      }
      if (spec.type === 'range' && v) {   // the library starts at both ends: the bounds in force are set after
        const lo = root.querySelector('.cl-lo'), hi = root.querySelector('.cl-hi');
        if (lo && v.low !== null) { lo.value = v.low; lo.dispatchEvent(new Event('input')); }
        if (hi && v.high !== null) { hi.value = v.high; hi.dispatchEvent(new Event('input')); }
      }
    })().catch((e) => {
      console.warn(`filter ${spec.name}: ${e.message}`);
      if (!gone) { el.textContent = `${spec.label}: this control could not load (controls/${spec.kind}.js)`; el.classList.add('filter-error'); }
    });
    return () => { gone = true; el.removeEventListener('item:change', onChange); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return h('div', { className: 'filter', 'data-filter': spec.name, 'data-kind': spec.kind, ref: box });
}
function FilterBar({ specs, className = '' }) {
  useVersion();   // drawn again when the choices change (a control whose MOUNT number moved is built afresh)
  if (!specs.length) return null;
  return h('div', { className: `filter-bar ${className}`.trim() },
    CHOICES_ERROR
      ? h('div', { className: 'section-error' }, `The filters could not load: ${CHOICES_ERROR}`)
      : h('div', { className: 'filter-row' }, specs.map((f) => {
        const control = h(Control, { key: `${f.name}:${MOUNT[f.name] ?? 0}`, spec: f, choice: CHOICES[f.name] ?? {} });
        return D ? h(D.Filter, { key: f.name, spec: f }, control) : control;
      })));
}
/** The filter version a section asks with: a new one after every refresh(). */
function useVersion() {
  const [v, setV] = useState(version);
  useEffect(() => {
    listeners.add(setV);
    return () => listeners.delete(setV);
  }, []);
  return v;
}

/* ---------- files in this folder ---------- */
// Asked with cache "no-cache": the browser checks with the server each time (a 304 when unchanged), so words saved in dev
// mode, or edited by hand, show on the next reload instead of an older copy the browser kept.
async function getFile(path, as, optional = false) {
  let res;
  try { res = await fetch(path, { cache: 'no-cache' }); } catch { throw new Error(`${path} could not be read: the server did not answer`); }
  if (!res.ok) {
    if (optional) return null;
    throw new Error(`${path} could not be read (${res.status})`);
  }
  return as === 'json' ? res.json() : res.text();
}

/* ---------- where a section's parts are: the one place the page (and lib/dev.js, handed it at init) names them ---------- */
// page-map.json "draws" { id: "<topic>.<table>" }: its rows from that table (calculations/<topic>.py, run by the server),
// its words words/<topic>.json[id] ({ headline, note, basis }), its picture the block <id> in visuals/<topic>.visual.js
// (named visuals/<file>.visual.js#<id>: the file it was found in once the server has answered api/picture/<id>). "ignores"
// is keyed by the table ("<topic>.<table>": every section drawing it ignores the same filters); "commentary" and "kind" by
// section.
const DRAWS_REF = /^([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)$/;
const blockOf = (map, key) => (map && map[key] && typeof map[key] === 'object' && !Array.isArray(map[key]) ? map[key] : {});
const textOr = (v) => (typeof v === 'string' && v.trim() ? v : null);
const PICTURES = new Map();   // section id -> the server's answer for its picture: { ref, text, same_as, drawn_by, error }
/** { draws, topic, table, words, wordsKey, visual, picture, calc, kind, ignores, commentary } for one section (null where
 *  not known). visual: its picture block as a reference, visuals/<file>.visual.js#<id>; picture: the server's answer. */
export function whereIs(id, map = MAP) {
  const draws = textOr(blockOf(map, 'draws')[id]);
  const m = draws ? DRAWS_REF.exec(draws.trim()) : null;
  const topic = m ? m[1] : null;
  const ign = draws ? blockOf(map, 'ignores')[draws.trim()] : null;
  return {
    draws, topic, table: m ? m[2] : null,
    words: topic ? `words/${topic}.json` : null,          // the file holding its words
    wordsKey: topic ? `words/${topic}.json#${id}` : null, // its entry there (checked-text key, reference line)
    visual: PICTURES.get(id)?.ref ?? `visuals/${topic ?? '<topic>'}.visual.js#${id}`,
    picture: PICTURES.get(id) ?? null,
    calc: topic ? `calculations/${topic}.py` : null,
    kind: textOr(blockOf(map, 'kind')[id]),
    ignores: typeof ign === 'string' ? [ign] : Array.isArray(ign) ? ign.map(String) : [],
    commentary: textOr(blockOf(map, 'commentary')[id]),
  };
}

/** A section's kind when the page map's "kind" gives none: what its picture's line 1 names ("// HC-15 ..., copied from the
 *  design library": CT, AN chart; TB table; HC hero; LY text), else chart (a text section with no picture has "kind": "text";
 *  run.py check reads it the same way). */
const KIND_OF_ID = { CT: 'chart', AN: 'chart', TB: 'table', HC: 'hero', LY: 'text' };
function kindOf(given, script) {
  if (given) return given;
  if (script === null) return 'chart';
  const m = /^\s*\/\/\s*(?:own, started from\s+)?([A-Z]{2})-\d{2,}\b/.exec(script);
  return (m && KIND_OF_ID[m[1]]) || 'chart';
}

/** A topic's words file, read once: { section id: entry }; {} when there is none (as the server reads it). */
const wordFiles = new Map();
function wordsOf(file) {
  if (!wordFiles.has(file)) {
    wordFiles.set(file, getFile(file.split('/').map(encodeURIComponent).join('/'), 'text', true).then((text) => {
      if (text === null) { console.warn(`${file} is not there: its sections show no words`); return {}; }
      let data;
      try { data = JSON.parse(text.replace(/^﻿/, '')); } catch (e) { throw new Error(`${file}: not valid JSON (${e.message})`); }
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(`${file}: must be one object { "<section id>": { "headline", "note", "basis" } }`);
      return data;
    }));
  }
  return wordFiles.get(file);
}

/** A section's own parts, read once: { settings: { headline, note, basis, kind, ignores, commentary }, script, where }
 *  (script null for a text section with no picture). */
const sectionFiles = new Map();
function filesOf(id) {
  if (!sectionFiles.has(id)) {
    const where = whereIs(id);
    sectionFiles.set(id, (async () => {
      if (!where.draws) throw new Error(`page-map.json "draws" has no line for ${id}`);
      if (!where.topic) throw new Error(`page-map.json "draws": ${id} must name "<topic>.<table>", not "${where.draws}"`);
      const [all, pic] = await Promise.all([wordsOf(where.words), getFile(`api/picture/${encodeURIComponent(id)}`, 'json', true)]);
      if (pic && typeof pic === 'object') PICTURES.set(id, pic);
      const script = typeof pic?.text === 'string' ? pic.text : null;
      const entry = all[id] && typeof all[id] === 'object' && !Array.isArray(all[id]) ? all[id] : {};
      const settings = {
        headline: entry.headline, note: entry.note, basis: entry.basis,
        kind: kindOf(where.kind, script), ignores: where.ignores, commentary: where.commentary,
      };
      if (script === null && settings.kind !== 'text') throw new Error(pic?.error ?? `${whereIs(id).visual} is missing`);
      return { settings, script, where: whereIs(id) };
    })());
  }
  return sectionFiles.get(id);
}

/** A stylesheet the page map names, added after styles.css so it wins. Resolves once loaded (or failed: said in the console). */
function addCss(href) {
  return new Promise((ok) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = ok;
    link.onerror = () => { console.warn(`${href} could not be loaded`); ok(); };
    document.head.appendChild(link);
  });
}

/** Fonts a page never needs a file for: a theme whose first heading or body font is one of these has no theme-fonts.css. */
const SYSTEM_FONTS = /^(segoe ui|system-ui|-apple-system|blinkmacsystemfont|roboto|helvetica( neue)?|arial|georgia|times( new roman)?|calibri|cambria|verdana|tahoma|trebuchet ms|consolas|cascadia (mono|code)|sfmono-regular|menlo|courier( new)?|ui-sans-serif|ui-serif|ui-monospace|sans-serif|serif|monospace)$/i;
function namesOwnFont(css) {
  for (const m of String(css ?? '').matchAll(/--(?:heading|body)-font\s*:\s*([^;]+);/g)) {
    const first = m[1].split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (first && !SYSTEM_FONTS.test(first)) return true;
  }
  return false;
}

/** The theme (then its theme-fonts.css, when it has one), the font set and the card frames; the frames' names are read from
 *  their [data-card-frame="<name>"] selectors. */
async function loadPageFiles(map) {
  const theme = String(map.theme || 'theme.css');
  await addCss(theme);
  if (namesOwnFont(await getFile(theme, 'text', true).catch(() => null))) {   // looked for only then: no 404 for a theme on system fonts
    const own = `${theme.replace(/[^/]*$/, '')}theme-fonts.css`;
    if (await getFile(own, 'text', true).catch(() => null) !== null) await addCss(own);
  }
  if (map.fonts) await addCss(map.fonts);
  const names = {};
  const frameOf = async (path) => {
    if (!(path in names)) {
      await addCss(path);
      const text = await getFile(path, 'text', true);
      names[path] = (text && /\[data-card-frame="([^"]+)"\]/.exec(text)?.[1]) || null;
    }
    return names[path];
  };
  const frames = { default: map.card_frame ? await frameOf(map.card_frame) : null, sections: {} };
  const own = map.card_frames && typeof map.card_frames === 'object' ? map.card_frames : {};
  for (const [id, path] of Object.entries(own)) frames.sections[id] = String(path) === 'standard' ? null : await frameOf(path);
  return frames;
}

/* ---------- nav and motion files ---------- */
/** The page map's nav: { html, side, tabs } from the copied nav.js (its css added to the page once), or null (none, or it
 *  failed: the starter's tab row). Importing it runs its script too, before any nav markup is on the page: it finds none. */
async function loadNav(map) {
  if (!map.nav) return null;
  try {
    const mod = await import(new URL(String(map.nav), window.location.href).href);
    const html = String(mod.html ?? '').trim();
    const css = String(mod.css ?? '');
    if (!/\sdata-nav[\s>=]/.test(html)) throw new Error('its html has no [data-nav] element');
    const style = document.createElement('style');
    style.setAttribute('data-nav-css', '');
    style.textContent = css;
    document.head.appendChild(style);
    // a rail (data-nav-kind="rail") sits at the side unless the map's "nav_sits" says otherwise
    const side = map.nav_sits ? map.nav_sits === 'side' : /data-nav-kind="rail"/.test(html);
    return { html, side, tabs: /role="tab"/.test(css) };
  } catch (e) {
    console.warn(`page-map.json "nav": ${map.nav} could not load (${e.message}); the starter's own tab row is shown`);
    return null;
  }
}

/** The page map's motions: { section id: { kind, settings } }; each motion/<kind>.js loaded once (it registers window.__motions). */
let MOTIONS = {};
async function loadMotions(map) {
  const lines = map.motion && typeof map.motion === 'object' && !Array.isArray(map.motion) ? map.motion : {};
  const kinds = new Set();
  for (const [sec, m] of Object.entries(lines)) {
    const { kind, ...settings } = typeof m === 'string' ? { kind: m } : m && typeof m === 'object' ? m : {};
    if (typeof kind !== 'string' || !/^[\w-]+$/.test(kind)) { console.warn(`page-map.json "motion": ${sec} names no motion; left out`); continue; }
    MOTIONS[sec] = { kind, settings };
    kinds.add(kind);
  }
  await Promise.all([...kinds].map((k) => loadScripts([`motion/${k}.js`])
    .catch(() => console.warn(`motion "${k}": motion/${k}.js could not load; its sections are left as drawn (copy the library motion's motion.js here as motion/${k}.js: references/change-the-look.md)`))));
}

/* ---------- words: {name|format} filled from the section's figures, [[C1]] from the commentary file in use ---------- */
// The file is { written_for, items } (written_for is never read here); its items are of two kinds. A note: { id, commentary: "one string", source }, no filters, no generated,
// shown where a section's note (or an HTML visual's sentences) says [[C2]]. A commentary unit: { id, commentary: [...],
// filters?, source, generated? }, named by the page map's "commentary": { "<section id>": "C1" } and shown under its visual
// when its filters equal the filters set (other than All; the version filter is left out: it chose the file); no filters =
// shown only when none is set.
let NOTES = {};
let UNITS = [];
let MAP = {};
let CFILE = null;   // the commentary file in use, as written in the folder: commentary/2026-09.json (null: none)
/** Which commentary file the page reads now: the version filter's value, else the page map's "version", else commentary. */
function commentaryName() {
  if (VERSION) { const v = filters[VERSION.name]; return v === undefined ? null : `commentary/${v}.json`; }
  return typeof MAP.version === 'string' && MAP.version.trim() ? `commentary/${MAP.version}.json` : 'commentary/commentary.json';
}
/** Reads the commentary file in use into NOTES and UNITS ({} and [] when there is none: never another version's words). */
async function loadCommentary() {
  CFILE = commentaryName();
  const got = CFILE ? await getFile(CFILE.split('/').map(encodeURIComponent).join('/'), 'json', true).catch(() => null) : null;
  const list = got && Array.isArray(got.items) ? got.items : [];
  if (got && !Array.isArray(got.items)) console.warn(`${CFILE}: no "items" list; no commentary shown (python run.py check says how)`);
  NOTES = Object.fromEntries(list
    .filter((it) => it && typeof it.id === 'string' && typeof it.commentary === 'string' && !it.filters && !it.generated)
    .map((it) => [it.id, it]));
  UNITS = list.filter((it) => it && typeof it.id === 'string' && Array.isArray(it.commentary));
  if (D) D.init({ notes: NOTES, units: UNITS, cfile: CFILE });
}
const NOTE_TOKEN = /\[\[(C\d+)\]\]/g;
const setOnly = (f) => Object.fromEntries(Object.entries(f ?? {})
  .filter(([k, v]) => v !== undefined && v !== null && v !== '' && String(v) !== 'All' && k !== VERSION?.name).map(([k, v]) => [k, String(v)]));
const sameSet = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);
/** The commentary unit for a section at the current filters: { item (or null), covered: [filter names it is written for] }. */
function unitFor(id, current) {
  const items = UNITS.filter((it) => it.id === id);
  if (!items.length) return null;
  const set = setOnly(current);
  return { item: items.find((it) => sameSet(setOnly(it.filters), set)) ?? null, covered: [...new Set(items.flatMap((it) => Object.keys(setOnly(it.filters))))] };
}
function Commentary({ unit }) {
  if (!unit) return null;
  const lines = (unit.item?.commentary ?? []).filter((l) => typeof l === 'string' && l.trim());
  if (!lines.length) {
    const scope = unit.covered.length ? `${unit.covered.join(' and ')} choices` : 'no filters set';
    return h('div', { className: 'commentary-none' }, `No commentary for this choice; it is written for ${scope}.`);
  }
  if (D) return h(D.Unit, { key: `${unit.item.id}\n${JSON.stringify(unit.item.filters ?? {})}`, item: unit.item });
  return h('div', { className: 'commentary' },
    h('ul', null, lines.map((l, i) => h('li', { key: i }, l))),
    unit.item.source ? h('details', { className: 'commentary-source' }, h('summary', null, 'Source'), unit.item.source) : null);
}

/** A format format.js knows ({x|compact}), else one of the library's number formats ({x|$short}). */
function formatOne(value, format, arg) {
  if (format in FORMATS) return FORMATS[format](value, arg);
  const H = host();
  if (H?.core?.specOk(format)) return H.format(value, format);
  throw new Error(`unknown format "${format}"`);
}
/** Wording -> [{ text }, { text: the note's words, note: "C2" }, ...]; a [[C2]] the commentary file in use lacks: dropped. */
function notePieces(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(NOTE_TOKEN)) {   // a note the file in use lacks shows nothing (run.py check names it)
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (NOTES[m[1]]) out.push({ text: NOTES[m[1]].commentary, note: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
/** Text -> [{ text, missing?, calc?, note? }]: each {name|format} filled (calc: { metric, format }), or "[missing: ...]"
 *  when it cannot be; each [[C2]] the note's words (note: its id). */
function segmentsOf(template, figures = {}) {
  const t = String(template ?? '');
  const out = [];
  let last = 0;
  const refs = parseRefs(t);
  let at = 0;
  for (const ref of refs) {
    const start = t.indexOf(ref.raw, at);
    if (start > last) out.push({ text: t.slice(last, start) });
    last = at = start + ref.raw.length;
    const missing = () => out.push({ text: `[missing: ${ref.inner}]`, missing: true });
    if (!ref.metric || !(ref.metric in figures) || !ref.format) { missing(); continue; }
    try {
      out.push({ text: formatOne(figures[ref.metric], ref.format, ref.arg), calc: { metric: ref.metric, format: ref.arg ? `${ref.format}:${ref.arg}` : ref.format } });
    } catch { missing(); }
  }
  if (last < t.length) out.push({ text: t.slice(last) });
  return out.flatMap((s) => (s.missing || s.calc ? [s] : notePieces(s.text)));
}
const plain = (template, figures) => segmentsOf(template, figures).map((s) => s.text).join('');
/** A section's headline, note line or basis. Dev mode: marked and editable (field, index: where it sits in its words entry). */
function Words({ text, figures, sid, field, index, marks = true }) {
  if (D) return h(D.Text, { sid, field, index, template: text, segs: segmentsOf(text, figures), marks });
  return segmentsOf(text, figures).map((s, i) => (s.missing ? h('mark', { key: i, className: 'missing' }, s.text) : s.text));
}

/* ---------- drawing a visual ---------- */
/** A visual's own library (its header's // loads: urls), loaded once per page, in order. */
const loading = {};
function loadScripts(urls = []) {
  return urls.reduce((ready, url) => ready.then(() => (loading[url] ??= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = url;
    s.onload = ok;
    s.onerror = () => { delete loading[url]; fail(new Error(`could not load ${url} (no internet?)`)); };
    document.head.appendChild(s);
  }))), Promise.resolve());
}

/** [[C2]] among the sentences an HTML visual returned: replaced by that note's words, in a data-note span. */
function fillVisualNotes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (/\[\[C\d+\]\]/.test(n.nodeValue) && !n.parentElement?.closest('script, style')) hits.push(n);
  for (const n of hits) {
    const frag = document.createDocumentFragment();
    let last = 0;
    const v = n.nodeValue;
    for (const m of v.matchAll(NOTE_TOKEN)) {
      if (m.index > last) frag.append(v.slice(last, m.index));
      if (NOTES[m[1]]) {
        const sp = document.createElement('span');
        sp.setAttribute('data-note', m[1]);
        sp.textContent = NOTES[m[1]].commentary;
        frag.append(sp);
      }   // a note the commentary file in use lacks: nothing
      last = m.index + m[0].length;
    }
    frag.append(v.slice(last));
    n.replaceWith(frag);
  }
}

/** The card frames a visual suits, from its own "// frames:" line (a library hero card or table keeps it): a list, or null for
 *  any (no line, or "any"). */
function framesOf(script) {
  const m = /^\/\/\s*frames:\s*(.*)$/m.exec(String(script ?? ''));
  const v = m ? m[1].trim() : '';
  return !v || /^any\b/i.test(v) ? null : v.split(/[;,]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
}
/** The section's card frame on every top-level .lib-card box (hero card, table); a section holding one drops its own border.
 *  The page's frame is left off a visual whose "// frames:" line does not name it (a section's own card_frames line wins). */
function frameCards(root, id, frames, script) {
  const own = Object.prototype.hasOwnProperty.call(frames.sections, id);
  const suits = framesOf(script);
  const name = own ? frames.sections[id] : frames.default && suits && !suits.includes(String(frames.default).toLowerCase()) ? null : frames.default;
  let framed = false;
  for (const c of root.querySelectorAll('.lib-card')) {
    if (c.parentElement?.closest('.lib-card')) continue;
    if (name) { c.setAttribute('data-card-frame', name); framed = true; } else c.removeAttribute('data-card-frame');
  }
  const sec = root.closest('section.section');
  if (sec) { if (framed) sec.setAttribute('data-framed', ''); else sec.removeAttribute('data-framed'); }
}

/** Problems a drawing leaves (cut-off or overlapping text, a table too wide), on the section as data-faults. */
function noteFaults(el, problems) {
  const section = el?.closest('section.section');
  if (!section) return;
  if (problems.length) section.dataset.faults = problems.join(' | ');
  else delete section.dataset.faults;
}

/** The category labels fitted to a new width (a resize, or the narrower printed page): categoryPatch's fit, and on an x axis
 *  it no longer fits, ECharts' own thinning back (the script's own label settings are left alone). */
function categoryRefit(raw, width) {
  const got = categoryPatch(raw, width) ?? {};
  const out = {};
  for (const key of ['xAxis', 'yAxis']) {
    const axes = [].concat(raw[key] ?? []);
    if (!axes.length) continue;
    out[key] = axes.map((a, i) => {
      const p = got[key]?.[i];
      if (p && Object.keys(p).length) return key === 'xAxis' ? { axisLabel: { rotate: 0, overflow: 'none', ...p.axisLabel } } : p;   // no turn or wrap left from the last width
      const l = a?.axisLabel ?? {};
      if (key !== 'xAxis' || a?.type !== 'category' || l.interval !== undefined || l.width !== undefined || l.rotate !== undefined) return {};
      return { axisLabel: { interval: 'auto', hideOverlap: true, rotate: 0, overflow: 'none' } };
    });
  }
  return out;
}

/** One visual: its script run by the runtime on the section's rows, again on every rows change. */
function Visual({ id, script, rows, basis, figures, frames }) {
  const box = useRef(null);
  const wrap = useRef(null);
  const state = useRef({ waiting: false, size: '' });
  const H = host();
  const hd = H ? H.header(script) : { from: null, file: null, loads: [], maps: [] };
  const needs = [...(hd.loads ?? []), ...(hd.maps ?? []).map((m) => `lib/maps/${m}.js`)];   // an outside chart library; a map (lib/maps/)
  const use = (hd.from || '').split(' ')[0];
  const file = whereIs(id).visual;
  const motion = MOTIONS[id];   // played once by the runtime as the box first comes into view; the box stays armed through redraws

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !H) return undefined;
    const files = { [id]: rows };
    if (hd.file && hd.file !== id) files[hd.file] = rows;
    let gone = false;
    const draw = () => {
      if (gone) return;
      H.echarts = window.echarts;
      const pre = H.run(script, files);   // what the script returns (no drawing): its kind, and the option as written
      const kind = pre.error ? 'fail' : H.core.kindOf(pre.out);
      el.classList.toggle('chart', kind === 'option' || kind === 'draw');
      if (kind !== 'html' && kind !== 'fail' && !el.clientWidth) { state.current.waiting = true; return; }   // not on screen yet: drawn once it is
      state.current.waiting = false;
      H.drawVisual(el, script, files);
      if (kind === 'html') { fillVisualNotes(el); if (D) D.markHtml(el, id); }
      frameCards(el, id, frames, script);
      el.dataset.rows = String(rows.length);
      el.dataset.drawn = String(Number(el.dataset.drawn ?? 0) + 1);
      if (kind === 'html') { noteFaults(el, htmlFaults(wrap.current, file)); return; }
      if (kind !== 'option') { noteFaults(el, []); return; }
      const c = el._chart;
      if (!c) return;
      const raw = pre.out;
      state.current.raw = raw;
      const parts = partsOf(raw);
      const cats = categoryPatch(raw, el.clientWidth);
      if (cats) c.setOption(cats);
      let rounds = 0;
      c.on('finished', () => {
        if (gone || c.isDisposed() || !el.clientWidth) return;
        const faults = drawingFaults(el, parts);
        const patch = rounds < 3 && faults.length ? fitPatch(raw, c.getOption(), el, faults) : null;
        if (patch) {
          rounds += 1;
          setTimeout(() => { if (!c.isDisposed()) c.setOption(patch); }, 0);   // not inside ECharts' own draw
          return;
        }
        noteFaults(el, faultLines(faults, raw, c.getOption(), el, file));
      });
    };
    loadScripts(needs).then(draw, (e) => noteFaults(el, [e.message]));
    const refit = () => {   // a new width: the chart resized and its category labels fitted again
      const c = el._chart;
      if (!c || c.isDisposed()) return;
      c.resize();
      if (state.current.raw) c.setOption(categoryRefit(state.current.raw, el.clientWidth));
    };
    const ro = new ResizeObserver(() => {
      const now = `${el.clientWidth}x${el.clientHeight}`;
      if (now === state.current.size) return;
      state.current.size = now;
      if (!el.clientWidth) return;
      if (state.current.waiting) loadScripts(needs).then(draw, () => {});
      else refit();
    });
    ro.observe(el);
    const printing = window.matchMedia('print');   // printed pages are narrower: charts redraw to the printed width and back
    const onPrint = () => { if (el.clientWidth) { if (state.current.waiting) loadScripts(needs).then(draw, () => {}); else refit(); } };
    printing.addEventListener('change', onPrint);
    return () => { gone = true; ro.disconnect(); printing.removeEventListener('change', onPrint); };
  }, [script, rows]); // eslint-disable-line react-hooks/exhaustive-deps

  return h('div', { 'data-item': use, ref: wrap },
    h('div', {
      'data-visual': '', 'data-visual-file': file, ref: box,
      'data-motion': motion?.kind,
      'data-motion-settings': motion && Object.keys(motion.settings).length ? JSON.stringify(motion.settings) : undefined,
    }),
    basis ? h('p', { className: 'basis' }, D ? h(Words, { text: basis, figures, sid: id, field: 'basis', marks: false }) : plain(basis, figures)) : null);
}

/* ---------- a section box: headline, note lines, visual, basis ---------- */
const EMPTY = 'No data for this selection';   // every section whose reply has no rows, the same line (nothing set per section)
function Section({ id, hideTitle, frames }) {
  useVersion();   // drawn again on every filter change (tags, commentary, what it asks with)
  const [files, setFiles] = useState(null);   // { settings, script } or { error }
  const [data, setData] = useState({ loading: true });   // { result?, error?, loading }

  useEffect(() => {
    filesOf(id).then(setFiles, (e) => setFiles({ error: e.message }));
  }, [id]);
  const settings = files?.settings ?? {};
  const where = whereIs(id);   // known from the page map at once: the first request already leaves out what it ignores
  // filters this section does not follow: those its table "ignores" and those placed on another tab or section (the server drops them too)
  const ignores = [...new Set([...where.ignores, ...SPECS.filter((f) => !reaches(f, id)).map((f) => f.name)])]
    .filter((n) => !slowNames().includes(n));   // a slow filter picks the saved copy every section reads
  const used = Object.fromEntries(Object.entries(filters).filter(([k]) => !ignores.includes(k)));
  const ask = JSON.stringify(used);   // asked again only when a filter it follows changes (a slow one: another saved copy)
  useEffect(() => {
    let gone = false;
    setData((d) => ({ ...d, loading: true }));
    getSection(id, JSON.parse(ask)).then(
      (result) => { if (!gone) setData({ result, loading: false }); },
      (e) => { if (!gone) setData({ error: e.message || String(e), loading: false }); },
    );
    return () => { gone = true; };
  }, [id, ask]);

  const result = data.error ? null : data.result;
  const figures = result?.figures ?? {};
  // no rows for the filters in force: one standard line in place of the headline, note lines, picture and basis
  const empty = !!(files && !files.error && result && result.rows.length === 0);
  const ready = !!(result && settings.headline) && !empty;
  const title = ready ? plain(settings.headline, figures) : empty ? EMPTY : '';   // nothing until the figures arrive
  const notes = [].concat(settings.note ?? []).filter((n) => String(n).trim());
  // a summary band brings its own panel and headline: no box, the heading for screen readers only (with no rows, or a part
  // that could not load, it has no panel: the plain box holds the one line)
  const bare = settings.kind === 'hero' && !empty && !files?.error && !data.error;
  const unit = where.commentary ? unitFor(where.commentary, used) : null;
  const tags = SPECS.filter((f) => ignores.includes(f.name) && filters[f.name] !== undefined);   // set, but not narrowing this one
  const own = placed(`section:${id}`);
  const titled = !(hideTitle || bare || empty);

  let body;
  if (files?.error) body = h('div', { className: 'section-error' }, `This section could not load: ${files.error}`);
  else if (data.error) body = h('div', { className: 'section-error' }, `This section's data could not load: ${data.error}`);
  else if (!files || !result) body = h('div', { className: 'section-loading', 'aria-busy': 'true' }, 'Loading...');
  else if (empty) body = [h('p', { key: 'empty', className: 'section-empty', 'data-empty': '' }, EMPTY), h(Commentary, { key: 'commentary', unit })];
  else {
    body = [
      notes.length ? h('ul', { key: 'note', className: 'note' }, notes.map((n, i) => h('li', { key: i },
        h(Words, { text: n, figures, sid: id, field: 'note', index: [].concat(settings.note ?? []).indexOf(n) })))) : null,
      files.script
        ? h(Visual, { key: 'visual', id, script: files.script, rows: result.rows, basis: settings.basis, figures, frames })
        : settings.basis ? h('p', { key: 'basis', className: 'basis' },
          D ? h(Words, { text: settings.basis, figures, sid: id, field: 'basis', marks: false }) : plain(settings.basis, figures)) : null,
      h(Commentary, { key: 'commentary', unit }),
    ];
  }

  return h('section', {
    className: `section${bare ? ' bare' : ''}${data.loading && result ? ' refreshing' : ''}`,
    id, 'data-section': id, 'data-kind': settings.kind,
  },
  D ? h(D.SectionPill, { live: { id, settings, where, script: files?.script ?? null, result, filters, ignores,
    figuresUsed: [settings.headline, ...notes, settings.basis].flatMap((t) => parseRefs(String(t ?? '')).map((r) => r.metric)) } }) : null,
  // a filter set but not narrowing this section: a tag on the card's top edge, out of the flow, so the card's headline,
  // note and visual sit where they would without it (the cards of a row stay level)
  tags.length ? h('div', { className: 'scope-tags' },
    tags.map((f) => h('span', { key: `tag-${f.name}`, className: 'scope-tag', title: `${f.label} does not narrow this section` }, `${f.label}: all`))) : null,
  h('div', { className: 'section-top' },
    titled ? null : h('h2', { className: 'sr-only' }, title),
    titled || own.length
      ? h('header', { className: 'section-head' },
        titled ? h('h2', { key: 'title', className: ready ? null : 'pending' }, ready ? h(Words, { text: settings.headline, figures, sid: id, field: 'headline' }) : null) : null,
        own.length ? h(FilterBar, { key: 'filters', specs: own, className: 'section-filters' }) : null)
      : null),
  h('div', { className: 'section-body' }, body));
}

/* ---------- the page: masthead, tabs, rows ---------- */
/** "s4_paid_by_type:2" -> { id: "s4_paid_by_type", share: 2 } (no ":N" or a bad one: share 1). */
function splitEntry(entry) {
  const text = String(entry ?? '');
  const at = text.indexOf(':');
  if (at < 0) return { id: text, share: 1 };
  const n = text.slice(at + 1);
  return { id: text.slice(0, at), share: /^[1-9]\d*$/.test(n) ? Number(n) : 1 };
}
/** A tab's sections list -> blocks: a plain id, or a row (a nested list) with its shares. A section listed twice shows once. */
function blocksOf(tab, seen) {
  const fresh = (id) => id && !seen.has(id) && seen.add(id);
  return (Array.isArray(tab.sections) ? tab.sections : []).flatMap((e, i) => {
    if (typeof e === 'string') { const { id } = splitEntry(e); return fresh(id) ? [{ id }] : []; }
    if (!Array.isArray(e)) return [];
    const items = e.filter((x) => typeof x === 'string').map(splitEntry).filter((x) => fresh(x.id));
    return items.length ? [{ row: `${tab.id}:${i}`, items }] : [];
  });
}

const tabInHash = () => new URLSearchParams(window.location.hash.slice(1)).get('tab');
function writeTab(id) {
  TAB = id;
  writeHash();
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-09-30" -> "Sep 30, 2026" (anything else as it is). */
function dayText(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ''));
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : String(v ?? '');
}
const filled = (x) => x !== undefined && x !== null && String(x).trim() !== '';
/** The masthead: the page map's words, the period box (getMeta data_through of the copy on screen), Updated (the page
 *  map's date, else the day the copy on screen was saved) and By. */
function Masthead({ map, meta }) {
  const period = filled(meta.data_through) ? `Data through ${dayText(meta.data_through)}` : '';
  const updated = filled(map.date) ? map.date : filled(meta.updated) ? dayText(meta.updated) : '';
  if (![map.title, map.description, map.prepared_by, updated, map.logo, period].some(filled)) return null;
  return h('header', { className: 'masthead' },
    h('div', { className: 'page-col masthead-in' },
      h('div', { className: 'masthead-id' },
        filled(map.logo) ? h('img', { src: map.logo, alt: '' }) : null,
        filled(map.title) ? h('h1', null, map.title) : null,
        filled(map.description) ? h('p', { className: 'description' }, map.description) : null),
      period || updated || filled(map.prepared_by)
        ? h('p', { className: 'meta-line' },
          period ? h('span', { className: 'period' }, period) : null,
          updated ? h('span', { className: 'meta-f' }, 'Updated ', h('b', null, updated)) : null,
          filled(map.prepared_by) ? h('span', { className: 'meta-f' }, 'By ', h('b', null, map.prepared_by)) : null)
        : null));
}

/* ---------- a library masthead: page map "masthead": "masthead.html" (no line: the frame's own Masthead above) ---------- */
// Its files sit beside masthead.html: masthead.css, masthead.visual.js (the {{period}} box: const file = "meta", one row,
// what getMeta() returns) and masthead.<spot>.visual.js for any other {{spot}} (const file = "<section id>": that section's
// rows under the filters in force). {{title}}, {{description}}, {{prepared_by}}, {{date}} (the page map's date, else the
// day the data was last loaded) and {{logo}} come from the page map; an empty place's own element is removed.
const MAST_WORDS = ['title', 'description', 'prepared_by', 'date', 'logo'];
const placeNames = (html) => [...new Set([...String(html ?? '').matchAll(/\{\{([A-Za-z][\w-]*)\}\}/g)].map((m) => m[1]))];
/** {{places}} filled: text (escaped), { html } as given, '' removes the element holding only that place. */
function fillPlaces(html, values) {
  let out = String(html ?? '');
  for (const name of placeNames(out)) {
    const v = values[name];
    if (v === '' || v === null || v === undefined || (typeof v === 'object' && !v.html)) {
      const own = new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*>\\s*\\{\\{${name}\\}\\}\\s*</\\1>`, 'g');
      out = own.test(out) ? out.replace(own, '') : out.split(`{{${name}}}`).join('');
    } else out = out.split(`{{${name}}}`).join(typeof v === 'object' ? v.html : esc(v));
  }
  return out;
}
/** { path, html, boxes: { spot: { file, script, reads, loads } } }, its css added; null (no line, or it failed): the frame's own. */
async function loadMasthead(map) {
  if (!map.masthead) return null;
  const path = String(map.masthead);
  try {
    const html = await getFile(path, 'text');
    const dir = path.replace(/[^/]*$/, '');
    await addCss(path.replace(/\.html$/i, '.css'));
    const boxes = {};
    for (const spot of placeNames(html).filter((n) => !MAST_WORDS.includes(n))) {
      const file = `${dir}masthead${spot === 'period' ? '' : `.${spot}`}.visual.js`;
      const script = await getFile(file, 'text', true).catch(() => null);
      if (script === null) { console.warn(`${path}: {{${spot}}} has no ${file}; that place is left out`); continue; }
      const hd = host()?.header(script) ?? {};
      // the period box always reads the meta row (its const file may still say the library's "sample"); any other box a section
      boxes[spot] = { file, script, reads: spot === 'period' ? 'meta' : hd.file || 'meta', name: hd.file || 'meta', loads: hd.loads ?? [] };
    }
    return { path, html, boxes };
  } catch (e) {
    console.warn(`page-map.json "masthead": ${e.message}; the frame's own page top is shown`);
    return null;
  }
}
function LibMasthead({ map, meta, mast }) {
  useVersion();   // the boxes that read a section follow every filter change
  const box = useRef(null);
  const logo = String(map.logo ?? '').trim();
  const values = {
    title: map.title ?? '', description: map.description ?? '', prepared_by: map.prepared_by ?? '',
    date: filled(map.date) ? map.date : filled(meta.updated) ? dayText(meta.updated) : '',
    logo: !logo ? '' : logo.startsWith('<') ? { html: logo } : { html: `<img src="${esc(logo)}" alt="">` },
  };
  for (const spot of placeNames(mast.html)) {
    if (MAST_WORDS.includes(spot)) continue;
    values[spot] = !mast.boxes[spot] ? ''
      : spot === 'period' ? { html: `<span data-masthead-box="period"></span>` }
        : { html: `<div class="masthead-box" data-item="masthead-${esc(spot)}"><div data-masthead-box="${esc(spot)}"></div></div>` };
  }
  const html = fillPlaces(mast.html, values).replace(/^\s*<!--[\s\S]*?-->/, '').trim();
  useLayoutEffect(() => { box.current.innerHTML = html; }, [html]);
  const asked = JSON.stringify(filters);
  useEffect(() => {
    const H = host();
    if (!H) return undefined;
    let gone = false;
    for (const [spot, b] of Object.entries(mast.boxes)) {
      const el = box.current.querySelector(`[data-masthead-box="${spot}"]`);
      if (!el) continue;
      const draw = (rows) => {
        if (gone) return;
        H.echarts = window.echarts;
        el.setAttribute('data-visual', '');
        el.setAttribute('data-visual-file', b.file);
        const given = { [b.reads]: rows, [b.name]: rows };
        const pre = H.run(b.script, given);
        const kind = pre.error ? 'fail' : H.core.kindOf(pre.out);
        el.classList.toggle('chart', kind === 'option' || kind === 'draw');
        H.drawVisual(el, b.script, given);
      };
      const rows = b.reads === 'meta' ? Promise.resolve([meta]) : getSection(b.reads, JSON.parse(asked)).then((r) => r.rows);
      Promise.all([rows, loadScripts(b.loads)]).then(([r]) => draw(r), (e) => {
        if (!gone) el.textContent = '';
        console.warn(`${b.file}: ${e.message}`);
      });
    }
    return () => { gone = true; };
  }, [html, asked, meta]); // eslint-disable-line react-hooks/exhaustive-deps
  return h('div', { className: 'lib-masthead', 'data-masthead-file': mast.path, ref: box });
}

/** The page map's nav: its markup and css as copied; the frame draws one link per tab into its [data-nav] element (buttons
 *  with role tab when its css styles tabs, else links) and marks the tab on screen. */
function NavBar({ nav, tabs, tab, onPick }) {
  const host = useRef(null);
  const items = useRef([]);
  const key = tabs.map((t) => `${t.id}:${t.label}`).join('|');
  useLayoutEffect(() => {
    const el = host.current;
    el.innerHTML = nav.html;
    el.firstElementChild?.setAttribute('data-ready', '');   // the nav's own script leaves a ready nav alone
    const list = el.querySelector('[data-nav]');
    items.current = tabs.map((t) => {
      const a = document.createElement(nav.tabs ? 'button' : 'a');
      a.textContent = t.label ?? t.id;
      if (nav.tabs) { a.type = 'button'; a.setAttribute('role', 'tab'); } else a.href = `#tab=${encodeURIComponent(t.id)}`;
      a.addEventListener('click', (e) => { e.preventDefault(); onPick(t.id); });
      list?.appendChild(a);
      return a;
    });
    const onKey = (e) => {
      const all = items.current, i = all.indexOf(document.activeElement), last = all.length - 1;
      if (i < 0) return;
      const j = { ArrowRight: i === last ? 0 : i + 1, ArrowDown: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, ArrowUp: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
      if (j === undefined) return;
      e.preventDefault();
      all[j].focus();
      onPick(tabs[j].id);
    };
    list?.addEventListener('keydown', onKey);
    return () => list?.removeEventListener('keydown', onKey);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    items.current.forEach((a, i) => {
      const on = tabs[i]?.id === tab;
      if (nav.tabs) { a.setAttribute('aria-selected', String(on)); a.tabIndex = on ? 0 : -1; } else if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }, [tab, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return h('div', { className: 'nav-host', 'data-sits': nav.side ? 'side' : 'top', ref: host });
}

function App({ map, frames, nav, mast }) {
  useVersion();   // the reset notice and the masthead follow every change
  const meta = META;
  const tabs = (Array.isArray(map.tabs) ? map.tabs : []).filter((t) => t && t.id);
  const pick = (id) => (tabs.some((t) => t.id === id) ? id : tabs[0]?.id);
  const [tab, setTab] = useState(() => pick(tabInHash()));
  useEffect(() => { if (tab && tabs.length > 1) writeTab(tab); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onHash = () => setTab(pick(tabInHash()));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const noTitle = new Set(Array.isArray(map.no_title) ? map.no_title : []);
  const seen = new Set();
  const blocks = Object.fromEntries(tabs.map((t) => [t.id, blocksOf(t, seen)]));
  const box = (id) => h(Section, { key: id, id, hideTitle: noTitle.has(id), frames });
  const several = tabs.length > 1;

  // Every tab is built at once (its data asked, its charts drawn off screen at the page width), so a tab change is instant
  // and printing shows every tab, each under its label. Tabs not chosen are kept out of sight (data-tab-hidden, inert).
  const top = placed('dashboard');
  const navOn = several && !!nav;
  const tabRow = navOn
    ? h(NavBar, { nav, tabs, tab, onPick: setTab })
    : several
      ? h('nav', { className: 'tab-bar' },
        h('div', { className: 'page-col tab-list', role: 'tablist', 'aria-label': 'Tabs' },
          tabs.map((t) => h('button', {
            key: t.id, type: 'button', role: 'tab', 'aria-selected': t.id === tab, onClick: () => setTab(t.id),
          }, t.label ?? t.id))))
      : null;
  const side = navOn && nav.side;   // a rail: two columns under the filter band, the rail left, the tabs right
  const body = h('main', { className: 'page-col tabs-body' },
      tabs.map((t) => h('section', {
        key: t.id, className: 'tab-panel', 'data-tab': t.id, role: several ? 'tabpanel' : undefined, 'aria-label': t.label ?? t.id,
        'data-tab-hidden': t.id === tab ? undefined : '', inert: t.id === tab ? undefined : true,
      },
      several ? h('h2', { className: 'tab-print-head' }, t.label ?? t.id) : null,
      h(FilterBar, { specs: placed(`tab:${t.id}`), className: 'tab-level' }),
      h('div', { className: 'sections' },
        blocks[t.id].map((b) => (b.row
          ? h('div', {
            key: b.row, className: 'section-row', 'data-row': b.row,
            style: { '--row-cols': b.items.map((x) => `minmax(0, ${x.share}fr)`).join(' ') },
          }, b.items.map((x) => box(x.id)))
          : box(b.id)))))));
  return h('div', { className: 'page' },
    mast ? h(LibMasthead, { map, meta, mast }) : h(Masthead, { map, meta }),
    top.length || OLD_FILTERS
      ? h('div', { className: 'filter-band' }, h('div', { className: 'page-col' }, OLD_FILTERS
        ? h('div', { className: 'filter-bar' }, h('p', { className: 'filter-form-note' }, 'No filters shown: page-map.json "filters" needs the list form, [{ "name", "label", "kind", "column", "place" }].'))
        : h(FilterBar, { specs: top })))
      : null,
    NOTICE ? h('div', { className: 'page-col' }, h('p', { className: 'filter-notice', role: 'status' }, NOTICE)) : null,
    side ? null : tabRow,
    side ? h('div', { className: 'nav-side' }, tabRow, body) : body,
    filled(meta.source) ? h('div', { className: 'page-col' }, h('footer', { className: 'page-foot' }, h('span', null, `Source: ${meta.source}`))) : null);
}

/* ---------- start ---------- */
async function start() {
  const root = createRoot(document.getElementById('root'));
  try {
    const map = await getFile('page-map.json', 'json');
    if (map.title) document.title = map.title;
    MAP = map;
    SPECS = filterSpecs(map);
    VERSION = SPECS.find((f) => f.slow && f.version) ?? null;
    SECTION_TAB = sectionTabs(map);
    readHash();
    const [frames, state, nav, mast] = await Promise.all([
      loadPageFiles(map),
      SPECS.length ? getFilterState(filterParams()).catch((e) => { CHOICES_ERROR = e.message || String(e); return null; }) : null,
      loadNav(map),
      loadMasthead(map),
      loadMotions(map),
    ]);
    if (state) applyState(state);   // a link's values checked as a change would be: one with no rows goes back to All
    keepValid();
    writeHash();
    // the saved copy is known now: its masthead words and its version's commentary
    const [meta] = await Promise.all([
      getMeta(slowParams()).catch((e) => { console.warn(`masthead and footer words: ${e.message}`); return {}; }),
      loadCommentary(),
    ]);
    META = meta ?? {};
    if (DEV) {   // the author's view: its files load only now, only with ?dev=1
      try {
        const [mod] = await Promise.all([import('./lib/dev.js'), addCss('lib/dev.css')]);
        mod.init({ map, specs: SPECS, notes: NOTES, units: UNITS, cfile: CFILE, meta: meta ?? {}, choices: CHOICES, whereIs });
        D = mod;
      } catch (e) { console.warn(`dev mode did not load: ${e.message}`); }
    }
    root.render(h(App, { map, frames, nav, mast }));
    if (D) D.mountLayer();
  } catch (e) {
    root.render(h('div', { className: 'page' }, h('div', { className: 'section-error' }, `The dashboard could not load: ${e.message}`)));
  }
}
start();
