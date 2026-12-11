// CP-01 paired-bars-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for actual against expected across groups: paired bars on the left two thirds, a small title, bullets and the so-what on the right.
// data: the chart's rows (label, expected, actual: CT-34 paired bars, drawn with <Chart>); the bullets' figures as <Fig>
// Copy PairedBarsCommentary into a slide file: <PairedBarsCommentary chart={<Chart option={pairedBars} rows={data.rows} />}> words </PairedBarsCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function PairedBarsCommentary({ chart, children }) {
  return (
    <Body>
      <div className="split" data-layout="CP-01">
        <div>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

// CT-34 plain-bars, copied from the design library. Edit freely.
const pairedBars = (() => {
  // Use for the plainest comparison of one or more measures across groups or periods: vertical bars with value labels, one colour per measure, a legend naming them.
  // data: label (text, one); value (number, one or more)
  const label  = "line";
  const value  = ["expected", "actual"];
  const format = "${v}m";

  return (rows, h) => {
    const bars = rows.length * value.length;
    const longest = Math.max(1, ...value.flatMap(c => rows.map(r => String(h.format(r[c], format, c)).length)));
    const upright = bars * (longest * 7 + 10) > 400;
    return {
      legend: { top: 0, right: 0 },
      grid:   { left: 8, right: 24, top: 40, bottom: 8, containLabel: true },
      xAxis:  { type: "category", data: rows.map(r => r[label]) },
      yAxis:  { type: "value", boundaryGap: [0, upright ? "30%" : "12%"], axisLabel: { formatter: h.fmt(format, value[0]) } },
      series: value.map(c => ({
        type: "bar", name: h.title(c), barMaxWidth: 64,
        label: upright
          ? { show: true, position: "top", rotate: 90, align: "left", verticalAlign: "middle", distance: 4, fontSize: 11, formatter: h.fmt(format, c) }
          : { show: true, position: "top", formatter: h.fmt(format, c) },
        labelLayout: { hideOverlap: true },
        data: rows.map(r => r[c]),
      })),
    };
  };
})();

export const sample = [
 {"line": "Commercial auto", "expected": 62, "actual": 81},
 {"line": "General liability", "expected": 48, "actual": 55},
 {"line": "Workers compensation", "expected": 40, "actual": 31},
 {"line": "Property", "expected": 35, "actual": 30},
 {"line": "Professional liability", "expected": 20, "actual": 21},
];

export default function Preview() {
  const top = sample[0];
  return (
    <Slide layout="CP-01">
      <Kicker>Movement since June</Kicker>
      <Headline>Commercial auto claims came in <Fig v={top.actual - top.expected} f="$," />m above what we expected for the quarter</Headline>
      <PairedBarsCommentary chart={<Chart option={pairedBars} rows={sample} />}>
        <Text className="commentary-title">Claims against expected, Q3 2026</Text>
        <Bullets>
          <li>Commercial auto: <Fig v={top.actual} f="$," />m actual against <Fig v={top.expected} f="$," />m expected, 31% over.</li>
          <li>General liability was $7m over. Workers compensation and property were $14m under between them.</li>
          <li>Across all lines, actual was $218m against $205m expected.</li>
        </Bullets>
        <Text className="so-what">One quarter this far over is enough to change the commercial auto assumptions.</Text>
      </PairedBarsCommentary>
      <Footnote>Growth in payments plus adjusters' estimates on open claims in Q3 2026, against what the June review expected. $ millions, net of reinsurance. Sample values.</Footnote>
    </Slide>
  );
}
