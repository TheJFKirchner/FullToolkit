// CP-07 table-key-row-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for a comparison the audience reads line by line: a small table with one row picked out on the left, a title, bullets and the so-what on the right.
// data: the table's rows; columns: [{key, label, f (number format)}]; keyRow: the row index picked out (optional); the bullets' figures as <Fig>
// Copy TableCommentary and DataTable into a slide file: <TableCommentary table={<DataTable rows={data.rows} columns={...} keyRow={0} />}> words </TableCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Fig, format } from "../../tool/index.js";

function TableCommentary({ table, children }) {
  return (
    <Body>
      <div data-layout="CP-07" style={{ flex: 1, display: "grid", gridTemplateColumns: "3fr 2fr", gap: 40, minHeight: 0, minWidth: 0, alignItems: "center" }}>
        <div>{table}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

function DataTable({ rows, columns, keyRow = null, total = null }) {
  return (
    <table className="data" data-kind="table">
      <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={i === keyRow ? "is-key" : i === total ? "is-total" : ""}>
            {columns.map((c) => <td key={c.key}>{c.f ? format(r[c.key], c.f) : r[c.key]}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const sample = [
 {"line": "Premium earned", "plan": 412, "actual": 418.6},
 {"line": "Claims incurred", "plan": 268, "actual": 288.5},
 {"line": "Expenses", "plan": 112, "actual": 113.6},
];

export default function Preview() {
  const cols = [{ key: "line", label: "$m" }, { key: "plan", label: "Plan", f: ",.1" }, { key: "actual", label: "Actual", f: ",.1" }];
  return (
    <Slide layout="CP-07">
      <Kicker>Against plan</Kicker>
      <Headline>Claims ran <Fig v={sample[1].actual - sample[1].plan} f="$,.1" />m over plan</Headline>
      <TableCommentary table={<DataTable rows={sample} columns={cols} keyRow={1} />}>
        <Text className="commentary-title">Claims against plan</Text>
        <Bullets>
          <li>Two property fires in the third quarter account for most of it.</li>
          <li>Premium and expenses together helped the result.</li>
        </Bullets>
        <Text className="so-what">Without the two fires the result would have been close to plan.</Text>
      </TableCommentary>
      <Footnote>Calendar year against the approved plan. Sample values.</Footnote>
    </Slide>
  );
}
