import { useEffect, useState } from 'react';
import { useFilters } from '../Filters/FilterContext.jsx';
import FilterControl, { ControlStyle, LIBRARY } from './FilterControl.jsx';
import { ALL, narrows, valueText } from '../Filters/kinds.js';
import { messages } from '../Filters/cascade.js';

/** Fast filters (instant: the Analysis server reruns the analytics on loaded data; each its own Src/Filters file) and slow filters, the config's
 *  "parameters" (re-query the source: changing one asks first, then re-runs the pipeline). Locked report filters
 *  are excluded by the caller. Used for the dashboard-wide bar (with the slow filters and the chips of the filters in
 *  force) and each page's bar (className "tab-level"). Section filters sit in the section's header (SectionFrame).
 *  Each filter is drawn by its own file (FilterControl); a slow filter with the dropdown (CL-05). */
export default function FilterBar({ names, meta, params = [], onParam, busy, className = '', chips = null }) {
  const { values, setFilter } = useFilters();
  if (!names.length && !params.length && !chips) return null;
  return (
    <div className={`filter-bar ${className}`.trim()}>
      {(names.length > 0 || params.length > 0) && (
        <div className="filter-row">
          {names.map((n) => (
            <FilterControl key={n} name={n} spec={meta.filters[n]} value={values[n]} onChange={(v) => setFilter(n, v)} />
          ))}
          {params.length > 0 && names.length > 0 && <span className="filter-sep" aria-hidden="true" />}
          {params.map((n) => {
            const p = meta.parameters[n];
            return (
              <FilterControl
                key={n}
                name={n}
                spec={{ label: p.label, type: 'choice', options: p.options }}
                label={<>{p.label} <span className="slow-mark" title="Changing this re-pulls the data (pipeline run)">⟳</span></>}
                value={p.value}
                narrow={false}
                slow
                disabled={busy}
                title="Changing this re-pulls the data (pipeline run)"
                onChange={(v) => onParam(n, v)}
              />
            );
          })}
        </div>
      )}
      {chips}
    </div>
  );
}

/** Dependent filters: a short line under the filters saying what a change set back to All or set to follow
 *  ("State set back to All: Maine has no data with Region West."). It fades after a few seconds (shown still, then
 *  removed, when the reader asks for reduced motion). The live region stays on the page so screen readers hear it. */
export function FilterNotice({ meta }) {
  const { notice } = useFilters();
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!notice) return undefined;
    setShown(notice);
    const timer = setTimeout(() => setShown((s) => (s === notice ? null : s)), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  const lines = shown ? messages(shown.changes, meta.filters, shown.values) : [];
  return (
    <div className="filter-notices" role="status" aria-live="polite">
      {lines.length > 0 && <p key={shown.id} className="filter-notice">{lines.join(' ')}</p>}
    </div>
  );
}

/** CL-01: one removable chip per filter in force (the reader may change it); removing one sets it back to All. */
export function ActiveChips({ names, meta, onBand }) {
  const { values, setFilter } = useFilters();
  const Chips = LIBRARY['CL-01']?.default;
  const live = names.filter((n) => narrows(meta.filters[n], values[n]));
  if (!Chips || !live.length) return null;
  return (
    <>
      <ControlStyle id="CL-01" />
      <Chips
        onBand={onBand}
        chips={live.map((n) => ({ key: n, name: meta.filters[n].label, label: `${meta.filters[n].label}: ${valueText(meta.filters[n], values[n])}`, onRemove: () => setFilter(n, ALL) }))}
      />
    </>
  );
}
