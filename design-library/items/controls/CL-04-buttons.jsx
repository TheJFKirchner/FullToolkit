// CL-04 buttons, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for page actions: primary and secondary buttons on white, solid and outline on the band, and a small CSV button that downloads its rows.
// In a dashboard it is part of the shared code (tool/controls/Buttons.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "buttons". Nothing to copy by hand.
// places: name; label
// kind: buttons
// options: the buttons, in order; each lists the targets shown after it is pressed
// sample: {"label":"Actions","settings":{"options":{"Show detail":["sample_detail"],"Show summary":["sample_summary"]}},"target_html":"<p id=\"sample_detail\">Detail section</p>\n<p id=\"sample_summary\">Summary section</p>"}
// A row of buttons, one per option, in order: the first the main action (solid), the others secondary (outline).
// A press sends that option's value. The look shows no chosen button (as the library's); aria-pressed tells a screen reader which one is.
// <Buttons name="view" label="Actions" options={[{ value: "detail", label: "Show detail" }]} value={null} onChange={(v) => ...} />
import { useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-btnrow { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-btnrow { --cl-h: 44px; } }
.sh-controls .lib-btnrow { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-btnrow:focus-visible, .lib-btnrow :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-btnrow:disabled, .lib-btnrow :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-btnrow, .lib-btnrow * { transition: none !important; } }
.lib-btnrow { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.lib-btnrow .lib-btn, .lib-btnrow .lib-mini { min-height: var(--cl-h); box-sizing: border-box; margin: 0; padding: 0 18px; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s, color .12s, border-color .12s; }
.lib-btnrow .lib-btn.pri { color: var(--cl-on-fg); background: var(--cl-on); border-color: var(--cl-on); }
.lib-btnrow .lib-btn.pri:hover { background: color-mix(in srgb, var(--cl-on) 82%, var(--cl-on-fg)); border-color: color-mix(in srgb, var(--cl-on) 82%, var(--cl-on-fg)); }
.lib-btnrow .lib-btn.sec, .lib-btnrow .lib-mini { color: var(--cl-fg); background: var(--cl-bg); }
.lib-btnrow .lib-btn.sec:hover, .lib-btnrow .lib-mini:hover { color: var(--cl-fg); background: var(--cl-soft); }
.lib-btnrow .lib-mini { padding: 0 12px; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.lib-btnrow button:active { transform: translateY(1px); }
`;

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
