// One filter, drawn with the design-library control its type or config names (Src/Filters/kinds.js), from the
// dashboard's own copy in Src/Controls/Library/<id>.jsx (npm run controls copies them). The control only draws and
// reports a change; the filter state, the queries and the ignore rules stay where they are (FilterContext, the server).
// An offline report can only offer the values it precomputed, so there a multi-select, a date range or a search
// offers the report's listed values as a dropdown (CL-05).
import Select from './Select.jsx';
import { isStatic } from '../Lib/source.js';
import { useFilters } from '../Filters/FilterContext.jsx';
import { devKit } from '../Lib/devkit.js';
import { ALL, PERIOD_LABELS, controlOf, typeOf, valueText } from '../Filters/kinds.js';

const copies = import.meta.glob('./Library/CL-*.jsx', { eager: true });
export const LIBRARY = Object.fromEntries(Object.entries(copies).map(([file, m]) => [m.use ?? /CL-\d\d/.exec(file)[0], m]));

/** A control copy's own CSS, once per page (React hoists and de-duplicates it by href). */
export function ControlStyle({ id }) {
  const css = LIBRARY[id]?.css;
  return css ? <style href={`control-${id}`} precedence="default">{css}</style> : null;
}

const optionList = (spec, type) => (spec.options ?? []).map((o) => (o && typeof o === 'object' ? { value: String(o.value), label: String(o.label ?? o.value) } : {
  value: o,
  label: type === 'period' ? spec.labels?.[o] ?? PERIOD_LABELS[o] ?? o : type === 'choice' ? String(o) : o === ALL ? 'All' : valueText(spec, o),
}));

/** spec: the filter as the server describes it ({ label, options, type, control, range, labels, text }).
 *  Dependent filters: the list is the one the other filters in force leave (FilterContext `options`); narrow={false}
 *  (a slow parameter) keeps spec.options. */
export default function FilterControl({ name, spec: given, value, onChange, label, disabled, title, onBand, narrow = true }) {
  const { options: narrowed } = useFilters();
  const spec = narrow && narrowed?.[name] ? { ...given, options: narrowed[name] } : given;
  const type = typeOf(spec);
  let id = controlOf(spec);
  if (isStatic && ['multi', 'dates', 'search', 'range'].includes(type)) id = 'CL-05';   // only the report's precomputed values
  const copy = LIBRARY[id];
  const words = label ?? spec.label;
  const K = import.meta.env.DEV && !onBand ? devKit() : null;   // the author's dev page: a label on each filter (not its chip on the band)
  if (!copy?.default) {
    console.warn(`filter ${name}: no copy of control ${id} in Src/Controls/Library (npm run controls); drawn as a plain list`);
    const select = <Select label={words} value={value} options={optionList(spec, type)} onChange={onChange} disabled={disabled} title={title} />;
    return K ? <K.Filter name={name} spec={spec}>{select}</K.Filter> : select;
  }
  const Control = copy.default;
  const control = (
    <>
      <ControlStyle id={id} />
      <Control name={name} label={words} value={value ?? ALL} options={id === 'CL-05' ? optionList(spec, type) : spec.options} spec={spec}
        onChange={onChange} disabled={disabled} title={title} onBand={onBand} />
    </>
  );
  return K ? <K.Filter name={name} spec={spec}>{control}</K.Filter> : control;
}
