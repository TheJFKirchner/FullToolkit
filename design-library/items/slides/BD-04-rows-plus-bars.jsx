// BD-04 rows-plus-bars, copied from the design library (the deck's JSX form). Edit freely.
// Use for a total split into its causes: three rows of figure and sentence on the left, the same causes as bars on the right.
// data: the chart's rows (library chart CT-44, highlight bars: paste its block and draw it with <Chart>); each row's figure as <Fig>
// Copy RowsPlusBars into a slide file: <RowsPlusBars chart={<Chart option={bars} rows={data.rows} />}> one <div> per row: a figure, a sentence </RowsPlusBars>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function RowsPlusBars({ chart, children }) {
  return (
    <Body>
      <div data-layout="BD-04" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 44, minHeight: 0, minWidth: 0 }}>
        <div className="rows" data-kind="rows" style={{ "--rows-cols": "140px 1fr", alignContent: "center" }}>{children}</div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "Severity", "measure_a": 0.081, "flag": 1},
 {"group": "Mix", "measure_a": 0.012, "flag": 0},
 {"group": "Frequency", "measure_a": -0.018, "flag": 0},
 {"group": "Total", "measure_a": 0.074, "flag": 0},
];

// library chart CT-44 highlight-bars, pasted
const label     = "group";
const value     = "measure_a";
const highlight = "flag";      // 1 marks the bars that stand out, 0 the rest; null: none
const reference = null;    // a figure: its first value draws a dashed line, named by its column; null: none
const format    = "+.1%";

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
  return (
    <Slide layout="BD-04">
      <Kicker>Loss cost drivers</Kicker>
      <Headline>Higher average claim cost explains the <Fig v={sample[3].measure_a} f=".1%" /> rise in loss cost per vehicle; claim frequency fell</Headline>
      <RowsPlusBars chart={<Chart option={bars} rows={sample} />}>
        <div><p className="row-key" data-kind="figure"><Fig v={sample[0].measure_a} f="+.1%" /></p><Text>Severity: the average claim cost more, mostly from parts and labour prices.</Text></div>
        <div><p className="row-key text-muted" data-kind="figure"><Fig v={sample[1].measure_a} f="+.1%" /></p><Text>Mix: more of the book is newer vehicles in urban areas.</Text></div>
        <div><p className="row-key text-muted" data-kind="figure"><Fig v={sample[2].measure_a} f="+.1%" /></p><Text>Frequency: fewer claims for every 100 vehicles insured.</Text></div>
      </RowsPlusBars>
      <Footnote>Loss cost per vehicle: incurred claims divided by vehicles insured, $346 in 2024 and $372 in 2025. Personal auto collision. Frequency and severity are measured at the 2024 mix of vehicles and areas. The effects multiply, so they do not add exactly to the total. Sample values.</Footnote>
    </Slide>
  );
}
