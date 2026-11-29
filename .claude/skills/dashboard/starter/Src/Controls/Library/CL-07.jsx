// CL-07 date range, copied from the design library: a from and to date with quick ranges counted back in whole months
// from the data's latest date. The markup, classes, ARIA and behaviour are the library item's (a start after the end is
// flagged and sends nothing; the native calendar icon follows a dark ground), drawn by React and wired to the
// dashboard's filter state ("2026-01-01..2026-06-30"; "All" for every date). One addition for a dashboard: an
// "All dates" quick range that clears the filter. Change anything in this file; the CSS below is the item's own.
import { useEffect, useId, useRef, useState } from 'react';
import { ALL, datesOf, datesValue, quickRange } from '../../Filters/kinds.js';

export const use = 'CL-07';
export const css = `[data-item="CL-07"] .on-band :focus-visible { outline-color: var(--on-band); }
[data-item="CL-07"] .cl-dates { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
[data-item="CL-07"] .cl-label { font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
[data-item="CL-07"] .cl-quick { display: flex; flex-wrap: wrap; gap: 6px; }
[data-item="CL-07"] .cl-quick button { min-height: 36px; padding: 6px 12px; font: inherit; font-size: 13px; font-weight: 600; color: var(--navy); background: var(--paper); border: 1.5px solid var(--rule); border-radius: var(--radius); cursor: pointer; transition: background .12s, border-color .12s; }
[data-item="CL-07"] .cl-quick button:hover { border-color: var(--navy); }
[data-item="CL-07"] .cl-quick button[aria-pressed="true"] { color: var(--paper); background: var(--navy); border-color: var(--navy); }
[data-item="CL-07"] .cl-fields { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px 10px; }
[data-item="CL-07"] .cl-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 600; color: var(--muted); }
[data-item="CL-07"] .cl-field input { min-height: 44px; box-sizing: border-box; padding: 6px 10px; font: inherit; font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--navy); background: var(--paper); border: 1.5px solid var(--navy); border-radius: var(--radius); }
[data-item="CL-07"] .cl-field input[aria-invalid="true"] { border-color: var(--bad); box-shadow: inset 0 0 0 1px var(--bad); }
[data-item="CL-07"] .cl-dash { padding-bottom: 12px; font-size: 13px; color: var(--muted); }
[data-item="CL-07"] .cl-err { margin: 0; font-size: 13px; font-weight: 600; color: var(--bad); }
[data-item="CL-07"] .cl-err:empty { display: none; }
[data-item="CL-07"] .on-band .cl-label, [data-item="CL-07"] .on-band .cl-field, [data-item="CL-07"] .on-band .cl-dash { color: color-mix(in srgb, var(--on-band) 78%, var(--band)); }
[data-item="CL-07"] .on-band .cl-quick button { color: var(--on-band); background: transparent; border-color: color-mix(in srgb, var(--on-band) 45%, var(--band)); }
[data-item="CL-07"] .on-band .cl-quick button:hover { border-color: var(--on-band); }
[data-item="CL-07"] .on-band .cl-quick button[aria-pressed="true"] { color: var(--band); background: var(--on-band); border-color: var(--on-band); }
[data-item="CL-07"] .on-band .cl-field input { color: var(--on-band); background: transparent; border-color: var(--on-band); }
[data-item="CL-07"] .on-band .cl-err { color: var(--on-band); }`;

const QUICK = [['all', 'All dates'], ['3', 'Last 3 months'], ['6', 'Last 6 months'], ['ytd', 'Year to date'], ['12', 'Last 12 months']];

function dark(el) {   // the ground the input sits on is dark: the calendar icon must show on it
  for (; el && el.nodeType === 1; el = el.parentElement) {
    const c = getComputedStyle(el).backgroundColor;
    let n = (c.match(/[\d.]+/g) || []).map(Number);
    if (/srgb/.test(c)) n = n.map((v, i) => (i < 3 ? v * 255 : v));
    if (n.length >= 3 && (n.length < 4 || n[3] > 0.5)) return 0.299 * n[0] + 0.587 * n[1] + 0.114 * n[2] < 128;
  }
  return false;
}

/** spec.range: [earliest, latest] date of the column (from the data). */
export default function Control({ name, label, value, spec = {}, onChange, disabled, title, onBand }) {
  const [earliest, latest] = spec.range ?? [];
  const [from0, to0] = datesOf(value);
  const [from, setFrom] = useState(from0);
  const [to, setTo] = useState(to0);
  const [picked, setPicked] = useState(null);   // the quick range last asked for wins when two give the same dates
  const base = useId().replace(/:/g, '');
  const box = useRef(null);
  const [scheme, setScheme] = useState('light');

  useEffect(() => { setFrom(from0); setTo(to0); }, [from0, to0]);   // a change from outside (a chip removed, a link)
  useEffect(() => { setScheme(dark(box.current) ? 'dark' : 'light'); });

  const bad = Boolean(from && to && from > to);
  const fits = (k) => (k === 'all' ? !from && !to : (([a, b]) => a === from && b === to)(quickRange(k, latest, earliest)));
  const preset = picked && fits(picked) ? picked : QUICK.map(([k]) => k).find(fits) ?? null;
  const send = (f, t) => {
    if (f && t && f > t) return;          // flagged, nothing sent
    if (!f && !t) return value !== ALL && onChange(ALL);
    if (f && t) onChange(datesValue(f, t));
  };
  const quick = (k) => {
    setPicked(k);
    const [f, t] = k === 'all' ? ['', ''] : quickRange(k, latest, earliest);
    setFrom(f);
    setTo(t);
    send(f, t);
  };
  const field = (setter, other, isFrom) => (e) => {
    const v = e.target.value;
    setter(v);
    send(isFrom ? v : other, isFrom ? other : v);
  };

  return (
    <div data-item={use} className="ctl">
      <div className={`cl-dates${onBand ? ' on-band' : ''}`} data-control="daterange" data-name={name} data-latest={latest ?? undefined}
        data-earliest={earliest ?? undefined} role="group" aria-labelledby={`${base}-label`} ref={box} title={title}>
        <span className="cl-label" id={`${base}-label`}>{label}</span>
        <div className="cl-quick" role="group" aria-label="Quick ranges">
          {QUICK.map(([k, text]) => (
            <button key={k} type="button" data-range={k} aria-pressed={preset === k} disabled={disabled} onClick={() => quick(k)}>{text}</button>
          ))}
        </div>
        <div className="cl-fields">
          <label className="cl-field">From<input type="date" className="cl-from" value={from} min={earliest ?? undefined} max={latest ?? undefined}
            aria-invalid={bad || undefined} style={{ colorScheme: scheme }} disabled={disabled} onChange={field(setFrom, to, true)} /></label>
          <span className="cl-dash" aria-hidden="true">to</span>
          <label className="cl-field">To<input type="date" className="cl-to" value={to} min={earliest ?? undefined} max={latest ?? undefined}
            aria-invalid={bad || undefined} style={{ colorScheme: scheme }} disabled={disabled} onChange={field(setTo, from, false)} /></label>
        </div>
        <p className="cl-err" role="alert">{bad ? 'The start date is after the end date.' : ''}</p>
      </div>
    </div>
  );
}
