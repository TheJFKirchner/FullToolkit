// CL-06 multi-select, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for filters that take several values at once: a dropdown of checkable options that sums up what is chosen on its button and has a Clear all, with arrow-key and Esc handling, on white or on the band.
// In a dashboard it is part of the shared code (tool/controls/MultiSelect.jsx; its css in tool/controls.css): a filter in dashboard.json picks it by "control". Nothing to copy by hand.
// places: name; label
// kind: multi-select
// options: the checkable choices, in order; each lists the targets shown while it is checked (all shown when none is)
// settings: start (the labels checked first, none when absent); all (the button text when none is checked, "All" when absent); rows (sections whose table rows are matched by each row's data-value)
// sample: {"label":"Status","settings":{"options":{"Pending":["sample_pending"],"Settled":["sample_settled"],"Disputed":["sample_disputed"]},"start":["Pending"],"all":"All statuses"},"target_html":"<p id=\"sample_pending\">Pending section</p>\n<p id=\"sample_settled\">Settled section</p>\n<p id=\"sample_disputed\">Disputed section</p>"}
// Several choices: a button opens a group of checkboxes; the button sums up what is chosen (all: its words when none is).
// Down arrow opens and goes to the first option; arrows, Home, End move; Enter toggles; Esc closes; Clear all empties it.
// <MultiSelect name="status" label="Status" all="All statuses" options={[{ value: "paid", label: "Paid" }]} value={[]} onChange={(list) => ...} />
import { useEffect, useRef, useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-multi { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-multi { --cl-h: 44px; } }
.sh-controls .cl-multi { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-multi:focus-visible, .cl-multi :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-multi:disabled, .cl-multi :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-multi, .cl-multi * { transition: none !important; } }
.cl-multi { position: relative; display: flex; flex-direction: column; gap: 6px; width: 220px; max-width: 100%; }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.cl-trigger { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: var(--cl-h); box-sizing: border-box; padding: 0 12px 0 14px; font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s; }
.cl-trigger:hover, .cl-trigger[aria-expanded="true"] { background: var(--cl-soft); }
.cl-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cl-chev { flex: none; width: 12px; height: 8px; transition: transform .15s; }
.cl-trigger[aria-expanded="true"] .cl-chev { transform: rotate(180deg); }
/* the list is always on paper, on the band too: it takes the plain colours back */
.cl-pop { --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); position: absolute; z-index: 30; top: 100%; left: 0; min-width: 100%; box-sizing: border-box; margin: 6px 0 0; background: var(--paper); color: var(--ink); border: 1.5px solid var(--navy); border-radius: var(--radius); box-shadow: 3px 3px 0 var(--shadow); }
.cl-pop[hidden] { display: none; }
.cl-opts { max-height: 240px; overflow-y: auto; padding: 4px 0; }
.cl-check { display: flex; align-items: center; gap: 12px; min-height: var(--cl-h); padding: 0 14px; font-size: 14px; cursor: pointer; }
.cl-check:hover { background: var(--tint); }
.cl-check input { flex: none; display: grid; place-content: center; width: 20px; height: 20px; margin: 0; background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); cursor: pointer; -webkit-appearance: none; appearance: none; }
.cl-check input::after { content: ""; width: 5px; height: 10px; margin-top: -2px; border: solid var(--paper); border-width: 0 2px 2px 0; transform: rotate(45deg); opacity: 0; }
.cl-check input:checked { background: var(--navy); }
.cl-check input:checked::after { opacity: 1; }
.cl-check input:checked + span { font-weight: 600; color: var(--navy); }
.cl-popfoot { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 4px 4px 14px; font-size: 13px; color: var(--muted); border-top: 1px solid var(--rule); }
.cl-clear { min-height: var(--cl-h); padding: 0 12px; font: inherit; font-size: 13px; font-weight: 700; color: var(--navy); background: transparent; border: 0; border-radius: var(--radius); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.cl-clear:hover { background: var(--tint); }
`;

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
