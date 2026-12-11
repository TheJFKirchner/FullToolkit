// HC-24 figure-change, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a plain headline figure: a label, a big figure, its change coloured good or bad, and one note line.
// data: label (text, one); value (number, one); change (text, one); status (text, optional); note (text, optional); unit (text, optional)
// recipe: status: good, bad or neutral for the change (favourable or not)
// frames: any
// Copy FigureChange into a section file and draw it with the figure's rows: <FigureChange rows={data} />. Its column names
// are its props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "change": "Up 5%", "status": "good", "note": "Against last year"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "change": "Down 2 pts", "status": "bad", "note": "Against plan"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "change": "Flat", "status": "neutral", "note": "Volume, against 1.16M last year"},
];

export const basisLine = "Sample values";

// change: direction and amount in words ("Up 5%"); status: a column holding good, bad or neutral; note: null for none
function FigureChange({ rows, label = "measure", value = "figure", change = "change", status = "status", note = "note", unit = "unit", fmt = "$short" }) {
  return (
    <div className="lib-cards" data-lib="HC-24">
      {rows.map((r, i) => (
        <div className="lib-card" key={i}>
          <div className="lib-card-label">{r[label]}</div>
          <div className="lib-card-figure">{format(r[value], unit && r[unit] ? r[unit] : fmt)}</div>
          <div className={"lib-card-delta " + (status ? r[status] || "" : "")}>{r[change]}</div>
          {note ? <div className="lib-card-note">{r[note]}</div> : null}
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <FigureChange rows={sample} />; }
