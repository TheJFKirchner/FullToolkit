// UN-02 scenario-bars-caveats, copied from the design library (the deck's JSX form). Edit freely.
// Use for the uncertainty around a figure: scenario bars on the left (the central estimate first, in blue), a title, the caveats as bullets and the so-what on the right.
// data: the chart's rows (the ranked-bars chart: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy ScenarioCaveats into a slide file: <ScenarioCaveats chart={<Chart option={scenarios} rows={data.rows} />}> words </ScenarioCaveats>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart } from "../../tool/index.js";

function ScenarioCaveats({ chart, children }) {
  return (
    <Body>
      <div data-layout="UN-02" style={{ flex: 1, display: "grid", gridTemplateColumns: "11fr 9fr", gap: 40, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

// CT-02 bars-ranked, copied from the design library. Edit freely.
const scenarioBars = (() => {
  // Use for ranking items on one measure when the labels are long, or showing which item drives a result; draws horizontal bars sorted largest first, the leader in blue, values at the bar ends and an optional reference line.
  // data: label (text, one); value (number, one); reference (figure, optional)
  const label       = "group";
  const value       = "measure_a";
  const reference   = null;   // a figure: its first value draws the line, named by its column; null draws none
  const format      = "${v}M";
  const axis_format = "${v}M";

  return (rows, h) => {
    const ref = h.first(rows, reference);
    return {
      grid:  { left: 8, right: 70, top: 30, bottom: 52, containLabel: true },
      xAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(axis_format) },
        name: "Reserve shortfall ($M)", nameLocation: "middle", nameGap: 34,
        nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
      yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
      series: [{
        type: "bar", name: h.title(value), barWidth: "56%",
        label: { show: true, position: "right", fontSize: 15, formatter: h.fmt(format) },
        labelLayout: { hideOverlap: true },
        data: rows.map((r, i) => ({ value: r[value], itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" } })),   // the leader (first row) in blue
        markLine: ref == null ? undefined : {
          silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
          label: { position: "start", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
          data: [{ xAxis: ref }],
        },
      }],
    };
  };
})();

export const sample = [
 {"group": "Central estimate", "measure_a": 42}, {"group": "Large claims settle lower", "measure_a": 32},
 {"group": "Auto costs grow 11%", "measure_a": 56}, {"group": "11% and slower courts", "measure_a": 64},
];

export default function Preview() {
  return (
    <Slide layout="UN-02">
      <Kicker>Risks and caveats</Kicker>
      <Headline>The shortfall could be $32M or $64M, and every scenario needs an increase</Headline>
      <ScenarioCaveats chart={<Chart option={scenarioBars} rows={sample} />}>
        <Text className="commentary-title">What could move the number</Text>
        <Bullets>
          <li>Twelve large auto claims are under a year old. If they settle at typical values, the gap is $32M.</li>
          <li>We assume auto claim costs keep rising 9% a year. At 11%, the gap is $56M.</li>
          <li>A further 3 months of court delay in general liability adds $8M, which gives $64M.</li>
          <li>Two years of data support the 9% trend, so we will test it again each quarter.</li>
        </Bullets>
        <Text className="so-what">Approving $42M now is the middle of the range, not the cautious end.</Text>
      </ScenarioCaveats>
      <Footnote>Reserve shortfall under four scenarios, in millions of dollars. Central estimate: the outcome we judge equally likely to be too high or too low. Q3 2026 reserve review. Sample values.</Footnote>
    </Slide>
  );
}
