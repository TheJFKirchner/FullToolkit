// CP-03 two-lines-fuller-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for two lines whose gap is the story: a small title, four bullets and the so-what on the left, the two-line chart on the right.
// data: the chart's rows (group, then one column per line: CT-35 plain lines, drawn with <Chart>); the bullets' figures as <Fig>
// Copy LinesCommentary into a slide file: <LinesCommentary chart={<Chart option={twoLines} rows={data.rows} />}> words </LinesCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function LinesCommentary({ chart, children }) {
  return (
    <Body>
      <div className="split" data-layout="CP-03" style={{ gridTemplateColumns: "2fr 3fr" }}>
        <div className="commentary">{children}</div>
        <div>{chart}</div>
      </div>
    </Body>
  );
}

// CT-35 plain-line, copied from the design library. Edit freely.
const twoLines = (() => {
  // Use for one or more measures over time: plain lines, each named at its end, no highlight.
  // data: label (text, one); value (number, one or more)
  const label  = "group";
  const value  = ["industry", "our_plans"];
  const format = ".1%";

  return (rows, h) => ({
    grid:  { left: 8, right: 130, top: 20, bottom: 8, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
    yAxis: { type: "value", axisLabel: { formatter: h.fmt(format, value[0]) } },
    series: value.map(c => ({
      type: "line", name: h.title(c), showSymbol: false,
      endLabel: { show: true, formatter: "{a}" },
      data: rows.map(r => r[c]),
    })),
  });
})();

export const sample = [
 {"group": "2020", "industry": 0.053, "our_plans": 0.051},
 {"group": "2021", "industry": 0.055, "our_plans": 0.054},
 {"group": "2022", "industry": 0.058, "our_plans": 0.057},
 {"group": "2023", "industry": 0.063, "our_plans": 0.072},
 {"group": "2024", "industry": 0.066, "our_plans": 0.079},
 {"group": "2025", "industry": 0.069, "our_plans": 0.084},
];

export default function Preview() {
  const last = sample[sample.length - 1];
  return (
    <Slide layout="CP-03">
      <Kicker>Against benchmark</Kicker>
      <Headline>Our medical cost trend has run above the industry benchmark for three years</Headline>
      <LinesCommentary chart={<Chart option={twoLines} rows={sample} />}>
        <Text className="commentary-title">Medical cost trend, 2020 to 2025</Text>
        <Bullets>
          <li>Until 2022 the two lines stayed within 0.2 points of each other.</li>
          <li>From 2023 our plans pull away: the gap is 0.9 points, then 1.3, then <Fig v={(last.our_plans - last.industry) * 100} f=".1" />.</li>
          <li>Outpatient surgery explains 1.0 of the 1.5 points, as more procedures moved to hospital-owned sites.</li>
          <li>Each point of trend is about $9m of claims a year on this block.</li>
        </Bullets>
        <Text className="so-what">Pricing 2026 at the industry trend would leave rates about 1.5 points short.</Text>
      </LinesCommentary>
      <Footnote>Medical cost trend: yearly change in the cost of care per member, large group plans, 2020 to 2025. Benchmark: yearly trend survey of 40 regional health plans. Sample values.</Footnote>
    </Slide>
  );
}
