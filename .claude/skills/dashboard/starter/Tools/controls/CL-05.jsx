// CL-05 dropdown, copied from the design library. Edit freely.
const column = "COLUMN";           // the table column it filters
const label  = "LABEL";            // the words above it
const type   = "choice";           // "choice", or "period" for a grain dropdown
const place  = "dashboard";        // "dashboard", "tab:<tab id>" or "section:<section id>"
const within = null;               // a parent filter's name: picking a value here sets the parent

// What it is: one choice from a list. The markup, classes, ARIA and keys are the
// library item's (a button with role combobox and a listbox: opens on click, Enter, Space or the arrow keys; arrows,
// Home, End and typing a letter move; Enter, Space or a click chooses; Esc, Tab or a click outside closes), drawn by
// React and wired to the dashboard's filter state. Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';

export const use = 'CL-05';
export const css = /* LIBRARY-CSS */ ``;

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
