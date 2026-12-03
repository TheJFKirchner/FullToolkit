// Data source for a report file made by tools/export.py: answers from the results embedded in the file, no server.
// Reads window.__DASH_EXPORT__ (set by the file's first script): { filters, meta, sections: { id: { key: answer } },
//   varies: { id: [filter names its answers change with: those that reach it, by place and "ignores"] }, states: { key: { name: { choices } } } }; key = JSON of the
//   selectable filters set, names sorted. states holds only the combinations kept: one not there is not offered.
// Same functions as data.local.js: getSection(id, filters), getFilterState(query, changed), getFilters(), getMeta(),
//   health(); setSlowFilter, reloadData and loadStatus throw (a report file holds its data as exported).
const E = window.__DASH_EXPORT__ || {};
const set = (v) => v !== undefined && v !== null && v !== '' && v !== 'All';

function keyOf(names, values) {
  const chosen = {};
  for (const k of [...names].sort()) if (set(values[k])) chosen[k] = String(values[k]);
  return JSON.stringify(chosen);
}

export async function getSection(id, filters = {}) {
  const all = E.sections && E.sections[id];
  if (!all) throw new Error(`section ${id} is not in this file`);
  const answer = all[keyOf((E.varies && E.varies[id]) || [], filters || {})];
  if (!answer) throw new Error('this filter choice is not in this file');
  if (answer.error) throw new Error(answer.error);
  return { rows: Array.isArray(answer.rows) ? answer.rows : [], figures: answer.figures || {} };
}

/** As data.local.js: { filters, changes }. The lists come from the kept combination; a value that makes a combination not
 *  kept goes back to All (the filter just changed stands; the others in page-map order). */
export async function getFilterState(query = new URLSearchParams(), changed = '') {
  const names = Object.keys(E.filters || {});
  const states = E.states || {};
  const values = {};
  for (const n of names) { const v = new URLSearchParams(query).get(n); if (set(v)) values[n] = v; }
  const order = [...(changed && changed in values ? [changed] : []), ...names.filter((n) => n !== changed)];
  const kept = {}, changes = [];
  for (const n of order) {
    if (!(n in values)) continue;
    if (states[keyOf(names, { ...kept, [n]: values[n] })] || (n === changed && !Object.keys(kept).length)) { kept[n] = values[n]; continue; }
    changes.push({ name: n, from: values[n], to: null, because: Object.keys(kept)[0] ?? null });
  }
  const lists = states[keyOf(names, kept)] || E.filters || {};
  return { filters: JSON.parse(JSON.stringify(lists)), changes };
}

export async function getFilters() {
  return (await getFilterState()).filters;
}

const notHere = async () => { throw new Error('a report file holds its data as exported; it cannot load data again'); };
export const setSlowFilter = notHere;
export const reloadData = notHere;
export const loadStatus = notHere;

export async function getMeta() {
  return E.meta || {};
}

export async function health() {
  return true;
}
