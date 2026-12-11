// HC-15 figure-tiles, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for leading with a few headline figures: plain tiles, each a label, a big figure and a note line, with an optional status colour on the top bar.
// data: label (text, one); value (number, one); note (text, optional); status (text, optional); unit (text, optional)
// frames: any
// Copy FigureTiles into a section file and draw it with the figure's rows: <FigureTiles rows={data} />. Its column names are
// its props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "note": "Up 5% on last year"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "note": "2 pts above plan"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "note": "Volume, against 1.16M last year"},
];

export const basisLine = "Sample values";

// status: a column holding good, bad or neutral (null: none); unit: each row's own number format (null: fmt for every tile)
function FigureTiles({ rows, label = "measure", value = "figure", note = "note", status = null, unit = "unit", fmt = "$short" }) {
  return (
    <div className="lib-cards" data-lib="HC-15">
      {rows.map((r, i) => (
        <div className={"lib-card " + (status ? r[status] || "" : "")} key={i}>
          <div className="lib-card-label">{r[label]}</div>
          <div className="lib-card-figure">{format(r[value], unit && r[unit] ? r[unit] : fmt)}</div>
          {note ? <div className="lib-card-note">{r[note]}</div> : null}
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <FigureTiles rows={sample} />; }
