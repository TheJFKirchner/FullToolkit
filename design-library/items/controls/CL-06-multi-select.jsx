// CL-06 multi-select, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// In a dashboard it is part of the shared code (tool/controls/MultiSelect.jsx; its css in tool/controls.css): a filter in dashboard.json picks it by "control". Nothing to copy by hand.
// Several choices: a button opens a group of checkboxes; the button sums up what is chosen (all: its words when none is).
// Down arrow opens and goes to the first option; arrows, Home, End move; Enter toggles; Esc closes; Clear all empties it.
// <MultiSelect name="status" label="Status" all="All statuses" options={[{ value: "paid", label: "Paid" }]} value={[]} onChange={(list) => ...} />
import { useEffect, useRef, useState } from "react";

export function MultiSelect({ name, label, options, value, onChange, all = "All" }) {
  const root = useRef(null);
  const boxes = useRef([]);
  const [open, setOpen] = useState(false);
  const chosen = Array.isArray(value) ? value : [];
  const names = options.filter((o) => chosen.includes(o.value)).map((o) => o.label);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const toggle = (v) => onChange(chosen.includes(v) ? chosen.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || chosen.includes(x)));
  const focusAt = (i) => { const b = boxes.current[Math.max(0, Math.min(options.length - 1, i))]; if (b) b.focus(); };
  const onButtonKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setTimeout(() => focusAt(0), 0); }
    else if (e.key === "Escape") setOpen(false);
  };
  const onListKey = (e) => {
    const i = boxes.current.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); focusAt(i + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); focusAt(i - 1); }
    else if (e.key === "Home") { e.preventDefault(); focusAt(0); }
    else if (e.key === "End") { e.preventDefault(); focusAt(options.length - 1); }
    else if (e.key === "Enter" && i >= 0) { e.preventDefault(); toggle(options[i].value); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); root.current.querySelector(".cl-trigger").focus(); }
  };

  return (
    <div className="cl-multi" data-control="multi-select" data-name={name} ref={root}>
      <span className="cl-label">{label}</span>
      <button type="button" className="cl-trigger" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)} onKeyDown={onButtonKey}>
        <span className="cl-value">{!names.length ? all : names.length <= 2 ? names.join(", ") : `${names.length} chosen`}</span>
        <svg className="cl-chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
      </button>
      <div className="cl-pop" role="group" aria-label={label} hidden={!open} onKeyDown={onListKey}>
        <div className="cl-opts">
          {options.map((o, i) => (
            <label className="cl-check" key={String(o.value)}>
              <input type="checkbox" value={o.value} checked={chosen.includes(o.value)} onChange={() => toggle(o.value)} ref={(el) => { boxes.current[i] = el; }} />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
        <div className="cl-popfoot">
          <span className="cl-n" aria-live="polite">{chosen.length} chosen</span>
          <button type="button" className="cl-clear" onClick={() => onChange([])}>Clear all</button>
        </div>
      </div>
    </div>
  );
}

// the library's made-up sample: a Status multi-select, Pending checked first
export const sample = { label: "Status", all: "All statuses", options: [{ value: "Pending", label: "Pending" }, { value: "Settled", label: "Settled" }, { value: "Disputed", label: "Disputed" }], start: ["Pending"] };

export default function Preview() {
  const [v, setV] = useState(sample.start);
  return <MultiSelect name="sample" label={sample.label} all={sample.all} options={sample.options} value={v} onChange={setV} />;
}
