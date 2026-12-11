// HC-22 dense-strip, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a compact bar of many measures side by side, each a label, a figure and its change.
// data: label (text, one); value (number, one); change (text, one); status (text, optional); unit (text, optional)
// recipe: One row per cell of the bar; status: good, bad or neutral from the change against plan
// Copy DenseStrip into a section file and draw it with the figure's rows: <DenseStrip rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "change": "+5%", "status": "good"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "change": "+2 pts", "status": "good"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "change": "-3%", "status": "bad"},
 {"measure": "Measure D", "figure": 410, "unit": "short.2", "change": "0%", "status": "neutral"},
 {"measure": "Measure E", "figure": 18500, "unit": "$short", "change": "-1%", "status": "bad"},
];

// status: a column holding good, bad or neutral (null: no colour); unit: each row's own number format (null: fmt for every cell)
function DenseStrip({ rows, label = "measure", value = "figure", change = "change", status = "status", unit = "unit", fmt = "short.2" }) {
  return (
    <div className="lib-card" data-lib="HC-22">
      <div className="strip">
        {rows.map((r, i) => (
          <div className="strip-cell" key={i}>
            <div className="strip-l">{r[label]}</div>
            <div className="strip-val">
              <div className="strip-f">{format(r[value], unit && r[unit] ? r[unit] : fmt)}</div>
              <div className={"strip-d " + (status ? r[status] || "" : "")}>{r[change]}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Preview() { return <DenseStrip rows={sample} />; }
