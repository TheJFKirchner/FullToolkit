// CL-08 toggle, converted from the design library to React. Same classes and look (tool/controls.css).
// An on and off switch (role switch) with its label and its state written beside it; a click, Space or Enter turns it over
// and sends true (on) or false (off).
// <Toggle name="last_year" label="Show last year" value={true} onChange={(on) => ...} />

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
