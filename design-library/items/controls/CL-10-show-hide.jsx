// CL-10 show-hide, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for a button that hides or reveals a table or other information, reading Show or Hide before its label, on white or on the band.
// Not yet in the dashboard's shared code (tool/controls/). It hides or reveals a part of a page rather than narrowing rows, so it
// places: name; label
// kind: show-hide
// sample: {"label":"detail table","settings":{"shows":["sample_detail"],"start":"closed"},"target_html":"<table class=\"lib-table\" id=\"sample_detail\"><thead><tr><th>Group</th><th>Paid</th></tr></thead><tbody><tr><td>Group A</td><td>1,284.6</td></tr><tr><td>Group B</td><td>987.1</td></tr></tbody></table>"}
// sits in a section, around what it hides, more naturally than in the filter band.
// A button with aria-expanded reading Show or Hide before its label; a press flips it and sends true (open) or false (closed).
// children (optional): what it shows and hides, drawn under the button while open, and always when printed (the button is not).
// <ShowHide name="detail" label="detail table" value={false} onChange={(open) => ...}><table ... /></ShowHide>
import { useEffect, useId, useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-disclosure { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-disclosure { --cl-h: 44px; } }
.sh-controls .cl-disclosure { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-disclosure:focus-visible, .cl-disclosure :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-disclosure:disabled, .cl-disclosure :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-disclosure, .cl-disclosure * { transition: none !important; } }
.cl-disclosure { display: inline-flex; align-items: center; gap: 10px; max-width: 100%; min-height: var(--cl-h); box-sizing: border-box; padding: 0 14px 0 12px; font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s; }
.cl-disclosure:hover { background: var(--cl-soft); }
.cl-disclosure:active { transform: translateY(1px); }
.cl-disclosure .cl-chev { flex: none; width: 12px; height: 8px; transform: rotate(-90deg); transition: transform .18s ease; }
.cl-disclosure[aria-expanded="true"] .cl-chev { transform: rotate(0deg); }
.cl-disclosure[aria-expanded="true"] { background: var(--cl-soft); }
.cl-disclosure .cl-text { min-width: 0; }
.cl-disclosure .cl-hint { flex: none; padding-left: 10px; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--cl-muted); border-left: 1px solid color-mix(in srgb, var(--cl-line) 40%, transparent); }
@media print { .cl-disclosure { display: none; } }
`;

export function ShowHide({ name, label, value, onChange, children }) {
  const id = useId().replace(/:/g, "");
  const open = value === true || value === "open";
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!children) return undefined;
    const on = () => setPrinting(true), off = () => setPrinting(false);
    window.addEventListener("beforeprint", on); window.addEventListener("afterprint", off);
    return () => { window.removeEventListener("beforeprint", on); window.removeEventListener("afterprint", off); };
  }, [children]);
  const button = (
    <button type="button" className="cl-disclosure" data-control="show-hide" data-name={name} aria-expanded={open ? "true" : "false"}
      aria-controls={children ? `${id}-part` : undefined} onClick={() => onChange(!open)}>
      <svg className="cl-chev" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
      <span className="cl-text"><span className="cl-verb">{open ? "Hide" : "Show"}</span> <span className="cl-what">{label}</span></span>
    </button>
  );
  if (!children) return button;
  return <>{button}<div id={`${id}-part`} hidden={!open && !printing}>{children}</div></>;
}

// the library's made-up sample: a detail table, closed first
export const sample = { label: "detail table", start: false };

export default function Preview() {
  const [v, setV] = useState(sample.start);
  return <ShowHide name="sample" label={sample.label} value={v} onChange={setV} />;
}
