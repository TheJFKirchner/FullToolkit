// CL-09 search-box, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// In a dashboard it is part of the shared code (tool/controls/SearchBox.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "search". Nothing to copy by hand.
// A search box with a magnifier and a clear button. Typing sends the text (trimmed) after a short pause (delay, ms); Enter sends
// at once; Esc or the clear button empties it and sends "". Nothing is sent while the text is unchanged.
// <SearchBox name="group" label="Find a group" placeholder="Type a name" value="" onChange={(text) => ...} />
import { useEffect, useId, useRef, useState } from "react";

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
