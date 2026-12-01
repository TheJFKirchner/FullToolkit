// CL-05 dropdown, copied from the design library. Edit freely.
const column = "claim_type";           // the table column it filters
const label  = "Claim type";            // the words above it
const type   = "choice";           // "choice", or "period" for a grain dropdown
const place  = "dashboard";        // "dashboard", "tab:<tab id>" or "section:<section id>"
const within = null;               // a parent filter's name: picking a value here sets the parent

// CL-05 dropdown, copied from the design library: one choice from a list. The markup, classes, ARIA and keys are the
// library item's (a button with role combobox and a listbox: opens on click, Enter, Space or the arrow keys; arrows,
// Home, End and typing a letter move; Enter, Space or a click chooses; Esc, Tab or a click outside closes), drawn by
// React and wired to the dashboard's filter state. Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';

export const use = 'CL-05';
export const css = `[data-item="CL-05"] .on-band :focus-visible { outline-color: var(--on-band); }
[data-item="CL-05"] .cl-select { position: relative; display: flex; flex-direction: column; gap: 6px; width: 260px; max-width: 100%; }
[data-item="CL-05"] .cl-label { font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
[data-item="CL-05"] .cl-trigger { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; box-sizing: border-box; padding: 8px 12px 8px 14px; font: inherit; font-size: 15px; font-weight: 600; text-align: left; color: var(--navy); background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); cursor: pointer; transition: background .12s; }
[data-item="CL-05"] .cl-trigger:hover { background: var(--tint); }
[data-item="CL-05"] .cl-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
[data-item="CL-05"] .cl-chev { flex: none; width: 12px; height: 8px; transition: transform .15s; }
[data-item="CL-05"] .cl-trigger[aria-expanded="true"] .cl-chev { transform: rotate(180deg); }
[data-item="CL-05"] .cl-pop { position: absolute; z-index: 30; top: 100%; left: 0; min-width: 100%; box-sizing: border-box; margin: 4px 0 0; background: var(--paper); color: var(--ink); border: 1.5px solid var(--navy); border-radius: var(--radius); box-shadow: 3px 3px 0 var(--shadow); }
[data-item="CL-05"] .cl-pop[hidden] { display: none; }
[data-item="CL-05"] .on-band .cl-label { color: color-mix(in srgb, var(--on-band) 78%, var(--band)); }
[data-item="CL-05"] .on-band .cl-trigger { color: var(--on-band); background: transparent; border-color: var(--on-band); }
[data-item="CL-05"] .on-band .cl-trigger:hover { background: color-mix(in srgb, var(--on-band) 12%, transparent); }
[data-item="CL-05"] .on-band .cl-pop :focus-visible { outline-color: var(--ink); }
[data-item="CL-05"] .cl-list { max-height: 264px; overflow-y: auto; padding: 4px 0; list-style: none; }
[data-item="CL-05"] .cl-list [role="option"] { position: relative; padding: 10px 14px 10px 38px; font-size: 15px; cursor: pointer; }
[data-item="CL-05"] .cl-list [role="option"][aria-selected="true"] { font-weight: 600; color: var(--navy); }
[data-item="CL-05"] .cl-list [role="option"][aria-selected="true"]::before { content: ""; position: absolute; left: 17px; top: 50%; width: 5px; height: 10px; margin-top: -7px; border: solid var(--blue); border-width: 0 2px 2px 0; transform: rotate(45deg); }`;

const pair = (o) => (o && typeof o === 'object' ? { value: String(o.value), label: String(o.label ?? o.value) } : { value: String(o), label: String(o) });

/** options: values or { value, label }; value: the chosen value; onChange(value). onBand: drawn for the band. */
export default function Control({ name, label, value, options = [], onChange, disabled, title, onBand }) {
  const opts = options.map(pair);
  const chosen = Math.max(0, opts.findIndex((o) => o.value === String(value)));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(chosen);
  const base = useId().replace(/:/g, '');
  const root = useRef(null);
  const btn = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: '', at: 0 });

  useEffect(() => {   // a click outside closes it
    if (!open) return undefined;
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  useEffect(() => {   // keep the active option in view
    const o = list.current?.children[active];
    const l = list.current;
    if (!open || !o || !l) return;
    if (o.offsetTop < l.scrollTop) l.scrollTop = o.offsetTop;
    else if (o.offsetTop + o.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = o.offsetTop + o.offsetHeight - l.clientHeight;
  }, [active, open]);

  const clamp = (i) => Math.max(0, Math.min(opts.length - 1, i));
  const show = (i) => { setActive(clamp(i ?? chosen)); setOpen(true); };
  const choose = (i) => {
    setOpen(false);
    if (opts[i] && opts[i].value !== String(value)) onChange(opts[i].value);
  };
  const match = (ch) => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at < 600 ? t.text + ch : ch;
    t.at = now;
    const from = t.text.length > 1 ? active : active + 1;
    for (let k = 0; k < opts.length; k++) {
      const i = (from + k) % opts.length;
      if (opts[i].label.trim().toLowerCase().startsWith(t.text)) return i;
    }
    return -1;
  };
  const onKey = (e) => {
    const k = e.key;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); show(); }
      else if (k === 'Home' || k === 'End') { e.preventDefault(); show(k === 'Home' ? 0 : opts.length - 1); }
      else if (k.length === 1 && /\S/.test(k)) { const m = match(k.toLowerCase()); if (m >= 0) { e.preventDefault(); show(m); } }
      return;
    }
    if (k === 'ArrowDown') { e.preventDefault(); setActive((a) => clamp(a + 1)); }
    else if (k === 'ArrowUp') { e.preventDefault(); setActive((a) => clamp(a - 1)); }
    else if (k === 'Home' || k === 'PageUp') { e.preventDefault(); setActive(0); }
    else if (k === 'End' || k === 'PageDown') { e.preventDefault(); setActive(opts.length - 1); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
    else if (k === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (k === 'Tab') choose(active);
    else if (k.length === 1 && /\S/.test(k)) { const n = match(k.toLowerCase()); if (n >= 0) { e.preventDefault(); setActive(n); } }
  };

  return (
    <div data-item={use} className="ctl">
      <div className={`cl-select${onBand ? ' on-band' : ''}`} data-control="select" data-name={name} ref={root} title={title}>
        <span className="cl-label" id={`${base}-label`}>{label}</span>
        <button
          type="button" className="cl-trigger" role="combobox" aria-haspopup="listbox" aria-expanded={open} ref={btn} disabled={disabled}
          aria-labelledby={`${base}-label`} aria-controls={`${base}-list`} aria-activedescendant={open ? `${base}-${active}` : undefined}
          onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}
        >
          <span className="cl-value">{opts[chosen]?.label ?? ''}</span>
          <svg className="cl-chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
        <ul className="cl-pop cl-list" role="listbox" id={`${base}-list`} aria-labelledby={`${base}-label`} hidden={!open} ref={list}>
          {opts.map((o, i) => (
            <li
              key={o.value} role="option" id={`${base}-${i}`} data-value={o.value} aria-selected={i === chosen} className={i === active ? 'is-active' : undefined}
              onMouseDown={(e) => e.preventDefault()} onMouseMove={() => i !== active && setActive(i)} onClick={() => { choose(i); btn.current?.focus(); }}
            >
              {o.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
