// CL-01 filter-chips, copied from the design library: the page's own use (the chips, the slow filters).
// ARIA are the library item's (each chip has its own remove button; after a removal the focus moves to the next chip's
// button, or the previous one), drawn by React and wired to the dashboard's filter state: removing a chip sets that
// filter back to All. Change anything in this file; the CSS below is the item's own plus the kit's .lib-chip.
import { useEffect, useRef } from 'react';

export const use = 'CL-01';
export const css = `/* CL-01 filter-chips, copied from the design library. Edit freely. */`;

/** chips: [{ key, label ("Region: East"), name (for the button's words), onRemove }]. onBand: on the band. */
export default function Chips({ chips = [], name = 'filters', onBand }) {
  const root = useRef(null);
  const focusAt = useRef(null);
  useEffect(() => {   // after a removal: the next chip's button, or the previous one
    if (focusAt.current === null) return;
    const buttons = root.current?.querySelectorAll('.lib-chip button') ?? [];
    buttons[Math.min(focusAt.current, buttons.length - 1)]?.focus();
    focusAt.current = null;
  });
  if (!chips.length) return null;
  return (
    <div data-item={use} className={`ctl${onBand ? ' on-band' : ''}`}>
      <div className="lib-chips chips" data-control="chips" data-name={name} ref={root}>
        {chips.map((c, i) => (
          <span className="lib-chip" key={c.key}>
            {c.label}
            <button type="button" aria-label={`Remove filter ${c.name ?? c.label}`} onClick={() => { focusAt.current = i; c.onRemove(); }}>&#215;</button>
          </span>
        ))}
      </div>
    </div>
  );
}
