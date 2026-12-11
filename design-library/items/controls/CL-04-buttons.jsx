// CL-04 buttons, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// In a dashboard it is part of the shared code (tool/controls/Buttons.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "buttons". Nothing to copy by hand.
// A row of buttons, one per option, in order: the first the main action (solid), the others secondary (outline).
// A press sends that option's value. The look shows no chosen button (as the library's); aria-pressed tells a screen reader which one is.
// <Buttons name="view" label="Actions" options={[{ value: "detail", label: "Show detail" }]} value={null} onChange={(v) => ...} />
import { useState } from "react";

export function Buttons({ name, label, options, value, onChange }) {
  return (
    <div className="lib-btnrow" role="group" data-control="buttons" data-name={name} aria-label={label}>
      {options.map((o, i) => (
        <button type="button" key={String(o.value)} className={i ? "lib-btn sec" : "lib-btn pri"} data-value={o.value == null ? "" : o.value}
          aria-pressed={o.value === value ? "true" : "false"} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

// the library's made-up sample: two actions, none pressed yet
export const sample = { label: "Actions", options: [{ value: "Show detail", label: "Show detail" }, { value: "Show summary", label: "Show summary" }], start: null };

export default function Preview() {
  const [v, setV] = useState(sample.start);
  return <Buttons name="sample" label={sample.label} options={sample.options} value={v} onChange={setV} />;
}
