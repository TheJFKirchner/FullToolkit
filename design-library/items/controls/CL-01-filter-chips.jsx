// CL-01 filter-chips, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for showing and clearing the filters in force: removable chips naming the filters a page reflects, each with its own remove button, on white or on the band.
// In a dashboard it is part of the shared code (tool/controls/FilterChips.jsx; its css in tool/controls.css): the filter band shows the filters set as chips under its controls. Nothing to copy by hand.
// places: name; label
// kind: chips
// options: the chips, in order; each lists the targets it keeps shown while it stays
// sample: {"label":"Filters","settings":{"options":{"Region: East":["sample_east"],"Product: Type 1":["sample_type"]}},"target_html":"<p id=\"sample_east\">East region section</p>\n<p id=\"sample_type\">Product type section</p>"}
// The filters in force as removable chips: one chip per chosen value, in the options' order, each with its own remove button.
// Removing a chip moves focus to the next chip's button (or the previous one) and sends the values left. It never adds a value.
// <FilterChips name="region" label="Filters" options={[{ value: "East", label: "Region: East" }]} value={["East"]} onChange={(list) => ...} />
import { useEffect, useRef, useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.lib-chips { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .lib-chips { --cl-h: 44px; } }
.sh-controls .lib-chips { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.lib-chips:focus-visible, .lib-chips :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.lib-chips:disabled, .lib-chips :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .lib-chips, .lib-chips * { transition: none !important; } }
.lib-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.lib-chip { display: inline-flex; align-items: stretch; gap: 0; min-height: var(--cl-h); box-sizing: border-box; padding: 0 0 0 12px; font-size: 14px; font-weight: 600; line-height: calc(var(--cl-h) - 3px); white-space: nowrap; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); overflow: visible; }
.lib-chip button { display: grid; place-items: center; width: calc(var(--cl-h) - 4px); height: auto; margin-left: 10px; padding: 0; font: inherit; color: inherit; background: transparent; border: 0; border-left: 1px solid color-mix(in srgb, var(--cl-line) 40%, transparent); border-radius: 0; cursor: pointer; transition: background .12s, color .12s; }
.lib-chip button:hover, .lib-chip button:active { background: var(--cl-on); color: var(--cl-on-fg); }
.lib-chip:has(button:disabled) { opacity: .45; } .lib-chip button:disabled { opacity: 1; background: transparent; color: inherit; }
`;

export function FilterChips({ name, label, options, value, onChange }) {
  const chosen = Array.isArray(value) ? value : [];
  const shown = options.filter((o) => chosen.includes(o.value));
  const buttons = useRef([]);
  const [focusAt, setFocusAt] = useState(-1);
  useEffect(() => {   /* after a removal: the chip that took its place, or the one before */
    if (focusAt < 0) return;
    const b = buttons.current[Math.min(focusAt, shown.length - 1)];
    if (b) b.focus();
    setFocusAt(-1);
  }, [focusAt, shown.length]);
  const remove = (o, i) => {
    setFocusAt(i);
    onChange(chosen.filter((v) => v !== o.value));
  };
  buttons.current = [];
  return (
    <div className="lib-chips" role="group" data-control="chips" data-name={name} aria-label={label}>
      {shown.map((o, i) => (
        <span className="lib-chip" key={String(o.value)}>
          {o.label}
          <button type="button" aria-label={`Remove filter ${o.label}`} ref={(el) => { if (el) buttons.current[i] = el; }} onClick={() => remove(o, i)}>
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
        </span>
      ))}
    </div>
  );
}

// the library's made-up sample: two filters in force
export const sample = { label: "Filters", options: [{ value: "east", label: "Region: East" }, { value: "type1", label: "Product: Type 1" }], start: ["east", "type1"] };

export default function Preview() {
  const [v, setV] = useState(sample.start);
  return <FilterChips name="sample" label={sample.label} options={sample.options} value={v} onChange={setV} />;
}
