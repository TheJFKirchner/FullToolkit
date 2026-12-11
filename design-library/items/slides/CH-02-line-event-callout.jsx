// CH-02 line-event-callout, copied from the design library (the deck's JSX form). Edit freely.
// Use for a change that began at a known event: the figure, what it means and three bullets in a callout on the left, a line chart with the event marked on the right.
// data: the figure (a <Fig>); the chart's rows (library chart CT-47, line lead with an event marker: paste its block and draw it with <Chart>)
// Copy StatCallout into a slide file: <StatCallout figure={<div className="stat"> the figure and its label and note </div>} chart={<Chart option={line} rows={data.rows} />}> words </StatCallout>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function StatCallout({ figure, chart, children }) {
  return (
    <Body>
      <div data-layout="CH-02" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 2fr", gap: 30, minHeight: 0, minWidth: 0 }}>
        <div className="callout" data-kind="callout" style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>{figure}{children}</div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "Apr", "guided_setup": 0.051, "old_checklist": 0.051, "launch": "Jun"},
 {"group": "May", "guided_setup": 0.05, "old_checklist": 0.05, "launch": "Jun"},
 {"group": "Jun", "guided_setup": 0.052, "old_checklist": 0.052, "launch": "Jun"},
 {"group": "Jul", "guided_setup": 0.041, "old_checklist": 0.05, "launch": "Jun"},
 {"group": "Aug", "guided_setup": 0.034, "old_checklist": 0.053, "launch": "Jun"},
 {"group": "Sep", "guided_setup": 0.032, "old_checklist": 0.051, "launch": "Jun"},
 {"group": "Oct", "guided_setup": 0.031, "old_checklist": 0.052, "launch": "Jun"},
];

// library chart CT-47 line-lead, pasted
const label  = "group";
const value  = ["guided_setup", "old_checklist"];   // the first line in blue, the rest grey; one line gets a label on every point
const event  = "launch";                      // a figure: the label where a dashed marker stands, named by its column; null: none
const format = ".1%";

const line = (rows, h) => {
  const at = h.first(rows, event), solo = value.length === 1;
  return {
    grid:  { left: 8, right: solo ? 40 : 150, top: 30, bottom: 8, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
    yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
    series: value.map((c, i) => ({
      type: "line", name: h.title(c), data: rows.map(r => r[c]),
      showSymbol: solo, symbolSize: 9,
      itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" },
      lineStyle: { width: i === 0 ? 5 : 3 },
      label: { show: solo, position: "top", color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: h.fmt(format) },
      endLabel: { show: !solo, color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: p => h.title(c) + "  " + h.format(p.value, format) },
      markLine: i === 0 && at != null ? { symbol: "none", silent: true,
        lineStyle: { color: "var(--muted)", type: "dashed", width: 1.5 },
        label: { formatter: h.title(event), color: "var(--muted)" }, data: [{ xAxis: at }] } : undefined,
    })),
  };
};

export default function Preview() {
  const last = sample[sample.length - 1];
  return (
    <Slide layout="CH-02">
      <Kicker>Results</Kicker>
      <Headline>Churn fell in the first month after launch and stayed down</Headline>
      <StatCallout figure={
        <div className="stat">
          <p className="stat-value" data-kind="figure"><Fig v={last.guided_setup} f=".1%" /></p>
          <Text className="stat-label">monthly early churn in October</Text>
          <Text className="stat-note">Share of new customers cancelling in their first 90 days.</Text>
        </div>
      } chart={<Chart option={line} rows={sample} />}>
        <Bullets style={{ marginTop: 22 }}>
          <li>The drop began in July, the first full month after launch.</li>
          <li>It has held for four months.</li>
          <li>Customers still on the old checklist stayed at 5.2%.</li>
        </Bullets>
      </StatCallout>
      <Footnote>Share of new customers who cancel in their first 90 days, by month joined, April to October 2026. Sample values.</Footnote>
    </Slide>
  );
}
