// CL-08 toggle, copied from the design library: an on and off switch with its label and state written beside it. The
// markup, classes and ARIA are the library item's (a button with role switch; a click, Space or Enter turns it over),
// drawn by React and wired to the dashboard's filter state ("on" keeps the rows the filter names; off is "All").
// Change anything in this file; the CSS below is the item's own.
export const use = 'CL-08';
export const css = `[data-item="CL-08"] .on-band :focus-visible { outline-color: var(--on-band); }
[data-item="CL-08"] .cl-switch { display: inline-flex; align-items: center; gap: 12px; min-height: 44px; padding: 4px 6px 4px 0; font: inherit; font-size: 15px; font-weight: 600; text-align: left; color: var(--ink); background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; }
[data-item="CL-08"] .cl-track { position: relative; flex: none; width: 44px; height: 24px; box-sizing: border-box; background: var(--track); border: 1.5px solid var(--muted); border-radius: var(--radius); transition: background .15s, border-color .15s; }
[data-item="CL-08"] .cl-track::after { content: ""; position: absolute; top: 3px; left: 3px; width: 15px; height: 15px; background: var(--muted); border-radius: var(--radius); transition: transform .15s, background .15s; }
[data-item="CL-08"] .cl-switch[aria-checked="true"] .cl-track { background: var(--blue); border-color: var(--blue); }
[data-item="CL-08"] .cl-switch[aria-checked="true"] .cl-track::after { background: var(--paper); transform: translateX(20px); }
[data-item="CL-08"] .cl-switch:hover .cl-track { border-color: var(--navy); }
[data-item="CL-08"] .cl-switch[aria-checked="true"]:hover .cl-track { border-color: var(--navy); }
[data-item="CL-08"] .cl-state { min-width: 2.4em; font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
[data-item="CL-08"] .on-band.cl-switch { color: var(--on-band); }
[data-item="CL-08"] .on-band .cl-track { background: transparent; border-color: var(--on-band); }
[data-item="CL-08"] .on-band .cl-track::after { background: var(--on-band); }
[data-item="CL-08"] .on-band.cl-switch[aria-checked="true"] .cl-track { background: var(--on-band); border-color: var(--on-band); }
[data-item="CL-08"] .on-band.cl-switch[aria-checked="true"] .cl-track::after { background: var(--band); }
[data-item="CL-08"] .on-band .cl-state { color: color-mix(in srgb, var(--on-band) 78%, var(--band)); }
[data-item="CL-08"] .on-band.cl-switch:focus-visible { outline-color: var(--on-band); }`;

/** spec.text: the words beside the switch (default: the filter's label). */
export default function Control({ name, label, value, spec = {}, onChange, disabled, title, onBand }) {
  const on = value === 'on';
  return (
    <div data-item={use} className="ctl">
      <div className="cl-switches">
        <button type="button" className={`cl-switch${onBand ? ' on-band' : ''}`} role="switch" aria-checked={on} data-control="toggle" data-name={name}
          disabled={disabled} title={title} onClick={() => onChange(on ? 'All' : 'on')}>
          <span className="cl-track" aria-hidden="true" />
          <span className="cl-text">{spec.text || label}</span>
          <span className="cl-state" aria-hidden="true">{on ? 'On' : 'Off'}</span>
        </button>
      </div>
    </div>
  );
}
