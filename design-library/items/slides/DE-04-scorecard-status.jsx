// DE-04 scorecard-status, copied from the design library (the deck's JSX form). Edit freely.
// Use for a status by line: a table with each line's plan, actual and a status in words, one line of what to watch underneath.
// data: the table's rows (label, numbers, a status text: TB-09 plain table, here PlainTable); the so-what's figures as <Fig>
// Copy Scorecard and PlainTable into a slide file: <Scorecard table={<PlainTable rows={data.rows} ... />}> the so-what </Scorecard>.
import { Slide, Kicker, Headline, Body, Footnote, Text, format, title as titleOf } from "../../tool/index.js";

function Scorecard({ table, children }) {
  return (
    <Body>
      <div data-layout="DE-04">{table}</div>
      <div className="commentary" style={{ marginTop: 22 }}>
        <div className="so-what" style={{ borderTop: 0, marginTop: 0, paddingTop: 0 }}>{children}</div>
      </div>
    </Body>
  );
}

// TB-09 plain-table, copied from the design library. Edit freely.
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

export const sample = [
 {"line": "Commercial auto", "plan": 0.68, "actual": 0.78, "reserve": "$31M short"},
 {"line": "General liability", "plan": 0.63, "actual": 0.66, "reserve": "$17M short"},
 {"line": "Workers' compensation", "plan": 0.62, "actual": 0.61, "reserve": "In line"},
 {"line": "Commercial property", "plan": 0.55, "actual": 0.52, "reserve": "$6M spare"},
];

export default function Preview() {
  return (
    <Slide layout="DE-04">
      <Kicker>Status by line</Kicker>
      <Headline>Commercial auto is the only line that needs action this quarter</Headline>
      <Scorecard table={<PlainTable rows={sample} title="Loss ratio by line" caption="Loss ratio against plan, January to September 2026" label="line"
        value={["plan", "actual", "reserve"]} fmt={{ plan: ".0%", actual: ".0%", reserve: "text" }} heads={{ line: "Line", reserve: "Reserve position" }} csv="scorecard" />}>
        <Text>General liability is 3 points over plan and moves to action if settlement delays grow again.</Text>
      </Scorecard>
      <Footnote>Loss ratio: claims cost as a share of premium, January to September 2026. Watch: within 5 points of plan. Action needed: more than 5 points over plan. Sample values.</Footnote>
    </Slide>
  );
}
