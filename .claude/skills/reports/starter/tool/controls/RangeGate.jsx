// CL-03 range-gate, converted from the design library to React. Same classes and look (tool/controls.css).
// A low and a high bound on a number: two sliders between min and max. The figures beside them follow the sliders live;
// the choice is sent when a slider is let go (mouse up, or a key), as { low, high } with low never above high.
// shown: optional words after the sliders, such as "3 of 4 shown" (the caller counts; nothing when absent).
// <RangeGate name="change" label="Change" min={-10} max={15} step={1} value={{ low: -10, high: 15 }} onChange={(v) => ...} />
import { useEffect, useRef, useState } from "react";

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
