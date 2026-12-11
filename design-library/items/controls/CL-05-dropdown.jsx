// CL-05 dropdown, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// In a dashboard it is part of the shared code (tool/controls/Dropdown.jsx; its css in tool/controls.css): a filter in dashboard.json picks it by "control". Nothing to copy by hand.
// One choice: a button with role combobox and a listbox that opens below; arrows, Home, End and type-ahead move,
// Enter, Space or a click chooses, Esc closes, a click outside closes.
// <Dropdown name="claim_type" label="Claim type" options={[{ value: null, label: "All" }, { value: "facility", label: "Facility" }]}
//           value={null} onChange={(v) => ...} />
import { useEffect, useId, useRef, useState } from "react";

export function Dropdown({ name, label, options, value, onChange }) {
  const base = useId().replace(/:/g, "");
  const root = useRef(null);
  const list = useRef(null);
  const [open, setOpen] = useState(false);
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));
  const [active, setActive] = useState(chosen);
  const typed = useRef({ text: "", at: 0 });

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {   /* keep the active option in view */
    const o = open && list.current && list.current.children[active];
    if (!o) return;
    const l = list.current;
    if (o.offsetTop < l.scrollTop) l.scrollTop = o.offsetTop;
    else if (o.offsetTop + o.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = o.offsetTop + o.offsetHeight - l.clientHeight;
  }, [open, active]);

  const clamp = (i) => Math.max(0, Math.min(options.length - 1, i));
  const show = (i) => { setActive(clamp(i == null ? chosen : i)); setOpen(true); };
  const choose = (i) => { setOpen(false); if (i !== chosen) onChange(options[i].value); };
  const match = (ch) => {
    const now = Date.now(), t = typed.current;
    t.text = now - t.at < 600 ? t.text + ch : ch; t.at = now;
    const from = t.text.length > 1 ? active : active + 1;
    for (let k = 0; k < options.length; k++) {
      const i = (from + k) % options.length;
      if (String(options[i].label).trim().toLowerCase().startsWith(t.text)) return i;
    }
    return -1;
  };
  const onKey = (e) => {
    const k = e.key;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(k)) { e.preventDefault(); show(); }
      else if (k === "Home" || k === "End") { e.preventDefault(); show(k === "Home" ? 0 : options.length - 1); }
      else if (k.length === 1 && /\S/.test(k)) { const m = match(k.toLowerCase()); if (m >= 0) { e.preventDefault(); show(m); } }
      return;
    }
    if (k === "ArrowDown") { e.preventDefault(); setActive(clamp(active + 1)); }
    else if (k === "ArrowUp") { e.preventDefault(); setActive(clamp(active - 1)); }
    else if (k === "Home" || k === "PageUp") { e.preventDefault(); setActive(0); }
    else if (k === "End" || k === "PageDown") { e.preventDefault(); setActive(options.length - 1); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); choose(active); }
    else if (k === "Escape") { e.preventDefault(); setOpen(false); }
    else if (k === "Tab") choose(active);
    else if (k.length === 1 && /\S/.test(k)) { const n = match(k.toLowerCase()); if (n >= 0) { e.preventDefault(); setActive(n); } }
  };

  return (
    <div className="cl-select" data-control="dropdown" data-name={name} ref={root}>
      <span className="cl-label" id={`${base}-label`}>{label}</span>
      <button type="button" className="cl-trigger" role="combobox" aria-haspopup="listbox" aria-expanded={open}
        aria-labelledby={`${base}-label`} aria-controls={`${base}-list`} aria-activedescendant={open ? `${base}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span className="cl-value">{options[chosen] ? options[chosen].label : ""}</span>
        <svg className="cl-chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
      </button>
      <ul className="cl-pop cl-list" role="listbox" id={`${base}-list`} aria-labelledby={`${base}-label`} hidden={!open} ref={list}>
        {options.map((o, i) => (
          <li key={String(o.value)} id={`${base}-${i}`} role="option" data-value={o.value == null ? "" : o.value}
            aria-selected={i === chosen} className={open && i === active ? "is-active" : undefined}
            onMouseDown={(e) => e.preventDefault()} onMouseMove={() => i !== active && setActive(i)} onClick={() => choose(i)}>
            {o.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

// the library's made-up sample: a Region dropdown
export const sample = { label: "Region", options: [{ value: null, label: "All regions" }, { value: "East", label: "East" }, { value: "West", label: "West" }] };

export default function Preview() {
  const [v, setV] = useState(null);
  return <Dropdown name="sample" label={sample.label} options={sample.options} value={v} onChange={setV} />;
}
