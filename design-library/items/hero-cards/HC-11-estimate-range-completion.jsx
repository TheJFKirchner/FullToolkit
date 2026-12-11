// HC-11 estimate-range-completion, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a best estimate of incurred claims as paid to date plus IBNR, with its low-to-high range and how complete the period is; best used to report an ultimate or reserve estimate so the reader sees both the figure and how much of it is still estimated.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); paid-bar (number, one); ibnr-left (number, one); ibnr-bar (number, one); range-left (number, one); range-width (number, one); best (number, one); scale-high (text, one); paid-key (text, one); ibnr-key (text, one); range-key (text, one); complete (text, one); complete-note (text, optional); complete-tone (text, optional); basis (text, optional)
// recipe: One card per period; every bar as % of the card's scale from zero to scale-high: paid-bar the paid width, ibnr-left = paid-bar, ibnr-bar the IBNR width, range-left and range-width the whisker, best the tick
// Copy EstimateRangeCompletion into a section file and draw it with the figure's rows: <EstimateRangeCompletion rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-11"].
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Incurred claims, last year Jan to Dec", "figure": "$48.2M", "change": "▲ $0.3M", "compare": "on last quarter's estimate · lower is better", "status": "bad", "paid_bar": 87.88, "ibnr_left": 87.88, "ibnr_bar": 4.81, "range_left": 91.73, "range_width": 2.31, "best": 92.69, "scale_high": "$52M", "paid_key": "Paid $45.7M", "ibnr_key": "IBNR $2.5M", "range_key": "Range $47.7M to $48.9M", "complete": "95% complete", "complete_note": "1 pt ahead of the usual 94% at this run-out", "complete_tone": "good", "basis": "Paid through Mar (3 months run-out) · chain ladder; range is the 10th to 90th percentile"},
 {"measure": "Incurred claims, this year Jan to Mar", "figure": "$12.0M", "change": "▼ $0.3M", "compare": "under the $12.3M plan, well inside the range", "status": "neutral", "paid_bar": 45.52, "ibnr_left": 45.52, "ibnr_bar": 37.24, "range_left": 75.17, "range_width": 16.55, "best": 82.76, "scale_high": "$14.5M", "paid_key": "Paid $6.6M", "ibnr_key": "IBNR $5.4M", "range_key": "Range $10.9M to $13.3M", "complete": "55% complete", "complete_note": "in line with the usual 56% at this run-out", "basis": "Paid through Mar (0 to 2 months run-out) · recent months set from the plan loss ratio"},
];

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
