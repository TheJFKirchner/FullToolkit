// CL-03 range-gate, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for narrowing a list or table by a measure: two sliders picking a low and a high bound that hide table rows outside the range, with a count of how many are shown.
// In a dashboard it is part of the shared code (tool/controls/RangeGate.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "range". Nothing to copy by hand.
// places: name; label
// kind: range
// settings: min, max, step (the slider bounds and step, 0, 100, 1 when absent); rows (sections whose table rows are matched by each row's data-value)
// sample: {"label":"Change","settings":{"min":-10,"max":15,"step":1,"rows":["sample_rows"]},"target_html":"<table class=\"lib-table\" id=\"sample_rows\"><thead><tr><th>Group</th><th>Change</th></tr></thead><tbody><tr data-value=\"-8\"><td>Group A</td><td>-8</td></tr><tr data-value=\"2\"><td>Group B</td><td>2</td></tr><tr data-value=\"9\"><td>Group C</td><td>9</td></tr><tr data-value=\"14\"><td>Group D</td><td>14</td></tr></tbody></table>"}
// A low and a high bound on a number: two sliders between min and max. The figures beside them follow the sliders live;
// the choice is sent when a slider is let go (mouse up, or a key), as { low, high } with low never above high.
// shown: optional words after the sliders, such as "3 of 4 shown" (the caller counts; nothing when absent).
// <RangeGate name="change" label="Change" min={-10} max={15} step={1} value={{ low: -10, high: 15 }} onChange={(v) => ...} />
import { useEffect, useRef, useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-gate { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-gate { --cl-h: 44px; } }
.sh-controls .lib-gate { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-gate:focus-visible, .lib-gate :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-gate:disabled, .lib-gate :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-gate, .lib-gate * { transition: none !important; } }
.lib-gate { display: flex; flex-direction: column; flex-wrap: nowrap; align-items: flex-start; gap: 6px; font-size: 14px; color: var(--cl-text); }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.lib-gate .cl-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0 20px; min-height: var(--cl-h); }
.lib-gate label { display: inline-flex; align-items: center; gap: 10px; min-height: var(--cl-h); font-weight: 600; color: var(--cl-fg); }
.lib-gate input[type="range"] { width: 160px; height: var(--cl-h); margin: 0; accent-color: var(--cl-ring); cursor: pointer; border-radius: var(--radius); }
.lib-gate output { min-width: 3ch; font-weight: 700; color: var(--cl-fg); font-variant-numeric: tabular-nums; }
.lib-gate .cl-shown { font-size: 13px; color: var(--cl-muted); }
.lib-gate label:has(input:disabled) { opacity: .45; } .lib-gate input:disabled { opacity: 1; }
`;

export function RangeGate({ name, label, min = 0, max = 100, step = 1, value, onChange, shown = "" }) {
  const start = value || { low: min, high: max };
  const [lo, setLo] = useState(start.low);
  const [hi, setHi] = useState(start.high);
  useEffect(() => { setLo(start.low); setHi(start.high); }, [start.low, start.high]);
  const now = useRef({ lo, hi });
  now.current = { lo, hi };
  const loRef = useRef(null), hiRef = useRef(null);
  useEffect(() => {   /* the native change event: fires once a slider is let go, not while it moves */
    const send = () => {
      const { lo: a, hi: b } = now.current, v = { low: Math.min(a, b), high: Math.max(a, b) };
      if (!value || v.low !== value.low || v.high !== value.high) onChange(v);
    };
    const els = [loRef.current, hiRef.current];
    els.forEach((el) => el && el.addEventListener("change", send));
    return () => els.forEach((el) => el && el.removeEventListener("change", send));
  }, [onChange, value]);
  return (
    <div className="lib-gate" role="group" aria-label={label} data-control="range" data-name={name}>
      <span className="cl-label" aria-hidden="true">{label}</span>
      <div className="cl-row">
        <label><span>From</span><input type="range" className="cl-lo" min={min} max={max} step={step} value={lo} ref={loRef} onChange={(e) => setLo(+e.target.value)} /><output className="cl-lo-o">{Math.min(lo, hi)}</output></label>
        <label><span>to</span><input type="range" className="cl-hi" min={min} max={max} step={step} value={hi} ref={hiRef} onChange={(e) => setHi(+e.target.value)} /><output className="cl-hi-o">{Math.max(lo, hi)}</output></label>
        <span aria-live="polite" className="cl-shown">{shown}</span>
      </div>
    </div>
  );
}

// the library's made-up sample: a change from -10 to 15, over four rows
export const sample = { label: "Change", min: -10, max: 15, step: 1, rows: [-8, 2, 9, 14] };

export default function Preview() {
  const [v, setV] = useState({ low: sample.min, high: sample.max });
  const n = sample.rows.filter((x) => x >= v.low && x <= v.high).length;
  return <RangeGate name="sample" label={sample.label} min={sample.min} max={sample.max} step={sample.step} value={v} onChange={setV} shown={`${n} of ${sample.rows.length} shown`} />;
}
