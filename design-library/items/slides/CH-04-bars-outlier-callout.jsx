// CH-04 bars-outlier-callout, copied from the design library (the deck's JSX form). Edit freely.
// Use for a period left out of a fit: a callout across the top that says why, the bars under it with the left-out bar in blue and a dashed line for the normal level.
// data: the chart's rows (library chart CT-44, highlight bars with a reference line: paste its block and draw it with <Chart>); the callout's figures as <Fig>
// Copy OutlierCallout into a slide file: <OutlierCallout chart={<Chart option={bars} rows={data.rows} />}> the callout's words </OutlierCallout>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function OutlierCallout({ chart, children }) {
  return (
    <Body>
      <div data-layout="CH-04" style={{ flex: 1, display: "grid", gridTemplateRows: "auto 1fr", gap: 20, minHeight: 0, minWidth: 0 }}>
        <div className="callout" data-kind="callout" style={{ display: "flex", alignItems: "center" }}>{children}</div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "2019", "measure_a": 14.9, "left_out_of_the_fit": 0, "normal": 14.4},
 {"group": "2020", "measure_a": 11.3, "left_out_of_the_fit": 1, "normal": 14.4},
 {"group": "2021", "measure_a": 14.6, "left_out_of_the_fit": 0, "normal": 14.4},
 {"group": "2022", "measure_a": 14.4, "left_out_of_the_fit": 0, "normal": 14.4},
 {"group": "2023", "measure_a": 14.3, "left_out_of_the_fit": 0, "normal": 14.4},
 {"group": "2024", "measure_a": 14.2, "left_out_of_the_fit": 0, "normal": 14.4},
 {"group": "2025", "measure_a": 14, "left_out_of_the_fit": 0, "normal": 14.4},
];

// library chart CT-44 highlight-bars, pasted
const label     = "group";
const value     = "measure_a";
const highlight = "left_out_of_the_fit";      // 1 marks the bars that stand out, 0 the rest; null: none
const reference = "normal";    // a figure: its first value draws a dashed line, named by its column; null: none
const format    = ",.1";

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
    <Slide layout="CH-04">
      <Kicker>Excluded period</Kicker>
      <Headline>Leaving out 2020 turns a rising frequency trend into a falling one</Headline>
      <OutlierCallout chart={<Chart option={bars} rows={sample} />}>
        <Text>Lockdowns cut driving in 2020 and claims fell by a quarter. With 2020 in the fit, frequency appears to rise <Fig v={0.009} f=".1%" /> a year. Without it, frequency falls <Fig v={0.01} f=".1%" /> a year.</Text>
      </OutlierCallout>
      <Footnote>Claims per 100 insured car-years, accident years 2019 to 2025. Normal year: the average without 2020. Exponential trend fits. Sample values.</Footnote>
    </Slide>
  );
}
