// LV-05 bars-highlight-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for a comparison where one group is the answer: bars on the left two thirds with the standout group in blue, a title, bullets and the so-what on the right.
// data: the chart's rows (the highlight-bars chart: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy BarsCommentary into a slide file: <BarsCommentary chart={<Chart option={bars} rows={data.rows} />}> words </BarsCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart } from "../../tool/index.js";

function BarsCommentary({ chart, children }) {
  return (
    <Body>
      <div data-layout="LV-05" style={{ flex: 1, display: "grid", gridTemplateColumns: "2fr 1fr", gap: 36, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

// CT-44 highlight-bars, copied from the design library. Edit freely.
const highlightBars = (() => {
  // Use for comparing a few groups or periods with the bars that matter in blue and the rest light grey, values on the bars, an optional dashed reference line.
  // data: label (text, one); value (number, one); highlight (number, optional); reference (figure, optional)
  const label     = "group";
  const value     = "measure_a";
  const highlight = "flag";      // 1 marks the bars that stand out, 0 the rest; null: none
  const reference = null;    // a figure: its first value draws a dashed line, named by its column; null: none
  const format    = ".0%";

  return (rows, h) => {
    const ref = h.first(rows, reference);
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
})();

export const sample = [
 {"group": "North", "measure_a": 0.81, "flag": 0}, {"group": "South", "measure_a": 0.79, "flag": 0},
 {"group": "East", "measure_a": 0.84, "flag": 0}, {"group": "West", "measure_a": 0.91, "flag": 1},
];

export default function Preview() {
  return (
    <Slide layout="LV-05">
      <Kicker>Results</Kicker>
      <Headline>The West region kept the most new customers after the change</Headline>
      <BarsCommentary chart={<Chart option={highlightBars} rows={sample} />}>
        <Text className="commentary-title">90-day retention by region, Q3</Text>
        <Bullets>
          <li>West kept 91% of new customers, 7 points above East, the next best region.</li>
          <li>West was also the first region where every new customer got a setup call in week one.</li>
          <li>North and South are still on the old checklist and sit near 80%.</li>
        </Bullets>
        <Text className="so-what">The gap is the size of the prize for the two remaining regions.</Text>
      </BarsCommentary>
      <Footnote>Share of new customers still active 90 days after joining, for customers who joined in Q3. West is 7 points above any other region. Customer accounts data. Sample values.</Footnote>
    </Slide>
  );
}
