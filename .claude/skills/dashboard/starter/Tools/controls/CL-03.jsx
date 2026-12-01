// CL-03 range gate, copied from the design library. Edit freely.
const column = "COLUMN";           // the table column it filters
const label  = "LABEL";            // the words above it
const type   = "range";            // what it does (do not change)
const place  = "dashboard";        // "dashboard", "tab:<tab id>" or "section:<section id>"
const measure = null;               // a per-row sum instead of the column: "paid / members"
const step   = null;               // the sliders' step; null: worked out
const format = null;               // "$" or "%" for the bounds

// What it is: two sliders picking a low and a high bound, each with its value
// written beside it. The markup and classes are the library item's (the gate's own look, .lib-gate, comes with the
// page's host.css), drawn by React and wired to the dashboard's filter state: the value is sent when a slider is let
// go (or moved with the keys), as "low..high" ("..250" with the low end at the bottom, "All" with both ends open).
// Additions for a dashboard: the filter's label above, the bounds in the filter's "format" ($, %), and an "All"
// button that opens both ends. Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';
import { ALL, numberText, rangeOf, rangeValue } from './kinds.js';

export const use = 'CL-03';
export const css = /* LIBRARY-CSS */ `` + `
[data-item="CL-03"] .cl-range { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
[data-item="CL-03"] .cl-label { font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
[data-item="CL-03"] .lib-gate { gap: 0 14px; }
[data-item="CL-03"] .lib-gate input[type="range"] { width: 130px; }
[data-item="CL-03"] .cl-clear { min-height: 32px; padding: 4px 10px; font: inherit; font-size: 13px; font-weight: 600; color: var(--navy); background: var(--paper); border: 1.5px solid var(--rule); border-radius: var(--radius); cursor: pointer; }
[data-item="CL-03"] .cl-clear:hover { border-color: var(--navy); }
[data-item="CL-03"] .on-band .cl-label { color: color-mix(in srgb, var(--on-band) 78%, var(--band)); }
[data-item="CL-03"] .on-band .lib-gate, [data-item="CL-03"] .on-band .lib-gate label, [data-item="CL-03"] .on-band .lib-gate output { color: var(--on-band); }
[data-item="CL-03"] .on-band .cl-clear { color: var(--on-band); background: transparent; border-color: color-mix(in srgb, var(--on-band) 45%, var(--band)); }`;

/** A step that gives the slider about 100 positions on a round number (1, 2, 2.5 or 5 times a power of ten). */
function niceStep(lo, hi) {
  const raw = (hi - lo) / 100 || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((q) => q * mag).find((q) => q >= raw) ?? raw;
}
const round = (x, step) => Number((Math.round(x / step) * step).toFixed(6));

/** spec.range: [lowest, highest] of the column or measure (from the data); spec.step, spec.format from the config. */
export default function Control({ name, label, value, spec = {}, onChange, disabled, title, onBand }) {
  const [low, high] = (spec.range ?? []).map(Number);
  const known = Number.isFinite(low) && Number.isFinite(high) && high > low;
  const step = Number(spec.step) > 0 ? Number(spec.step) : known ? niceStep(low, high) : 1;
  const min = known ? Math.floor(low / step) * step : 0;
  const max = known ? Math.ceil(high / step) * step : 100;
  const [a0, b0] = rangeOf(value);
  const [lo, setLo] = useState(a0 ?? min);
  const [hi, setHi] = useState(b0 ?? max);
  const base = useId().replace(/:/g, '');
  const loBox = useRef(null);
  const hiBox = useRef(null);

  useEffect(() => { setLo(a0 ?? min); setHi(b0 ?? max); }, [a0, b0, min, max]);   // a change from outside (a chip removed, a link)

  const send = () => {   // once a slider is let go: the two bounds in order, an end at its limit left open
    const x = Number(loBox.current?.value ?? lo);
    const y = Number(hiBox.current?.value ?? hi);
    const a = Math.min(x, y);
    const b = Math.max(x, y);
    const next = rangeValue(a <= min ? null : round(a, step), b >= max ? null : round(b, step));
    if (next !== (value ?? ALL)) onChange(next);
  };
  useEffect(() => {   // the native change event: fired when a slider is let go, and on each key press
    const boxes = [loBox.current, hiBox.current].filter(Boolean);
    boxes.forEach((el) => el.addEventListener('change', send));
    return () => boxes.forEach((el) => el.removeEventListener('change', send));
  });

  const words = (x) => numberText(round(x, step), spec.format);
  const open = (a0 === null && b0 === null);
  return (
    <div data-item={use} className="ctl">
      <div className={`cl-range${onBand ? ' on-band' : ''}`} role="group" aria-labelledby={`${base}-label`} title={title}>
        <span className="cl-label" id={`${base}-label`}>{label}</span>
        <div className="lib-gate" data-control="range" data-name={name} data-min={min} data-max={max}>
          <label>From <input type="range" ref={loBox} min={min} max={max} step={step} value={lo} disabled={disabled || !known}
            aria-label={`${typeof label === 'string' ? label : name}: lowest`} aria-valuetext={words(lo)}
            onChange={(e) => setLo(Math.min(Number(e.target.value), hi))} /><output>{words(lo)}</output></label>
          <label>to <input type="range" ref={hiBox} min={min} max={max} step={step} value={hi} disabled={disabled || !known}
            aria-label={`${typeof label === 'string' ? label : name}: highest`} aria-valuetext={words(hi)}
            onChange={(e) => setHi(Math.max(Number(e.target.value), lo))} /><output>{words(hi)}</output></label>
          {!open && <button type="button" className="cl-clear" disabled={disabled} onClick={() => onChange(ALL)}>All</button>}
        </div>
      </div>
    </div>
  );
}
