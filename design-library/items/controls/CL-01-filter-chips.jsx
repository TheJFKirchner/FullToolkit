// CL-01 filter-chips, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// In a dashboard it is part of the shared code (tool/controls/FilterChips.jsx; its css in tool/controls.css): the filter band shows the filters set as chips under its controls. Nothing to copy by hand.
// The filters in force as removable chips: one chip per chosen value, in the options' order, each with its own remove button.
// Removing a chip moves focus to the next chip's button (or the previous one) and sends the values left. It never adds a value.
// <FilterChips name="region" label="Filters" options={[{ value: "East", label: "Region: East" }]} value={["East"]} onChange={(list) => ...} />
import { useEffect, useRef, useState } from "react";

export function FilterChips({ name, label, options, value, onChange }) {
  const chosen = Array.isArray(value) ? value : [];
  const shown = options.filter((o) => chosen.includes(o.value));
  const buttons = useRef([]);
  const [focusAt, setFocusAt] = useState(-1);
  useEffect(() => {   /* after a removal: the chip that took its place, or the one before */
    if (focusAt < 0) return;
    const b = buttons.current[Math.min(focusAt, shown.length - 1)];
    if (b) b.focus();
    setFocusAt(-1);
  }, [focusAt, shown.length]);
  const remove = (o, i) => {
    setFocusAt(i);
    onChange(chosen.filter((v) => v !== o.value));
  };
  buttons.current = [];
  return (
    <div className="lib-chips" role="group" data-control="chips" data-name={name} aria-label={label}>
      {shown.map((o, i) => (
        <span className="lib-chip" key={String(o.value)}>
          {o.label}
          <button type="button" aria-label={`Remove filter ${o.label}`} ref={(el) => { if (el) buttons.current[i] = el; }} onClick={() => remove(o, i)}>
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
        </span>
      ))}
    </div>
  );
}

// the library's made-up sample: two filters in force
export const sample = { label: "Filters", options: [{ value: "east", label: "Region: East" }, { value: "type1", label: "Product: Type 1" }], start: ["east", "type1"] };

export default function Preview() {
  const [v, setV] = useState(sample.start);
  return <FilterChips name="sample" label={sample.label} options={sample.options} value={v} onChange={setV} />;
}
