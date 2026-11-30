// CL-09 search box, copied from the design library: a search field with a magnifier and a clear button. The markup,
// classes, ARIA and keys are the library item's (what is typed is sent after a short pause; Enter sends at once; Esc or
// the clear button empties it and keeps the focus in the box), drawn by React and wired to the dashboard's filter
// state (the trimmed text; "All" when empty). Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';
import { ALL } from '../../Filters/kinds.js';

export const use = 'CL-09';
export const css = `[data-item="CL-09"] .on-band :focus-visible { outline-color: var(--on-band); }
[data-item="CL-09"] .cl-search { display: flex; flex-direction: column; gap: 6px; width: 320px; max-width: 100%; }
[data-item="CL-09"] .cl-label { font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
[data-item="CL-09"] .cl-box { position: relative; display: flex; align-items: center; }
[data-item="CL-09"] .cl-mag { position: absolute; left: 13px; width: 16px; height: 16px; color: var(--muted); pointer-events: none; }
[data-item="CL-09"] .cl-box input { width: 100%; min-height: 44px; box-sizing: border-box; padding: 8px 44px 8px 38px; font: inherit; font-size: 15px; color: var(--ink); background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); }
[data-item="CL-09"] .cl-box input::placeholder { color: var(--muted); opacity: 1; }
[data-item="CL-09"] .cl-box input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; }
[data-item="CL-09"] .cl-x { position: absolute; right: 6px; display: grid; place-items: center; width: 32px; height: 32px; padding: 0; font: inherit; font-size: 20px; line-height: 1; color: var(--muted); background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; }
[data-item="CL-09"] .cl-x:hover { color: var(--navy); background: var(--tint); }
[data-item="CL-09"] .cl-x[hidden] { display: none; }
[data-item="CL-09"] .on-band .cl-label { color: color-mix(in srgb, var(--on-band) 78%, var(--band)); }
[data-item="CL-09"] .on-band .cl-mag, [data-item="CL-09"] .on-band .cl-x { color: color-mix(in srgb, var(--on-band) 78%, var(--band)); }
[data-item="CL-09"] .on-band .cl-box input { color: var(--on-band); background: color-mix(in srgb, var(--on-band) 10%, var(--band)); border-color: color-mix(in srgb, var(--on-band) 60%, var(--band)); }
[data-item="CL-09"] .on-band .cl-box input::placeholder { color: color-mix(in srgb, var(--on-band) 70%, var(--band)); }
[data-item="CL-09"] .on-band .cl-box input:hover, [data-item="CL-09"] .on-band .cl-box input:focus { border-color: var(--on-band); }
[data-item="CL-09"] .on-band .cl-x:hover { color: var(--on-band); background: color-mix(in srgb, var(--on-band) 16%, transparent); }`;

const PAUSE = 250;   // ms after the last key before the text is sent

/** spec.placeholder: the hint in the empty box. */
export default function Control({ name, label, value, spec = {}, onChange, disabled, title, onBand }) {
  const outside = value && value !== ALL ? String(value) : '';
  const [text, setText] = useState(outside);
  const last = useRef(outside);
  const timer = useRef(0);
  const input = useRef(null);
  const id = useId().replace(/:/g, '');

  useEffect(() => {   // a change from outside (a chip removed, a link)
    if (outside !== last.current) { last.current = outside; setText(outside); }
  }, [outside]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const send = (raw) => {
    clearTimeout(timer.current);
    const v = raw.trim();
    if (v === last.current) return;
    last.current = v;
    onChange(v || ALL);
  };
  const clear = () => { setText(''); send(''); input.current?.focus(); };

  return (
    <div data-item={use} className="ctl">
      <div className={`cl-search${onBand ? ' on-band' : ''}`} data-control="search" data-name={name} role="search" title={title}>
        <label className="cl-label" htmlFor={`${id}-q`}>{label}</label>
        <div className="cl-box">
          <svg className="cl-mag" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M10.8 10.8L15 15" stroke="currentColor" strokeWidth="1.8" /></svg>
          <input
            type="search" id={`${id}-q`} ref={input} value={text} placeholder={spec.placeholder || `Search ${String(label).toLowerCase()}`} autoComplete="off" spellCheck="false"
            disabled={disabled}
            onChange={(e) => { const v = e.target.value; setText(v); clearTimeout(timer.current); timer.current = setTimeout(() => send(v), PAUSE); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); send(text); }
              else if (e.key === 'Escape' && text) { e.preventDefault(); clear(); }
            }}
          />
          <button type="button" className="cl-x" aria-label="Clear search" hidden={!text} onClick={clear}>&#215;</button>
        </div>
      </div>
    </div>
  );
}
