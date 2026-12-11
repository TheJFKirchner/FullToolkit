// LV-06 bars-ranked-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for ranking items on one measure and saying why the leader leads: ranked horizontal bars on the left, a title, up to four bullets and the so-what on the right.
// data: the chart's rows (the ranked-bars chart: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy RankedCommentary into a slide file: <RankedCommentary chart={<Chart option={ranked} rows={data.rows} />}> words </RankedCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart } from "../../tool/index.js";

function RankedCommentary({ chart, children }) {
  return (
    <Body>
      <div data-layout="LV-06" style={{ flex: 1, display: "grid", gridTemplateColumns: "5fr 4fr", gap: 36, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

// CT-02 bars-ranked, copied from the design library. Edit freely.
const rankedBars = (() => {
  // Use for ranking items on one measure when the labels are long, or showing which item drives a result; draws horizontal bars sorted largest first, the leader in blue, values at the bar ends and an optional reference line.
  // data: label (text, one); value (number, one); reference (figure, optional)
  const label       = "group";
  const value       = "measure_a";
  const reference   = null;   // a figure: its first value draws the line, named by its column; null draws none
  const format      = "+.1%";
  const axis_format = ".0%";

  return (rows, h) => {
    const ref = h.first(rows, reference);
    return {
      grid:  { left: 8, right: 70, top: 30, bottom: 52, containLabel: true },
      xAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(axis_format) },
        name: "Yearly change in loss cost per car", nameLocation: "middle", nameGap: 34,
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
 {"group": "Bodily injury", "measure_a": 0.075}, {"group": "Comprehensive", "measure_a": 0.056},
 {"group": "Collision", "measure_a": 0.05}, {"group": "Property damage", "measure_a": 0.049},
];

export default function Preview() {
  return (
    <Slide layout="LV-06">
      <Kicker>Trend by coverage</Kicker>
      <Headline>Bodily injury is rising 7.5% a year and accounts for half of the total trend</Headline>
      <RankedCommentary chart={<Chart option={rankedBars} rows={sample} />}>
        <Text className="commentary-title">Yearly trend by coverage, 2021 to 2025</Text>
        <Bullets>
          <li>Bodily injury loss cost rises 7.5% a year. The other coverages sit between 4.9% and 5.6%.</li>
          <li>Bodily injury is 40% of losses, so it adds 3.0 of the 6.0 points of total trend.</li>
          <li>Its cost per claim grows 9.5% a year: more claimants hire attorneys, and medical bills are higher.</li>
          <li>Its claim frequency falls 1.8% a year, which offsets only a small part.</li>
        </Bullets>
        <Text className="so-what">One trend for all coverages would underprice liability and overprice physical damage.</Text>
      </RankedCommentary>
      <Footnote>Annual change in loss cost per insured car, exponential fit to accident years 2021 to 2025. Bodily injury: injuries to other people that our policyholder is liable for. Comprehensive: theft, hail and other non-crash damage. Personal auto claims data as of December 2025. Sample values.</Footnote>
    </Slide>
  );
}
