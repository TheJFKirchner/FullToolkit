// CH-05 bars-before-after, copied from the design library (the deck's JSX form). Edit freely.
// Use for a change that started at a known month: the figure, what it means and two bullets in a callout on the left, bars with the months after the change in blue on the right.
// data: the figure (a <Fig>); the chart's rows (library chart CT-44, highlight bars: paste its block and draw it with <Chart>)
// Copy StatCallout into a slide file: <StatCallout figure={<div className="stat"> the figure and its label and note </div>} chart={<Chart option={bars} rows={data.rows} />}> words </StatCallout>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function StatCallout({ figure, chart, children }) {
  return (
    <Body>
      <div data-layout="CH-05" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 2fr", gap: 30, minHeight: 0, minWidth: 0 }}>
        <div className="callout" data-kind="callout" style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>{figure}{children}</div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "Jan", "measure_a": 38, "flag": 0},
 {"group": "Feb", "measure_a": 39, "flag": 0},
 {"group": "Mar", "measure_a": 37, "flag": 0},
 {"group": "Apr", "measure_a": 38, "flag": 0},
 {"group": "May", "measure_a": 40, "flag": 0},
 {"group": "Jun", "measure_a": 38, "flag": 0},
 {"group": "Jul", "measure_a": 33, "flag": 1},
 {"group": "Aug", "measure_a": 29, "flag": 1},
 {"group": "Sep", "measure_a": 27, "flag": 1},
 {"group": "Oct", "measure_a": 27, "flag": 1},
 {"group": "Nov", "measure_a": 26, "flag": 1},
 {"group": "Dec", "measure_a": 27, "flag": 1},
];

// library chart CT-44 highlight-bars, pasted
const label     = "group";
const value     = "measure_a";
const highlight = "flag";      // 1 marks the bars that stand out, 0 the rest; null: none
const reference = null;    // a figure: its first value draws a dashed line, named by its column; null: none
const format    = ",";

const bars = (rows, h) => {
  const ref = h.first(rows, reference);
  /* value labels turn upright when the bars are many or the labels long, so they never overlap (3 to 30 bars); the axis leaves
     room above and below the bars for them */
  const longest = Math.max(1, ...rows.map(r => String(h.format(r[value], format)).length));
  const upright = rows.length * (longest * 7 + 10) > 400, gap = upright ? "30%" : "12%";
  return {
    grid:  { left: 8, right: ref == null ? 24 : 150, top: 36, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[label]) },
    yAxis: { type: "value", show: false, boundaryGap: [rows.some(r => r[value] < 0) ? gap : 0, gap] },
    series: [{
      type: "bar", name: h.title(value), barWidth: "56%",
      label: upright ? { show: true, position: "top", rotate: 90, align: "left", verticalAlign: "middle", distance: 4, fontSize: 11, fontWeight: 600, formatter: h.fmt(format) }
        : { show: true, position: "top", fontWeight: 600, formatter: h.fmt(format) },
      labelLayout: { hideOverlap: true },
      data: rows.map(r => ({ value: r[value],
        itemStyle: { color: highlight && r[highlight] ? "var(--blue)" : "var(--chart-muted)" },
        label: { position: r[value] < 0 ? "bottom" : "top", align: upright ? (r[value] < 0 ? "right" : "left") : undefined, color: highlight && r[highlight] ? "var(--blue)" : "var(--ink)" } })),
      markLine: ref == null ? undefined : { symbol: "none", silent: true,
        lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
        label: { position: "end", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
        data: [{ yAxis: ref }] },
    }],
  };
};

export default function Preview() {
  const days = sample[5].measure_a - sample[11].measure_a;
  return (
    <Slide layout="CH-05">
      <Kicker>Before and after</Kicker>
      <Headline>Claims close <Fig v={days} f="," /> days faster since the new triage rules started in July</Headline>
      <StatCallout figure={
        <div className="stat">
          <p className="stat-value" data-kind="figure"><Fig v={days} f="{v} days" /></p>
          <Text className="stat-label">faster in December than in June</Text>
          <Text className="stat-note">Median time to close fell from 38 days to 27.</Text>
        </div>
      } chart={<Chart option={bars} rows={sample} />}>
        <Bullets style={{ marginTop: 22 }}>
          <li>The drop took three months, then held at 26 to 27 days.</li>
          <li>Reopened claims stayed at 4%, so claims are not being closed too early.</li>
        </Bullets>
      </StatCallout>
      <Footnote>Median days from a claim being reported to being closed, homeowners claims, by month closed, 2025. Triage: sorting new claims by size and difficulty on day one. Sample values.</Footnote>
    </Slide>
  );
}
