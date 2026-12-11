// CL-09 search-box, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for narrowing a long list or table by name: a search box with a magnifier and a clear button that sends what is typed after a short pause, with Esc to clear, on white or on the band.
// In a dashboard it is part of the shared code (tool/controls/SearchBox.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "search". Nothing to copy by hand.
// places: name; label
// kind: search
// settings: placeholder (the hint in the box, "Search" when absent); rows (sections whose table rows are shown while their text contains what is typed)
// sample: {"label":"Find a group","settings":{"placeholder":"Type a name","rows":["sample_rows"]},"target_html":"<table class=\"lib-table\" id=\"sample_rows\"><thead><tr><th>Group</th><th>Region</th></tr></thead><tbody><tr><td>Alder</td><td>East</td></tr><tr><td>Birch</td><td>West</td></tr><tr><td>Cedar</td><td>East</td></tr></tbody></table>"}
// A search box with a magnifier and a clear button. Typing sends the text (trimmed) after a short pause (delay, ms); Enter sends
// at once; Esc or the clear button empties it and sends "". Nothing is sent while the text is unchanged.
// <SearchBox name="group" label="Find a group" placeholder="Type a name" value="" onChange={(text) => ...} />
import { useEffect, useId, useRef, useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-search { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-search { --cl-h: 44px; } }
.sh-controls .cl-search { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-search:focus-visible, .cl-search :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-search:disabled, .cl-search :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-search, .cl-search * { transition: none !important; } }
.cl-search { display: flex; flex-direction: column; gap: 6px; width: 260px; max-width: 100%; }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.cl-box { position: relative; display: flex; align-items: center; }
.cl-mag { position: absolute; left: 13px; width: 16px; height: 16px; color: var(--cl-fg); pointer-events: none; }
.cl-box input { width: 100%; min-height: var(--cl-h); box-sizing: border-box; padding: 0 calc(var(--cl-h) + 2px) 0 38px; font: inherit; font-size: 14px; color: var(--cl-text); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); transition: background .12s; }
.cl-box input:hover { background: var(--cl-soft); }
.cl-box input::placeholder { color: var(--cl-muted); opacity: 1; }
.cl-box input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; }
.cl-x { position: absolute; right: 2px; top: 2px; bottom: 2px; display: grid; place-items: center; width: calc(var(--cl-h) - 4px); padding: 0; color: var(--cl-fg); background: transparent; border: 0; border-radius: var(--radius); cursor: pointer; }
.cl-x:hover { color: var(--cl-on-fg); background: var(--cl-on); }
.cl-x[hidden] { display: none; }
.cl-box:has(input:disabled) .cl-mag { opacity: .45; }
`;

export function SearchBox({ name, label, placeholder = "Search", value = "", onChange, delay = 250 }) {
  const id = useId().replace(/:/g, "");
  const [text, setText] = useState(value || "");
  const sent = useRef((value || "").trim());
  const timer = useRef(null);
  const input = useRef(null);
  useEffect(() => { if ((value || "").trim() !== sent.current) { sent.current = (value || "").trim(); setText(value || ""); } }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const send = (t) => { clearTimeout(timer.current); const v = t.trim(); if (v !== sent.current) { sent.current = v; onChange(v); } };
  const clear = () => { setText(""); send(""); if (input.current) input.current.focus(); };
  return (
    <div className="cl-search" data-control="search" data-name={name} role="search">
      <label className="cl-label" htmlFor={`${id}-q`}>{label}</label>
      <div className="cl-box">
        <svg className="cl-mag" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M10.8 10.8L15 15" stroke="currentColor" strokeWidth="1.8" /></svg>
        <input type="search" id={`${id}-q`} ref={input} autoComplete="off" spellCheck="false" enterKeyHint="search" placeholder={placeholder} value={text}
          onChange={(e) => { const t = e.target.value; setText(t); clearTimeout(timer.current); timer.current = setTimeout(() => send(t), delay); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); send(text); }
            else if (e.key === "Escape" && text) { e.preventDefault(); clear(); }
          }} />
        <button type="button" className="cl-x" aria-label="Clear search" hidden={!text} onClick={clear}>
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
      </div>
    </div>
  );
}

// the library's made-up sample: an empty box with its hint
export const sample = { label: "Find a group", placeholder: "Type a name" };

export default function Preview() {
  const [v, setV] = useState("");
  return <SearchBox name="sample" label={sample.label} placeholder={sample.placeholder} value={v} onChange={setV} />;
}
