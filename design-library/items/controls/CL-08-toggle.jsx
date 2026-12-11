// CL-08 toggle, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// In a dashboard it is part of the shared code (tool/controls/Toggle.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "toggle". Nothing to copy by hand.
// An on and off switch (role switch) with its label and its state written beside it; a click, Space or Enter turns it over
// and sends true (on) or false (off).
// <Toggle name="last_year" label="Show last year" value={true} onChange={(on) => ...} />
import { useState } from "react";

export function Toggle({ name, label, value, onChange }) {
  const on = value !== false;
  return (
    <button type="button" className="cl-switch" role="switch" aria-checked={on ? "true" : "false"} data-control="toggle" data-name={name} onClick={() => onChange(!on)}>
      <span className="cl-track" aria-hidden="true" />
      <span className="cl-text">{label}</span>
      <span className="cl-state" aria-hidden="true">{on ? "On" : "Off"}</span>
    </button>
  );
}

// the library's made-up sample: on first
export const sample = { label: "Show last year", start: true };

export default function Preview() {
  const [v, setV] = useState(sample.start);
  return <Toggle name="sample" label={sample.label} value={v} onChange={setV} />;
}
