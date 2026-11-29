// Dependent ("cascading") filters on the page. The rules live in Analysis/Shared/cascade.py (the live dashboard asks
// the server, /api/filters); an offline report has no server, so reconcileCombos() applies the same rules to the
// filter combinations it precomputed (an option is offered only when a precomputed combination has it together with
// the values of the filters that narrow it, so every choice leads to a precomputed combination once the others are
// reset). messages() turns what was reset or set into the short line shown under the filters.
import { ALL, valueText } from './kinds.js';

/** Config order with every parent ("within") ahead of its children. */
function parentsFirst(names, within) {
  const out = [];
  const add = (n, depth = 0) => {
    if (out.includes(n) || depth > names.length) return;
    if (names.includes(within[n])) add(within[n], depth + 1);
    out.push(n);
  };
  names.forEach((n) => add(n));
  return out;
}

/** The offline report's version of /api/filters: { values, options, changes } from its precomputed combinations.
 *  meta = the report's meta ({ filters, cascade }), combos = [{ filter: value }], changed = latest first. */
export function reconcileCombos(meta, combos, values, changed = []) {
  if (!combos?.length) return { values, options: {}, changes: [] };
  const all = Object.keys(combos[0]);
  const names = (meta.cascade?.names ?? []).filter((n) => all.includes(n));
  const within = meta.cascade?.within ?? {};
  const vals = Object.fromEntries(all.map((n) => [n, values[n] ?? ALL]));
  const fits = (want) => combos.some((c) => Object.entries(want).every(([k, v]) => c[k] === v));
  const changes = [];
  const first = [...new Set(changed)].filter((n) => names.includes(n));
  const derived = [];
  for (const c of [...first]) {   // a child value sets its parent when the combinations allow only one
    let child = c;
    while (within[child] && names.includes(within[child]) && vals[child] !== ALL) {
      const p = within[child];
      if (first.includes(p) || derived.includes(p)) break;
      const others = Object.fromEntries(all.filter((n) => n !== p).map((n) => [n, vals[n]]));
      const found = [...new Set(combos.filter((x) => Object.entries(others).every(([k, v]) => x[k] === v)).map((x) => x[p]))].filter((v) => v !== ALL);
      if (found.length !== 1 || found[0] === vals[p]) break;
      changes.push({ name: p, from: vals[p], to: found[0], kind: 'within', because: child });
      vals[p] = found[0];
      derived.push(p);
      child = p;
    }
  }
  const kept = Object.fromEntries(all.filter((n) => !names.includes(n)).map((n) => [n, vals[n]]));
  const order = [...first, ...derived, ...parentsFirst(names, within).filter((n) => !first.includes(n) && !derived.includes(n))];
  const trusted = new Set([...first.slice(0, 1), ...derived]);
  for (const n of order) {
    if (trusted.has(n) || fits({ ...kept, [n]: vals[n] })) {
      kept[n] = vals[n];
      continue;
    }
    // back to All, or else the first of its values a precomputed combination has with the ones kept
    const to = [ALL, ...(meta.filters[n]?.options ?? [])].find((v) => fits({ ...kept, [n]: v }));
    if (to === undefined) {
      kept[n] = vals[n];
      continue;
    }
    const because = order.find((g) => g !== n && kept[g] !== undefined && kept[g] !== ALL && names.includes(g)) ?? null;
    changes.push({ name: n, from: vals[n], to, kind: 'reset', because });
    vals[n] = kept[n] = to;
  }
  // a list follows the fixed filters and the ones that narrow it (not a child's hold on its parent: a reader can
  // move to another region while a state is chosen; choosing it resets the state, above, on the next change)
  const narrowing = meta.cascade?.narrowing;
  const options = Object.fromEntries(names.map((n) => {
    const others = all.filter((k) => k !== n && (!names.includes(k) || !narrowing || (narrowing[n] ?? []).includes(k)));
    const ok = new Set(combos.filter((c) => others.every((k) => c[k] === vals[k])).map((c) => c[n]));
    return [n, (meta.filters[n]?.options ?? []).filter((v) => ok.has(v) || v === vals[n])];
  }));
  return { values: vals, options, changes };
}

/** The short line for what a change reset or set: "State set back to All: Maine has no data with Region West." */
export function messages(changes, filters, values) {
  const label = (n) => filters[n]?.label ?? n;
  const said = (n, v) => (filters[n] ? valueText(filters[n], v) : String(v));
  return (changes ?? []).map((c) => {
    if (c.kind === 'within') return `${label(c.name)} set to ${said(c.name, c.to)} to match ${label(c.because)} ${said(c.because, values[c.because])}.`;
    const to = c.to === ALL ? 'All' : said(c.name, c.to);
    const with_ = c.because ? ` with ${label(c.because)} ${said(c.because, values[c.because])}` : ' with the other filters';
    return `${label(c.name)} set back to ${to}: ${said(c.name, c.from)} has no data${with_}.`;
  });
}
