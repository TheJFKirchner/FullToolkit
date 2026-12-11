// CL-02 period-switch, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css: .lib-seg).
// Use for choosing between a few views, here the time smoothing: a segmented switch where the section listed for the chosen view shows and the others hide.
// In a dashboard it is part of the shared code (tool/controls/PeriodSwitch.jsx; its css in tool/controls.css): a filter in dashboard.json picks it by "control". Nothing to copy by hand.
// places: name; label
// kind: switch
// options: the switch buttons, in order; each lists the targets shown while it is pressed
// sample: {"label":"Period","settings":{"options":{"Monthly":["sample_monthly"],"Quarterly":["sample_quarterly"],"Yearly":["sample_yearly"]},"start":"Yearly"},"target_html":"<p id=\"sample_monthly\">Monthly view</p>\n<p id=\"sample_quarterly\">Quarterly view</p>\n<p id=\"sample_yearly\">Yearly view</p>"}
// One choice of a period: a segmented switch. With a few periods (up to `few`) every one is a button, then All.
// With more: [All] beside a stepper. While All is pressed the stepper is one button, "Choose <label>", which picks the
// latest period; once a period is chosen it reads [previous] [the period, pressed] [next]. Periods arrive oldest first, labelled.
// <PeriodSwitch name="month" label="Month" all="All months" options={[{ value: "2026-08", label: "Aug 26" }]} value="2026-08" onChange={(v) => ...} />
import { useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-seg { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-seg { --cl-h: 44px; } }
.sh-controls .lib-seg { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-seg:focus-visible, .lib-seg :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-seg:disabled, .lib-seg :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-seg, .lib-seg * { transition: none !important; } }
.lib-seg { display: inline-flex; flex-wrap: nowrap; max-width: 100%; }
.lib-seg button { position: relative; min-height: var(--cl-h); padding: 0 16px; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: 0; cursor: pointer; transition: background .12s, color .12s; }
.lib-seg button:first-child { border-radius: var(--radius) 0 0 var(--radius); } .lib-seg button:last-child { border-radius: 0 var(--radius) var(--radius) 0; }
.lib-seg button + button { margin-left: -1.5px; }
.lib-seg button:hover { background: var(--cl-soft); }
.lib-seg button[aria-pressed="true"] { background: var(--cl-on); color: var(--cl-on-fg); cursor: default; }
.lib-seg button:focus-visible { z-index: 1; }
`;

export function PeriodSwitch({ name, label, options, value, onChange, all = "All", few = 6 }) {
  const at = options.findIndex((o) => o.value === value);
  const press = (v) => { if (v !== value) onChange(v); };
  const allButton = <button type="button" aria-pressed={at === -1 ? "true" : "false"} onClick={() => press(null)}>{all}</button>;
  if (options.length <= few) {
    return (
      <div className="cl-period" data-control="period" data-name={name}>
        <span className="cl-label">{label}</span>
        <div className="lib-seg" role="group" aria-label={label}>
          {options.map((o) => <button type="button" key={String(o.value)} aria-pressed={o.value === value ? "true" : "false"} onClick={() => press(o.value)}>{o.label}</button>)}
          {allButton}
        </div>
      </div>
    );
  }
  const last = options[options.length - 1];
  return (
    <div className="cl-period" data-control="period" data-name={name}>
      <span className="cl-label">{label}</span>
      <div className="cl-period-row">
        <div className="lib-seg" role="group" aria-label={`${label}: all`}>{allButton}</div>
        <div className="lib-seg" role="group" aria-label={`${label}: one`}>
          {at === -1 ? (
            <button type="button" aria-pressed="false" onClick={() => press(last.value)}>Choose {String(label).toLowerCase()}</button>
          ) : (
            <>
              <button type="button" aria-label="Previous" aria-pressed="false" disabled={at === 0} onClick={() => press(options[at - 1].value)}>‹</button>
              <button type="button" aria-pressed="true">{options[at].label}</button>
              <button type="button" aria-label="Next" aria-pressed="false" disabled={at === options.length - 1} onClick={() => press(options[at + 1].value)}>›</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// the library's made-up sample: three periods, Yearly chosen first
export const sample = { label: "Period", all: "All", options: [{ value: "Monthly", label: "Monthly" }, { value: "Quarterly", label: "Quarterly" }, { value: "Yearly", label: "Yearly" }], start: "Yearly" };

export default function Preview() {
  const [v, setV] = useState(sample.start);
  return <PeriodSwitch name="sample" label={sample.label} all={sample.all} options={sample.options} value={v} onChange={setV} />;
}
