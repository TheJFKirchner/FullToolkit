// CL-09 search box, copied from the design library. Edit freely.
const column = "COLUMN";           // the table column it filters
const label  = "LABEL";            // the words above it
const type   = "search";           // what it does (do not change)
const place  = "dashboard";        // "dashboard", "tab:<tab id>" or "section:<section id>"
const within = null;               // a parent filter's name: picking a value here sets the parent
const placeholder = null;               // the hint in the empty box

// What it is: a search field with a magnifier and a clear button. The markup,
// classes, ARIA and keys are the library item's (what is typed is sent after a short pause; Enter sends at once; Esc or
// the clear button empties it and keeps the focus in the box), drawn by React and wired to the dashboard's filter
// state (the trimmed text; "All" when empty). Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';
import { ALL } from './kinds.js';

export const use = 'CL-09';
export const css = /* LIBRARY-CSS */ ``;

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
