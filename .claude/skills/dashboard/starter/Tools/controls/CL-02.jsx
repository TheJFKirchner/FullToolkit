// CL-02 period switch, copied from the design library. Edit freely.
const column = null;               // the table column it filters; null for a period switch
const label  = "LABEL";            // the words above it
const type   = "period";           // "period" (the time grain) or "choice" (a short list of the column's values)
const place  = "dashboard";        // "dashboard", "tab:<tab id>" or "section:<section id>"
const options = ["m", "q", "y"];    // a period switch: the grains offered (m, q, y); a choice: null (the column's values)
const labels = null;               // the words for each grain: {"m": "Month"}; null: Month, Quarter, Year
const start  = null;               // the value it starts at; null: the first option

// What it is: a segmented switch between a few views, here the time grain of
// the sections grouped by a date (Month, Quarter, Year), or the values of a short choice filter. The markup, classes and
// ARIA are the library item's switch (buttons in a group, the chosen one aria-pressed), drawn by React and wired to the
// dashboard's filter state; the library sample's chart is not copied (the sections are the charts). Arrow keys move
// between the buttons as well. Change anything in this file; the CSS below is the item's own plus the kit's .lib-seg.
import { useId, useRef } from 'react';
import { ALL, PERIOD_LABELS } from './kinds.js';

export const use = 'CL-02';
export const css = /* LIBRARY-CSS */ ``;

/** options: the values (m, q, y for a period switch); spec.labels: the words for each. */
export default function Control({ name, label, value, options = [], spec = {}, onChange, disabled, title }) {
  const id = useId().replace(/:/g, '');
  const group = useRef(null);
  const words = (o) => (spec.type === 'period' ? spec.labels?.[o] ?? PERIOD_LABELS[o] ?? o : o === ALL ? 'All' : String(o));
  const opts = options.map(String);
  const onKey = (e) => {
    const list = [...group.current.querySelectorAll('button')];
    const i = list.indexOf(document.activeElement);
    const j = e.key === 'ArrowRight' ? (i + 1) % list.length : e.key === 'ArrowLeft' ? (i - 1 + list.length) % list.length : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : -1;
    if (i < 0 || j < 0) return;
    e.preventDefault();
    list[j].focus();
  };
  return (
    <div data-item={use} className="ctl">
      <div className="cl-seg-wrap" title={title}>
        <span className="cl-label" id={`${id}-label`}>{label}</span>
        <div className="lib-seg" role="group" aria-labelledby={`${id}-label`} data-control="segmented" data-name={name} ref={group} onKeyDown={onKey}>
          {opts.map((o) => (
            <button key={o} type="button" data-k={o} aria-pressed={String(value) === o} disabled={disabled} onClick={() => String(value) !== o && onChange(o)}>{words(o)}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
