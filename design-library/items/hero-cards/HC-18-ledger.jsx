// HC-18 ledger, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a headline figure backed by three named values, read like a statement: the figure, then name and right-aligned value rows.
// data: label (text, one); value (number, one); unit (text, one); name1 (text, one); v1 (number, one); name2 (text, one); v2 (number, one); name3 (text, one); v3 (number, one)
// Copy Ledger into a section file and draw it with the figure's rows: <Ledger rows={data} />. Its column names are its props
// (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 412600000, "unit": "$short.1", "first_name": "Current year", "first": 412600000, "second_name": "Prior year", "second": 388400000, "third_name": "Change", "third": 24200000},
 {"measure": "Measure B", "figure": 486.2, "unit": "$cents", "first_name": "Current year", "first": 486.2, "second_name": "Plan", "second": 477, "third_name": "Over plan", "third": 9.2},
 {"measure": "Measure C", "figure": 0.864, "unit": ".1%", "first_name": "Current year", "first": 0.864, "second_name": "Target", "second": 0.87, "third_name": "Under target", "third": -0.006},
];

// unit: each row's own number format; v3 (the change) is shown with a sign
function Ledger({ rows, label = "measure", value = "figure", unit = "unit", name1 = "first_name", v1 = "first", name2 = "second_name", v2 = "second", name3 = "third_name", v3 = "third" }) {
  return (
    <div className="lib-cards" data-lib="HC-18">
      {rows.map((r, i) => (
        <div className="lib-card" key={i}>
          <div className="lib-card-label">{r[label]}</div>
          <div className="lib-card-figure">{format(r[value], r[unit])}</div>
          <table className="hc18">
            <tbody>
              <tr><td>{r[name1]}</td><td className="mono">{format(r[v1], r[unit])}</td></tr>
              <tr><td>{r[name2]}</td><td className="mono">{format(r[v2], r[unit])}</td></tr>
              <tr><td>{r[name3]}</td><td className="mono">{format(r[v3], "+" + r[unit])}</td></tr>
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <Ledger rows={sample} />; }
