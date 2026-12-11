// HC-23 fill-level, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a card where a share of a whole is the point: the card fills from the bottom to the figure's share, with a dashed line at the target.
// data: label (text, one); value (number, one); share (number, one); target (number, optional); note (text, optional); status (text, optional); unit (text, optional)
// recipe: share and target as fractions of the whole (0 to 1) the card height stands for; value is the figure shown
// Copy FillLevel into a section file and draw it with the figure's rows: <FillLevel rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "share": 0.72, "target": 0.6, "status": "good", "note": "72% of budget used"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "share": 0.84, "target": 0.9, "status": "bad", "note": "6 pts under target"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "share": 0.45, "target": 0.5, "status": "neutral", "note": "Volume, 45% of capacity"},
];

const pct = (v) => Math.max(0, Math.min(1, v)) * 100;

// share: fraction 0 to 1, the fill height; target: fraction 0 to 1, the dashed line (null: no line); note: null for none;
// status: a column holding good, bad or neutral (null: no colour); unit: each row's own number format (null: fmt for every card)
function FillLevel({ rows, label = "measure", value = "figure", share = "share", target = "target", note = "note", status = "status", unit = "unit", fmt = "$short" }) {
  return (
    <div className="lib-cards" data-lib="HC-23">
      {rows.map((r, i) => (
        <div className={"lib-card fillcard " + (status ? r[status] || "" : "")} key={i}>
          <div className="fill-level" style={{ height: pct(r[share]) + "%" }} />
          {target && r[target] != null ? <div className="fill-target" style={{ bottom: pct(r[target]) + "%" }}><span>Target</span></div> : null}
          <div className="fill-top">
            <div className="lib-card-label">{r[label]}</div>
            <div className="lib-card-figure">{format(r[value], unit && r[unit] ? r[unit] : fmt)}</div>
            {note ? <div className="lib-card-note">{r[note]}</div> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <FillLevel rows={sample} />; }
