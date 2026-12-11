// CL-08 toggle, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for showing or hiding one thing on a page such as last year's line or estimates: an on and off switch with its label and state written beside it, on white or on the band.
// In a dashboard it is part of the shared code (tool/controls/Toggle.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "toggle". Nothing to copy by hand.
// places: name; label
// kind: toggle
// settings: shows (targets shown while it is on); shows_off (targets shown while it is off); start ("on" when absent, or "off")
// sample: {"label":"Show last year","settings":{"shows":["sample_last_year"],"shows_off":["sample_this_year"]},"target_html":"<p id=\"sample_last_year\">Last year's line</p>\n<p id=\"sample_this_year\">This year only</p>"}
// An on and off switch (role switch) with its label and its state written beside it; a click, Space or Enter turns it over
// and sends true (on) or false (off).
// <Toggle name="last_year" label="Show last year" value={true} onChange={(on) => ...} />
import { useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-switch { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-switch { --cl-h: 44px; } }
.sh-controls .cl-switch { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-switch:focus-visible, .cl-switch :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-switch:disabled, .cl-switch :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-switch, .cl-switch * { transition: none !important; } }
.cl-switches { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.cl-switch { display: inline-flex; align-items: center; gap: 10px; min-height: var(--cl-h); padding: 0 8px 0 4px; font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--cl-text); background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; }
.cl-track { position: relative; flex: none; width: 44px; height: 24px; box-sizing: border-box; background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); transition: background .15s, box-shadow .15s; }
.cl-track::after { content: ""; position: absolute; top: 3px; left: 3px; width: 15px; height: 15px; background: var(--cl-fg); border-radius: var(--radius); transition: transform .15s, background .15s; }
.cl-switch[aria-checked="true"] .cl-track { background: var(--cl-on); }
.cl-switch[aria-checked="true"] .cl-track::after { background: var(--cl-on-fg); transform: translateX(20px); }
.cl-switch:hover .cl-track { box-shadow: 0 0 0 4px var(--cl-soft); }
.cl-state { min-width: 2.2em; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
`;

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
