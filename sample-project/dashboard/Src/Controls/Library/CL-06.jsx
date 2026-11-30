// CL-06 multi-select, copied from the design library: several values of one filter. The markup, classes, ARIA and
// keys are the library item's (a button opens a group of checkboxes; Down arrow opens it at the first option; arrows,
// Home and End move, Space ticks; Esc closes and returns to the button; a click outside or tabbing away closes it; the
// button sums up the choice, none chosen meaning every value), drawn by React and wired to the dashboard's filter
// state ("East|West"; "All" for none). Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';
import { ALL, multiOf, multiValue } from '../../Filters/kinds.js';

export const use = 'CL-06';
export const css = `[data-item="CL-06"] .on-band :focus-visible { outline-color: var(--on-band); }
[data-item="CL-06"] .cl-multi { position: relative; display: flex; flex-direction: column; gap: 6px; width: 280px; max-width: 100%; }
[data-item="CL-06"] .cl-label { font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
[data-item="CL-06"] .cl-trigger { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; box-sizing: border-box; padding: 8px 12px 8px 14px; font: inherit; font-size: 15px; font-weight: 600; text-align: left; color: var(--navy); background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); cursor: pointer; transition: background .12s; }
[data-item="CL-06"] .cl-trigger:hover { background: var(--tint); }
[data-item="CL-06"] .cl-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
[data-item="CL-06"] .cl-chev { flex: none; width: 12px; height: 8px; transition: transform .15s; }
[data-item="CL-06"] .cl-trigger[aria-expanded="true"] .cl-chev { transform: rotate(180deg); }
[data-item="CL-06"] .cl-pop { position: absolute; z-index: 30; top: 100%; left: 0; min-width: 100%; box-sizing: border-box; margin: 4px 0 0; background: var(--paper); color: var(--ink); border: 1.5px solid var(--navy); border-radius: var(--radius); box-shadow: 3px 3px 0 var(--shadow); }
[data-item="CL-06"] .cl-pop[hidden] { display: none; }
[data-item="CL-06"] .on-band .cl-label { color: color-mix(in srgb, var(--on-band) 78%, var(--band)); }
[data-item="CL-06"] .on-band .cl-trigger { color: var(--on-band); background: transparent; border-color: var(--on-band); }
[data-item="CL-06"] .on-band .cl-trigger:hover { background: color-mix(in srgb, var(--on-band) 12%, transparent); }
[data-item="CL-06"] .on-band .cl-pop :focus-visible { outline-color: var(--ink); }
[data-item="CL-06"] .cl-opts { max-height: 240px; overflow-y: auto; padding: 6px 0; }
[data-item="CL-06"] .cl-check { display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 0 16px; font-size: 15px; cursor: pointer; }
[data-item="CL-06"] .cl-check:hover { background: var(--tint); }
[data-item="CL-06"] .cl-check input { flex: none; display: grid; place-content: center; width: 18px; height: 18px; margin: 0; background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); cursor: pointer; -webkit-appearance: none; appearance: none; }
[data-item="CL-06"] .cl-check input::after { content: ""; width: 4px; height: 9px; margin-top: -2px; border: solid var(--paper); border-width: 0 2px 2px 0; transform: rotate(45deg); opacity: 0; }
[data-item="CL-06"] .cl-check input:checked { background: var(--blue); border-color: var(--blue); }
[data-item="CL-06"] .cl-check input:checked::after { opacity: 1; }
[data-item="CL-06"] .cl-check input:checked + span { font-weight: 600; color: var(--navy); }
[data-item="CL-06"] .cl-popfoot { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 6px 8px 6px 16px; font-size: 13px; color: var(--muted); border-top: 1px solid var(--rule); }
[data-item="CL-06"] .cl-clear { min-height: 32px; padding: 4px 10px; font: inherit; font-size: 13px; font-weight: 700; color: var(--blue); background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; }
[data-item="CL-06"] .cl-clear:hover { background: var(--tint); }
[data-item="CL-06"] .cl-clear:disabled { color: var(--muted); background: transparent; cursor: default; }`;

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
