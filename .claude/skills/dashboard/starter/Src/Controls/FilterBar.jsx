import { useFilters } from '../Filters/FilterContext.jsx';
import FilterControl, { ControlStyle, LIBRARY } from './FilterControl.jsx';
import { ALL, narrows, valueText } from '../Filters/kinds.js';

/** Fast filters (instant: the Analysis server reruns the analytics on loaded data) and slow filters, the config's
 *  "parameters" (re-query the source: changing one asks first, then re-runs the pipeline). Locked report filters
 *  are excluded by the caller. Used for the dashboard-wide bar (with the slow filters and the chips of the filters in
 *  force) and each page's bar (className "tab-level"). Section filters sit in the section's header (SectionFrame).
 *  Each filter is drawn with its library control (FilterControl); a slow filter with the dropdown (CL-05). */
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
