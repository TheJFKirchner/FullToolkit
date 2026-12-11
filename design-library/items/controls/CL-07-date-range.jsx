// CL-07 date-range, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// In a dashboard it is part of the shared code (tool/controls/DateRange.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "date-range". Nothing to copy by hand.
// A from and to date pair with quick ranges counted back in whole months from latest (the data's last date, YYYY-MM-DD),
// ending on it; earliest is the first allowed day. A start after the end is flagged and sends nothing. A valid change sends
// { from, to, preset } (ISO dates; preset the quick range's key, or null). value null: the quick range `start` (3, 6, 12 or ytd).
// <DateRange name="period" label="Period" latest="2026-08-31" earliest="2024-01-01" start="6" value={null} onChange={(v) => ...} />
import { useEffect, useId, useState } from "react";

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = (s) => { const p = String(s || "").split("-"); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; };
const QUICK = [["3", "Last 3 months"], ["6", "Last 6 months"], ["ytd", "Year to date"], ["12", "Last 12 months"]];

export function DateRange({ name, label, latest, earliest, start = "3", value, onChange }) {
  const id = useId().replace(/:/g, "");
  const last = day(latest) || new Date(), first = day(earliest);
  const range = (key) => {
    let s = key === "ytd" ? new Date(last.getFullYear(), 0, 1) : new Date(last.getFullYear(), last.getMonth() - (+key) + 1, 1);
    if (first && s < first) s = first;
    return [iso(s), iso(last)];
  };
  const begin = value && value.from ? value : (() => { const r = range(String(start)); return { from: r[0], to: r[1], preset: String(start) }; })();
  const [draft, setDraft] = useState({ from: begin.from, to: begin.to });
  const [picked, setPicked] = useState(begin.preset || String(start));   /* the quick range last asked for wins when two give the same dates */
  useEffect(() => { if (value && value.from) setDraft({ from: value.from, to: value.to }); }, [value && value.from, value && value.to]);   /* a value set from outside */
  const fits = (k, d) => { const r = range(k); return r[0] === d.from && r[1] === d.to; };
  const presetOf = (d, p) => (p && fits(p, d) ? p : (QUICK.find(([k]) => fits(k, d)) || [null])[0]);
  const bad = draft.from && draft.to && draft.from > draft.to;
  const send = (d, p) => {
    setDraft(d);
    if (d.from && d.to && d.from <= d.to) onChange({ from: d.from, to: d.to, preset: presetOf(d, p) });
  };
  const now = presetOf(draft, picked);
  const invalid = bad ? "true" : undefined;
  return (
    <div className="cl-dates" data-control="date-range" data-name={name} role="group" aria-labelledby={`${id}-label`}>
      <span className="cl-label" id={`${id}-label`}>{label}</span>
      <div className="cl-line">
        <div className="cl-quick" role="group" aria-label="Quick ranges">
          {QUICK.map(([k, words]) => (
            <button type="button" key={k} data-range={k} aria-pressed={k === now ? "true" : "false"}
              onClick={() => { setPicked(k); const r = range(k); send({ from: r[0], to: r[1] }, k); }}>{words}</button>
          ))}
        </div>
        <div className="cl-fields">
          <label className="cl-field"><span>From</span><input type="date" className="cl-from" max={iso(last)} min={first ? iso(first) : undefined} aria-invalid={invalid}
            value={draft.from} onChange={(e) => send({ ...draft, from: e.target.value }, picked)} /></label>
          <label className="cl-field"><span>To</span><input type="date" className="cl-to" max={iso(last)} min={first ? iso(first) : undefined} aria-invalid={invalid}
            value={draft.to} onChange={(e) => send({ ...draft, to: e.target.value }, picked)} /></label>
        </div>
      </div>
      <p className="cl-err" role="alert">{bad ? "The start date is after the end date." : ""}</p>
    </div>
  );
}

// the library's made-up sample: data to the end of August, the last 6 months shown first
export const sample = { label: "Period", latest: "2026-08-31", earliest: "2024-01-01", start: "6" };

export default function Preview() {
  const [v, setV] = useState(null);
  return <DateRange name="sample" label={sample.label} latest={sample.latest} earliest={sample.earliest} start={sample.start} value={v} onChange={setV} />;
}
