// CL-06 multi-select, copied from the design library. Edit freely.
const column = "COLUMN";           // the table column it filters
const label  = "LABEL";            // the words above it
const type   = "multi";            // what it does (do not change)
const place  = "dashboard";        // "dashboard", "tab:<tab id>" or "section:<section id>"
const within = null;               // a parent filter's name: picking a value here sets the parent

// What it is: several values of one filter. The markup, classes, ARIA and
// keys are the library item's (a button opens a group of checkboxes; Down arrow opens it at the first option; arrows,
// Home and End move, Space ticks; Esc closes and returns to the button; a click outside or tabbing away closes it; the
// button sums up the choice, none chosen meaning every value), drawn by React and wired to the dashboard's filter
// state ("East|West"; "All" for none). Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';
import { ALL, multiOf, multiValue } from './kinds.js';

export const use = 'CL-06';
export const css = /* LIBRARY-CSS */ ``;

export default function Control({ name, label, value, options = [], onChange, disabled, title, onBand, allText = 'All' }) {
  const values = options.map(String).filter((o) => o !== ALL);
  const chosen = multiOf(value).filter((v) => values.includes(v));
  const [open, setOpen] = useState(false);
  const base = useId().replace(/:/g, '');
  const root = useRef(null);
  const btn = useRef(null);
  const pop = useRef(null);
  const boxes = () => [...(pop.current?.querySelectorAll('input[type="checkbox"]') ?? [])];

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const summary = !chosen.length ? allText : chosen.length <= 2 ? chosen.join(', ') : `${chosen.length} chosen`;
  const set = (list) => onChange(multiValue(values.filter((v) => list.includes(v))));   // kept in the options' order
  const tick = (v) => set(chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v]);
  const close = (refocus) => { setOpen(false); if (refocus) btn.current?.focus(); };
  const onBtnKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); requestAnimationFrame(() => boxes()[0]?.focus()); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); close(true); }
  };
  const onPopKey = (e) => {
    const list = boxes();
    const i = list.indexOf(document.activeElement);
    const last = list.length - 1;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(true); return; }
    if (k === 'Enter' && i >= 0) { e.preventDefault(); list[i].click(); return; }
    const j = k === 'ArrowDown' ? (i < 0 ? 0 : Math.min(last, i + 1)) : k === 'ArrowUp' ? (i < 0 ? last : Math.max(0, i - 1)) : k === 'Home' ? 0 : k === 'End' ? last : -1;
    if (j >= 0) { e.preventDefault(); list[j].focus(); }
  };

  return (
    <div data-item={use} className="ctl">
      <div
        className={`cl-multi${onBand ? ' on-band' : ''}`} data-control="multiselect" data-name={name} data-all={allText} ref={root} title={title}
        onBlur={(e) => { if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false); }}
      >
        <span className="cl-label" id={`${base}-label`}>{label}</span>
        <button
          type="button" className="cl-trigger" aria-expanded={open} aria-controls={`${base}-pop`} aria-labelledby={`${base}-label ${base}-value`}
          ref={btn} disabled={disabled} onClick={() => setOpen((o) => !o)} onKeyDown={onBtnKey}
        >
          <span className="cl-value" id={`${base}-value`}>{summary}</span>
          <svg className="cl-chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
        <div className="cl-pop" role="group" id={`${base}-pop`} aria-labelledby={`${base}-label`} hidden={!open} ref={pop} onKeyDown={onPopKey}>
          <div className="cl-opts">
            {values.map((v) => (
              <label className="cl-check" key={v}>
                <input type="checkbox" value={v} checked={chosen.includes(v)} onChange={() => tick(v)} />
                <span>{v}</span>
              </label>
            ))}
          </div>
          <div className="cl-popfoot">
            <span className="cl-n">{chosen.length} chosen</span>
            <button type="button" className="cl-clear" disabled={!chosen.length} onClick={() => { set([]); boxes()[0]?.focus(); }}>Clear all</button>
          </div>
        </div>
      </div>
    </div>
  );
}
