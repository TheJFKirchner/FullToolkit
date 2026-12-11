// TB-09 plain-table, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a plain table: a label column and one or more value columns, numbers right-aligned, with a CSV button that downloads the rows as shown.
// data: label (text, one); value (number, one or more)
// Copy PlainTable into a section file and draw it with the figure's rows: <PlainTable rows={data} title="..." caption="..." />.
// Its column names are its props (the defaults below name the sample's); fmt may be a map {"column": "spec"}.
// Its look: .lib-card--table and .lib-table classes, in the dashboard's tool/items.css; the CSV button: tool/runtime.js.
// frames: any
import { format, title as titleOf } from "../../tool/index.js";

export const sample = [
 {"group": "Group A", "measure_a": 60, "measure_b": 120},
 {"group": "Group B", "measure_a": 45, "measure_b": 95},
 {"group": "Group C", "measure_a": 80, "measure_b": 150},
 {"group": "Group D", "measure_a": 35, "measure_b": 70},
 {"group": "Group E", "measure_a": 55, "measure_b": 110},
];

export const basisLine = "Sample values";

// title: what the table shows; caption: the measure and the period; heads: {"column": "header words"} (else the column's name)
function PlainTable({ rows, title = "Heading: what the table shows", caption = "Caption: the measure and the period", label = "group", value = ["measure_a", "measure_b"], fmt = ",", heads = {}, csv = "table" }) {
  const head = (c) => heads[c] || titleOf(c);
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-09">
      <h2 className="lib-card-label"><span>{title}</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      {caption ? <p className="cap">{caption}</p> : null}
      <table className="lib-table">
        <thead><tr><th className="left">{head(label)}</th>{value.map((c) => <th key={c}>{head(c)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}><td className="left">{r[label]}</td>{value.map((c) => <td key={c}>{format(r[c], fmt, c)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Preview() { return <PlainTable rows={sample} />; }
