// CL-07 date-range, copied from the design library (the dashboard's JSX form). Same classes and look (tool/controls.css).
// Use for choosing the period a page shows: a from and to date pair with quick ranges counted back from the data's latest date, flagging a start after the end, on white or on the band.
// In a dashboard it is part of the shared code (tool/controls/DateRange.jsx; its css in tool/controls.css): a filter in dashboard.json picks it with "control": "date-range". Nothing to copy by hand.
// places: name; label
// kind: date-range
// settings: latest (the data's last date, YYYY-MM-DD, today when absent); earliest (the first allowed date); start (the quick range shown first: 3, 6, 12 or ytd, 3 when absent); rows (sections whose table rows are matched by each row's data-value, a YYYY-MM or YYYY-MM-DD date)
// sample: {"label":"Period","settings":{"latest":"2026-08-31","earliest":"2024-01-01","start":"6","rows":["sample_rows"]},"target_html":"<table class=\"lib-table\" id=\"sample_rows\"><thead><tr><th>Month</th><th>Group</th></tr></thead><tbody><tr data-value=\"2024-05\"><td>May</td><td>Group A</td></tr><tr data-value=\"2025-11\"><td>November</td><td>Group B</td></tr><tr data-value=\"2026-04\"><td>April</td><td>Group C</td></tr><tr data-value=\"2026-07\"><td>July</td><td>Group D</td></tr></tbody></table>"}
// A from and to date pair with quick ranges counted back in whole months from latest (the data's last date, YYYY-MM-DD),
// ending on it; earliest is the first allowed day. A start after the end is flagged and sends nothing. A valid change sends
// { from, to, preset } (ISO dates; preset the quick range's key, or null). value null: the quick range `start` (3, 6, 12 or ytd).
// <DateRange name="period" label="Period" latest="2026-08-31" earliest="2024-01-01" start="6" value={null} onChange={(v) => ...} />
import { useEffect, useId, useState } from "react";

export const css = `
/* shared by every control: one height, one radius, one focus ring. On a band: --controls-ink and --controls-bg, set on .sh-controls in page/settings.css. Theme tokens only. */
.cl-dates { --cl-h: 40px; --cl-text: var(--ink); --cl-fg: var(--navy); --cl-bg: var(--paper); --cl-line: var(--navy); --cl-soft: var(--tint); --cl-on: var(--navy); --cl-on-fg: var(--paper); --cl-muted: var(--muted); --cl-ring: var(--blue); --cl-gap: var(--paper); }
@media (pointer: coarse) { .cl-dates { --cl-h: 44px; } }
.sh-controls .cl-dates { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-dates:focus-visible, .cl-dates :focus-visible { outline: 2px solid var(--cl-gap); outline-offset: 0; box-shadow: 0 0 0 4px var(--cl-ring); }
.cl-dates:disabled, .cl-dates :disabled { opacity: .45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .cl-dates, .cl-dates * { transition: none !important; } }
.cl-dates { display: flex; flex-direction: column; gap: 6px; min-width: 0; max-width: 100%; }
.cl-label { display: block; font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--cl-muted); }
.cl-dates .cl-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; }
.cl-quick { display: flex; flex-wrap: wrap; gap: 8px; }
.cl-quick button { min-height: var(--cl-h); padding: 0 12px; font: inherit; font-size: 14px; font-weight: 600; white-space: nowrap; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); cursor: pointer; transition: background .12s, color .12s; }
.cl-quick button:hover { background: var(--cl-soft); }
.cl-quick button[aria-pressed="true"] { color: var(--cl-on-fg); background: var(--cl-on); }
.cl-fields { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
.cl-field { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--cl-muted); }
.cl-field input { min-height: var(--cl-h); box-sizing: border-box; padding: 0 10px; font: inherit; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--cl-fg); background: var(--cl-bg); border: 1.5px solid var(--cl-line); border-radius: var(--radius); }
.cl-field input:hover { background: var(--cl-soft); }
.cl-field input[aria-invalid="true"] { border-style: dashed; border-width: 2px; }
.cl-err { margin: 0; font-size: 13px; font-weight: 600; color: var(--bad); }
.sh-controls .cl-err { --cl-text: var(--controls-ink, var(--ink)); --cl-fg: var(--controls-ink, var(--navy)); --cl-bg: var(--controls-bg, var(--paper)); --cl-line: var(--controls-ink, var(--navy)); --cl-soft: color-mix(in srgb, var(--controls-ink, var(--navy)) 14%, var(--controls-bg, var(--paper))); --cl-on: var(--controls-ink, var(--navy)); --cl-on-fg: var(--controls-bg, var(--paper)); --cl-muted: color-mix(in srgb, var(--controls-ink, var(--muted)) 86%, var(--controls-bg, var(--paper))); --cl-ring: var(--controls-ink, var(--blue)); --cl-gap: var(--controls-bg, var(--paper)); }
.cl-err:not(:empty)::before { content: "! "; font-weight: 700; }
.cl-err:empty { display: none; }
`;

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
