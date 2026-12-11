// HC-11 estimate-range-completion, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a best estimate of incurred claims as paid to date plus IBNR, with its low-to-high range and how complete the period is; best used to report an ultimate or reserve estimate so the reader sees both the figure and how much of it is still estimated.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); paid-bar (number, one); ibnr-left (number, one); ibnr-bar (number, one); range-left (number, one); range-width (number, one); best (number, one); scale-high (text, one); paid-key (text, one); ibnr-key (text, one); range-key (text, one); complete (text, one); complete-note (text, optional); complete-tone (text, optional); basis (text, optional)
// recipe: One card per period; every bar as % of the card's scale from zero to scale-high: paid-bar the paid width, ibnr-left = paid-bar, ibnr-bar the IBNR width, range-left and range-width the whisker, best the tick
// frames: any
// Copy EstimateRangeCompletion into a section file and draw it with the figure's rows: <EstimateRangeCompletion rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-11"].
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Incurred claims, last year Jan to Dec", "figure": "$48.2M", "change": "▲ $0.3M", "compare": "on last quarter's estimate · lower is better", "status": "bad", "paid_bar": 87.88, "ibnr_left": 87.88, "ibnr_bar": 4.81, "range_left": 91.73, "range_width": 2.31, "best": 92.69, "scale_high": "$52M", "paid_key": "Paid $45.7M", "ibnr_key": "IBNR $2.5M", "range_key": "Range $47.7M to $48.9M", "complete": "95% complete", "complete_note": "1 pt ahead of the usual 94% at this run-out", "complete_tone": "good", "basis": "Paid through Mar (3 months run-out) · chain ladder; range is the 10th to 90th percentile"},
 {"measure": "Incurred claims, this year Jan to Mar", "figure": "$12.0M", "change": "▼ $0.3M", "compare": "under the $12.3M plan, well inside the range", "status": "neutral", "paid_bar": 45.52, "ibnr_left": 45.52, "ibnr_bar": 37.24, "range_left": 75.17, "range_width": 16.55, "best": 82.76, "scale_high": "$14.5M", "paid_key": "Paid $6.6M", "ibnr_key": "IBNR $5.4M", "range_key": "Range $10.9M to $13.3M", "complete": "55% complete", "complete_note": "in line with the usual 56% at this run-out", "basis": "Paid through Mar (0 to 2 months run-out) · recent months set from the plan loss ratio"},
];

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.est { position: relative; overflow-x: clip; height: 54px; margin: 18px 0 4px; }
.est .track { position: absolute; left: 0; right: 0; top: 22px; height: 26px; background: var(--track); }
.est .paid { position: absolute; left: 0; top: 22px; height: 26px; background: var(--blue); }
.est .ibnr { position: absolute; top: 22px; height: 26px; box-sizing: border-box; background: var(--paper); border: 2px dashed var(--blue); }
.est .best { position: absolute; top: 16px; width: 3px; height: 38px; margin-left: -1.5px; background: var(--navy); }
.est .rng { position: absolute; top: 6px; height: 2px; background: var(--navy); }
.est .rng::before, .est .rng::after { content: ""; position: absolute; top: -5px; width: 2px; height: 12px; background: var(--navy); }
.est .rng::before { left: 0; } .est .rng::after { right: 0; }
.ends { display: flex; justify-content: space-between; font-size: calc(var(--card-note-size, 14px) * .85); color: var(--muted); font-variant-numeric: tabular-nums; }
.key { display: flex; flex-wrap: wrap; gap: 4px 14px; color: var(--ink); margin-top: 10px; font-variant-numeric: tabular-nums; }
.key i { display: inline-block; width: 14px; height: 10px; margin-right: 6px; vertical-align: -1px; box-sizing: border-box; }
.key .p { background: var(--blue); } .key .e { border: 2px dashed var(--blue); } .key .r { position: relative; border-left: 2px solid var(--navy); border-right: 2px solid var(--navy); }
.key .r::after { content: ""; position: absolute; left: 0; right: 0; top: 4px; height: 2px; background: var(--navy); }
.done { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin: 14px 0 16px; }
.done b { font: var(--heading-weight) 1.5em/1.25 var(--heading-font); color: var(--navy); }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;
export const basisLine = "Sample values. Solid = paid, dashed = estimated, tall tick = best estimate, whisker = range.";

// the bars are % of one scale per card (0 to scaleHigh); completeTone: a column holding good or bad for the note's colour (null: plain)
function EstimateRangeCompletion({ rows, label = "measure", value = "figure", change = "change", compare = "compare", status = "status", paidBar = "paid_bar", ibnrLeft = "ibnr_left", ibnrBar = "ibnr_bar", rangeLeft = "range_left", rangeWidth = "range_width", best = "best", scaleHigh = "scale_high", paidKey = "paid_key", ibnrKey = "ibnr_key", rangeKey = "range_key", complete = "complete", completeNote = "complete_note", completeTone = "complete_tone", basis = "basis", fmt = "$short" }) {
  return (
    <div className="lib-cards" data-lib="HC-11">
      {rows.map((r, i) => (
        <div className={"lib-card " + (r[status] || "")} key={i}>
          <div className="lib-card-label">{r[label]}</div>
          <div className="lib-card-figure">{r[value]}</div>
          <div className="lib-card-note"><span className={"lib-card-delta " + (r[status] || "")}>{r[change]}</span> {compare ? r[compare] : ""}</div>
          <div className="est" role="img" aria-label={`${r[label]} ${r[value]}; ${r[paidKey]}, ${r[ibnrKey]}, ${r[rangeKey]}`}>
            <div className="track" />
            <div className="paid" style={{ width: `${r[paidBar]}%` }} />
            <div className="ibnr" style={{ left: `${r[ibnrLeft]}%`, width: `${r[ibnrBar]}%` }} />
            <div className="rng" style={{ left: `${r[rangeLeft]}%`, width: `${r[rangeWidth]}%` }} />
            <div className="best" style={{ left: `${r[best]}%` }} />
          </div>
          <div className="ends lib-card-note"><span>{format(0, fmt)}</span><span>{r[scaleHigh]}</span></div>
          <div className="key lib-card-note"><span><i className="p" />{r[paidKey]}</span><span><i className="e" />{r[ibnrKey]}</span><span><i className="r" />{r[rangeKey]}</span></div>
          <div className="done lib-card-note"><b>{r[complete]}</b><span className={completeTone && r[completeTone] ? "lib-" + r[completeTone] : ""}>{r[completeNote]}</span></div>
          <div className="cardbasis lib-card-note">{r[basis]}</div>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <EstimateRangeCompletion rows={sample} />; }
