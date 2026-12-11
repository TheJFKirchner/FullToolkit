// HC-04 recent-range, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a figure placed within its own recent range, as a marker on a track with the range shaded; best used for utilisation per 1,000 or any rate where the question is whether this period is unusual for it.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); said (text, optional); range-left (number, one); range-width (number, one); now (number, one); scale-low (text, one); scale-high (text, one); range-key (text, optional); now-key (text, optional); basis (text, optional)
// recipe: One card per measure; range-left, range-width: the recent range as % of the scale; now: the current value's position on it; status: good or bad
// frames: any
// Copy RecentRange into a section file and draw it with the figure's rows: <RecentRange rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-04"].

export const sample = [
 {"measure": "Inpatient admissions per 1,000 members", "figure": "62", "change": "▲ 4 on last year", "compare": "· lower is better", "status": "bad", "said": "Near the top of its 24-month range.", "range_left": 30, "range_width": 30, "now": 55, "scale_low": "40", "scale_high": "80", "range_key": "Last 24 months: 52 to 64", "now_key": "Now: 62", "basis": "Rolling 12 months to Dec, incurred, annualised per 1,000 members"},
 {"measure": "Emergency visits per 1,000 members", "figure": "172", "change": "▼ 11 on last year", "compare": "· lower is better", "status": "good", "said": "Near the low end of its 24-month range.", "range_left": 35, "range_width": 46.25, "now": 40, "scale_low": "140", "scale_high": "220", "range_key": "Last 24 months: 168 to 205", "now_key": "Now: 172", "basis": "Rolling 12 months to Dec, incurred, annualised per 1,000 members"},
];

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.said { color: var(--ink); margin: 2px 0 0; }
.rbar { position: relative; overflow-x: clip; height: 22px; margin: 22px 0 6px; }
.rbar .t { position: absolute; left: 0; right: 0; top: 9px; height: 4px; background: var(--track); }
.rbar .r { position: absolute; top: 6px; height: 10px; background: var(--chart-muted); }
.rbar .d { position: absolute; top: 0; width: 22px; height: 22px; margin-left: -11px; box-sizing: border-box; background: var(--blue); border: 3px solid var(--paper); outline: 1.5px solid var(--navy); }
.ends { display: flex; justify-content: space-between; font-size: calc(var(--card-note-size, 14px) * .85); color: var(--muted); font-variant-numeric: tabular-nums; }
.key { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: var(--card-note-size, 14px); color: var(--muted); margin: 10px 0 16px; font-variant-numeric: tabular-nums; }
.key i { display: inline-block; width: 12px; height: 10px; margin-right: 6px; vertical-align: -1px; background: var(--chart-muted); }
.key i.nw { background: var(--blue); }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;
export const basisLine = "Sample values";

// rangeLeft, rangeWidth, now: positions as % of the scale; compare: the words after the change, null for none
function RecentRange({ rows, label = "measure", value = "figure", change = "change", compare = "compare", status = "status", said = "said", rangeLeft = "range_left", rangeWidth = "range_width", now = "now", scaleLow = "scale_low", scaleHigh = "scale_high", rangeKey = "range_key", nowKey = "now_key", basis = "basis" }) {
  return (
    <div className="lib-cards" data-lib="HC-04">
      {rows.map((r, i) => (
        <div className={"lib-card " + (r[status] || "")} key={i}>
          <div className="lib-card-label">{r[label]}</div>
          <div className="lib-card-figure">{r[value]}</div>
          <div className="lib-card-note"><span className={"lib-card-delta " + (r[status] || "")}>{r[change]}</span> {compare ? r[compare] : ""}</div>
          <p className="said lib-card-note">{r[said]}</p>
          <div className="rbar" role="img" aria-label={`${r[label]} ${r[value]}; ${r[rangeKey]}`}>
            <div className="t" /><div className="r" style={{ left: `${r[rangeLeft]}%`, width: `${r[rangeWidth]}%` }} /><div className="d" style={{ left: `${r[now]}%` }} />
          </div>
          <div className="ends"><span>{r[scaleLow]}</span><span>{r[scaleHigh]}</span></div>
          <div className="key"><span><i />{r[rangeKey]}</span><span><i className="nw" />{r[nowKey]}</span></div>
          <div className="cardbasis lib-card-note">{r[basis]}</div>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <RecentRange rows={sample} />; }
