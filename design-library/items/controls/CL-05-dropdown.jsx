// CL-05 dropdown, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for picking one value of a filter such as a region or measure: a single-choice dropdown with a label, a checked list that opens below and arrow-key, type-ahead and Esc handling, on white or on the band.
// In a dashboard it is part of the shared code (tool/controls/Dropdown.jsx; its css in tool/controls.css): a filter in dashboard.json picks it by "control". Nothing to copy by hand.
// places: name; label
// kind: dropdown
// options: the choices, in order; each lists the targets shown while it is chosen
// sample: {"label":"Region","settings":{"options":{"All regions":[],"East":["sample_east"],"West":["sample_west"]}},"target_html":"<p id=\"sample_east\">East region section</p>\n<p id=\"sample_west\">West region section</p>"}
// One choice: a button with role combobox and a listbox that opens below; arrows, Home, End and type-ahead move,
// Enter, Space or a click chooses, Esc closes, a click outside closes.
// <Dropdown name="claim_type" label="Claim type" options={[{ value: null, label: "All" }, { value: "facility", label: "Facility" }]}
//           value={null} onChange={(v) => ...} />
import { useEffect, useId, useRef, useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-select { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-select { --cl-h: 44px; } }
.sh-controls .cl-select { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-select:focus-visible, .cl-select :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-select:disabled, .cl-select :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-select, .cl-select * { transition: none !important; } }
.cl-select { position: relative; display: flex; flex-direction: column; gap: 6px; width: 220px; max-width: 100%; }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.cl-trigger { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: var(--cl-h); box-sizing: border-box; padding: 0 12px 0 14px; font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s; }
.cl-trigger:hover, .cl-trigger[aria-expanded="true"] { background: var(--cl-soft); }
.cl-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cl-chev { flex: none; width: 12px; height: 8px; transition: transform .15s; }
.cl-trigger[aria-expanded="true"] .cl-chev { transform: rotate(180deg); }
/* the list is always on paper, on the band too: it takes the plain colours back */
.cl-pop { --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); position: absolute; z-index: 30; top: 100%; left: 0; min-width: 100%; box-sizing: border-box; margin: 6px 0 0; background: var(--paper); color: var(--ink); border: 1.5px solid var(--navy); border-radius: var(--radius); box-shadow: 3px 3px 0 var(--shadow); }
.cl-pop[hidden] { display: none; }
.cl-list { max-height: 264px; overflow-y: auto; padding: 4px 0; list-style: none; }
.cl-list [role="option"] { position: relative; display: flex; align-items: center; min-height: var(--cl-h); box-sizing: border-box; padding: 0 14px 0 38px; font-size: 14px; cursor: pointer; }
.cl-list [role="option"].is-active { color: var(--navy); background: var(--tint); box-shadow: inset 3px 0 0 var(--navy); }
.cl-list [role="option"][aria-selected="true"] { font-weight: 600; color: var(--navy); }
.cl-list [role="option"][aria-selected="true"]::before { content: ""; position: absolute; left: 17px; top: 50%; width: 5px; height: 10px; margin-top: -7px; border: solid var(--navy); border-width: 0 2px 2px 0; transform: rotate(45deg); }
`;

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
