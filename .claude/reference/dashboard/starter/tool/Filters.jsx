// The filter band: one control per filter in dashboard.json "filters", in order, then a row of chips naming the filters now
// set (each removable). Each filter narrows the rows of every data file that has its column; "control" picks the control:
// dropdown (one value), buttons (one value, a button each), multi-select (several), period (one period), range (a number
// column between low and high), date-range (a date column from a start to an end day, with quick ranges), toggle (off:
// rows whose column holds "leaves_out" are left out), search (text in any of "columns", case ignored).
// The value each sends is plain text the address can hold: a range "low..high", a date-range "YYYY-MM-DD..YYYY-MM-DD",
// a toggle "off"; nothing (null, [] or "") is no filter.
// "all" null (an exported report whose script leaves out the all choice): no All option.
import { Dropdown } from "./controls/Dropdown.jsx";
import { MultiSelect } from "./controls/MultiSelect.jsx";
import { PeriodSwitch } from "./controls/PeriodSwitch.jsx";
import { Buttons } from "./controls/Buttons.jsx";
import { RangeGate } from "./controls/RangeGate.jsx";
import { DateRange } from "./controls/DateRange.jsx";
import { Toggle } from "./controls/Toggle.jsx";
import { SearchBox } from "./controls/SearchBox.jsx";
import { FilterChips } from "./controls/FilterChips.jsx";
import { format } from "./format.js";

/** a value as shown: a period "2026-08" as "Aug 26", a word with its first letter up */
export function shown(f, v) {
  if (f.labels && f.labels[v] != null) return f.labels[v];
  if (f.control === "period" && /^\d{4}-\d{2}/.test(v)) return format(v, "month");
  const s = String(v).replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const isSet = (v) => (Array.isArray(v) ? v.length > 0 : v != null && v !== "");

/** "low..high" as [low, high], or null */
function pair(v) {
  const p = String(v || "").split("..");
  return p.length === 2 && p[0] !== "" && p[1] !== "" ? p : null;
}

/** what a set filter holds, in words, for its chip */
export function said(f, v) {
  const p = pair(v);
  if (f.control === "range" && p) return `${format(+p[0], ",")} to ${format(+p[1], ",")}`;
  if (f.control === "date-range" && p) return `${p[0]} to ${p[1]}`;
  if (f.control === "toggle") return "Off";
  if (f.control === "search") return `"${v}"`;
  return [].concat(v).map((x) => shown(f, x)).join(", ");
}

function control(f, value, set) {
  const opts = f.values.map((v) => ({ value: v, label: shown(f, v) }));
  const all = f.all != null ? [{ value: null, label: f.all }] : [];
  switch (f.control) {
    case "multi-select":
      return <MultiSelect name={f.name} label={f.label} all={f.all} options={opts} value={value || []} onChange={set} />;
    case "period":
      return <PeriodSwitch name={f.name} label={f.label} all={f.all} options={opts} value={value ?? null} onChange={set} />;
    case "buttons":
      return <Buttons name={f.name} label={f.label} options={[...all, ...opts]} value={value ?? null} onChange={set} />;
    case "range": {
      const lo = +f.min, hi = +f.max, p = pair(value);
      return <RangeGate name={f.name} label={f.label} min={lo} max={hi} step={+f.step || 1}
        value={p ? { low: +p[0], high: +p[1] } : { low: lo, high: hi }}
        onChange={(v) => set(v.low <= lo && v.high >= hi ? null : `${v.low}..${v.high}`)} />;
    }
    case "date-range": {
      const p = pair(value);
      return <DateRange name={f.name} label={f.label} latest={f.max} earliest={f.min}
        value={p ? { from: p[0], to: p[1], preset: null } : { from: f.min, to: f.max, preset: null }}
        onChange={(v) => set(v.from <= f.min && v.to >= f.max ? null : `${v.from}..${v.to}`)} />;
    }
    case "toggle":
      return <Toggle name={f.name} label={f.label} value={value !== "off"} onChange={(on) => set(on ? null : "off")} />;
    case "search":
      return <SearchBox name={f.name} label={f.label} placeholder={f.placeholder || "Search"} value={value || ""} onChange={(t) => set(t || null)} />;
    default:
      return <Dropdown name={f.name} label={f.label} options={[...all, ...opts]} value={value ?? null} onChange={set} />;
  }
}

export function Filters({ filters, chosen, onChange }) {
  if (!filters.length) return null;
  const on = filters.filter((f) => isSet(chosen[f.name]));
  const clear = (f) => onChange(f.name, f.control === "multi-select" ? [] : null);
  return (
    <div className="filter-band">
      <div className="page-col">
        <div className="filter-row">
          {filters.map((f) => (
            <div className="filter" key={f.name} data-filter={f.name}>{control(f, chosen[f.name], (v) => onChange(f.name, v))}</div>
          ))}
        </div>
        {on.length ? (
          <div className="filter-chips" data-filter-chips>
            <FilterChips name="filters-set" label="Filters set" value={on.map((f) => f.name)}
              options={on.map((f) => ({ value: f.name, label: `${f.label}: ${said(f, chosen[f.name])}` }))}
              onChange={(left) => on.filter((f) => !left.includes(f.name)).forEach(clear)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
