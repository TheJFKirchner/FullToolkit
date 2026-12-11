// CL-10 show-hide, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Not yet in the dashboard's shared code (tool/controls/). It hides or reveals a part of a page rather than narrowing rows, so it
// sits in a section, around what it hides, more naturally than in the filter band.
// A button with aria-expanded reading Show or Hide before its label; a press flips it and sends true (open) or false (closed).
// children (optional): what it shows and hides, drawn under the button while open, and always when printed (the button is not).
// <ShowHide name="detail" label="detail table" value={false} onChange={(open) => ...}><table ... /></ShowHide>
import { useEffect, useId, useState } from "react";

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
