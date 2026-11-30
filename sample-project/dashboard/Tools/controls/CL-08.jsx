// CL-08 toggle, copied from the design library: an on and off switch with its label and state written beside it. The
// markup, classes and ARIA are the library item's (a button with role switch; a click, Space or Enter turns it over),
// drawn by React and wired to the dashboard's filter state ("on" keeps the rows the filter names; off is "All").
// Change anything in this file; the CSS below is the item's own.
export const use = 'CL-08';
export const css = /* LIBRARY-CSS */ ``;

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
