// HC-16 split-figure-context, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a headline figure that needs its comparisons beside it: a centred figure panel on the left, three labelled comparisons on the right.
// data: label (text, one); value (number, one); unit (text, one); ctx1_label (text, one); ctx1 (number, one); ctx2_label (text, one); ctx2 (number, one); ctx3_label (text, one); ctx3 (number, one); ctx3_change (text, optional); status (text, optional)
// Copy SplitFigureContext into a section file and draw it with the figure's rows: <SplitFigureContext rows={data} />. Its column
// names are its props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 412000000, "unit": "$short", "first_name": "Prior year", "first": 388000000, "second_name": "Plan", "second": 405000000, "third_name": "Change", "third": 24000000, "third_change": "yes", "status": "neutral"},
 {"measure": "Measure B", "figure": 486, "unit": "$,.0", "first_name": "Prior year", "first": 455, "second_name": "Plan", "second": 477, "third_name": "Change", "third": 31, "third_change": "yes", "status": "bad"},
 {"measure": "Measure C", "figure": 0.864, "unit": ".1%", "first_name": "Prior year", "first": 0.873, "second_name": "Target", "second": 0.87, "third_name": "Change", "third": -0.009, "third_change": "yes", "status": "good"},
 {"measure": "Measure D", "figure": 71200, "unit": "short", "first_name": "Prior year", "first": 70900, "second_name": "Plan", "second": 71000, "third_name": "Last quarter", "third": 70500, "status": "neutral"},
];

// unit: each row's own number format; thirdChange: a column with any text (e.g. yes) on a row whose third comparison is a change
// (sign, bold), empty or null: a plain value; status: a column holding good, bad or neutral (null: none)
function SplitFigureContext({ rows, label = "measure", value = "figure", unit = "unit", ctx1Label = "first_name", ctx1 = "first", ctx2Label = "second_name", ctx2 = "second", ctx3Label = "third_name", ctx3 = "third", thirdChange = "third_change", status = "status" }) {
  return (
    <div className="hc16-grid" data-lib="HC-16">
      {rows.map((r, i) => (
        <div className="lib-card hc16-card" key={i}>
          <div className="hc16-body">
            <div className={"hc16-fig " + (status && r[status] === "bad" ? "bad" : "")}>
              <div className="lib-card-label">{r[label]}</div>
              <div className="lib-card-figure">{format(r[value], r[unit])}</div>
            </div>
            <div className="hc16-ctx">
              <div><span>{r[ctx1Label]}</span><span className="mono">{format(r[ctx1], r[unit])}</span></div>
              <div><span>{r[ctx2Label]}</span><span className="mono">{format(r[ctx2], r[unit])}</span></div>
              {thirdChange && r[thirdChange]
                ? <div className="chg"><span>{r[ctx3Label]}</span><span className="mono">{format(r[ctx3], "+" + r[unit])}</span></div>
                : <div><span>{r[ctx3Label]}</span><span className="mono">{format(r[ctx3], r[unit])}</span></div>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <SplitFigureContext rows={sample} />; }
