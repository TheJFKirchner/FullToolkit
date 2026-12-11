// CL-04 buttons, converted from the design library to React. Same classes and look (tool/controls.css).
// A row of buttons, one per option, in order: the first the main action (solid), the others secondary (outline).
// A press sends that option's value. The look shows no chosen button (as the library's); aria-pressed tells a screen reader which one is.
// <Buttons name="view" label="Actions" options={[{ value: "detail", label: "Show detail" }]} value={null} onChange={(v) => ...} />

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
