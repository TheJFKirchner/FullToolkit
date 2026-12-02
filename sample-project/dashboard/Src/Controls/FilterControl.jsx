// One filter, drawn by its own file, Src/Filters/<name>.filter.jsx (a library control copied by npm run new-filter; its
// header names the column, label and type, which the analysis server reads; its place is a line in page-map.json). The file only draws and reports a
// change; the filter state, the queries and the ignore rules stay where they are (FilterContext, the server).
// A slow filter (config "parameters") and an offline report's multi-select, date range, search or range (it can offer
// only the values it precomputed) are drawn with the slow-filter control's copy in Src/Controls/Library (SLOW_CONTROL in Filters/kinds.js).
import Select from './Select.jsx';
import { isStatic } from '../Lib/source.js';
import { useFilters } from '../Filters/FilterContext.jsx';
import { devKit } from '../Lib/devkit.js';
import { ALL, PERIOD_LABELS, SLOW_CONTROL, typeOf, valueText } from '../Filters/kinds.js';

const copies = import.meta.glob('./Library/CL-*.jsx', { eager: true });
export const LIBRARY = Object.fromEntries(Object.entries(copies).map(([file, m]) => [m.use ?? /CL-\d\d/.exec(file)[0], m]));
const files = import.meta.glob('../Filters/*.filter.jsx', { eager: true });
/** Every filter file: { name: module } (the name is the file's). */
export const FILTERS = Object.fromEntries(Object.entries(files).map(([file, m]) => [/([^/]+)\.filter\.jsx$/.exec(file)[1], m]));

/** A copy's own CSS, once per page (React hoists and de-duplicates it by href). */
export function ControlStyle({ id, filter }) {
  const css = filter ? FILTERS[filter]?.css : LIBRARY[id]?.css;
  const href = filter ? `filter-${filter}` : `control-${id}`;
  return css ? <style href={href} precedence="default">{css}</style> : null;
}

const optionList = (spec, type) => (spec.options ?? []).map((o) => (o && typeof o === 'object' ? { value: String(o.value), label: String(o.label ?? o.value) } : {
  value: o,
  label: type === 'period' ? spec.labels?.[o] ?? PERIOD_LABELS[o] ?? o : type === 'choice' ? String(o) : o === ALL ? 'All' : valueText(spec, o),
}));

/** name: the filter's name (its file), or a slow parameter's; spec: the filter as the server describes it ({ label,
 *  options, type, control, range, labels, text }). Dependent filters: the list is the one the other filters in force
 *  leave (FilterContext `options`); narrow={false} (a slow parameter) keeps spec.options. slow: draw with the slow-filter control. */
export default function FilterControl({ name, spec: given, value, onChange, label, disabled, title, onBand, narrow = true, slow = false }) {
  const { options: narrowed } = useFilters();
  const spec = narrow && narrowed?.[name] ? { ...given, options: narrowed[name] } : given;
  const type = typeOf(spec);
  const dropdown = slow || (isStatic && ['multi', 'dates', 'search', 'range'].includes(type));   // only the report's precomputed values
  const own = dropdown ? null : FILTERS[name];
  const copy = own ?? LIBRARY[SLOW_CONTROL];
  const words = label ?? spec.label;
  const K = import.meta.env.DEV && !onBand ? devKit() : null;   // the author's dev page: a label on each filter (not its chip on the band)
  if (!copy?.default) {
    console.warn(`filter ${name}: no ${own === null && !dropdown ? `Src/Filters/${name}.filter.jsx (npm run new-filter)` : `copy of ${SLOW_CONTROL} in Src/Controls/Library (npm run controls)`}; drawn as a plain list`);
    const select = <Select label={words} value={value} options={optionList(spec, type)} onChange={onChange} disabled={disabled} title={title} />;
    return K ? <K.Filter name={name} spec={spec}>{select}</K.Filter> : select;
  }
  const Control = copy.default;
  const asDropdown = !own;
  const control = (
    <>
      {own ? <ControlStyle filter={name} /> : <ControlStyle id={SLOW_CONTROL} />}
      <Control name={name} label={words} value={value ?? ALL} options={asDropdown ? optionList(spec, type) : spec.options} spec={spec}
        onChange={onChange} disabled={disabled} title={title} onBand={onBand} />
    </>
  );
  return K ? <K.Filter name={name} spec={spec}>{control}</K.Filter> : control;
}
