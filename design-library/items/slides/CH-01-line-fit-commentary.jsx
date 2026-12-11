// CH-01 line-fit-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for a trend the audience should read as a line: the chart on the left two thirds, a small title, two or three bullets and the so-what on the right.
// data: the chart's rows (any library chart: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy ChartCommentary into a slide file: <ChartCommentary chart={<Chart option={line} rows={data.rows} />}> words </ChartCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function ChartCommentary({ chart, children }) {
  return (
    <Body>
      <div className="split" data-layout="CH-01">
        <div>{chart}</div>
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

export const sample = [
 {"period": "Mar 23", "actual": 709}, {"period": "Sep 23", "actual": 731}, {"period": "Mar 24", "actual": 745},
 {"period": "Sep 24", "actual": 768}, {"period": "Mar 25", "actual": 790}, {"period": "Sep 25", "actual": 814},
];

const line = (rows, h) => ({
  grid: { left: 8, right: 40, top: 20, bottom: 8, containLabel: true },
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r.period) },
  yAxis: { type: "value", min: 650, axisLabel: { formatter: h.fmt("$,") } },
  series: [{ type: "line", name: "Loss cost", showSymbol: false, data: rows.map(r => r.actual) }],
});

export default function Preview() {
  const last = sample[sample.length - 1];
  return (
    <Slide layout="CH-01">
      <Kicker>Loss cost trend</Kicker>
      <Headline>Loss cost per car has risen about 6% a year for three years</Headline>
      <ChartCommentary chart={<Chart option={line} rows={sample} />}>
        <Text className="commentary-title">Loss cost per car</Text>
        <Bullets>
          <li>At <Fig v={last.actual} f="$," /> per car, the latest half-year is the highest yet.</li>
          <li>No half-year sits more than 1% away from the trend.</li>
        </Bullets>
        <Text className="so-what">Rates set on a 4% trend fall further behind each quarter.</Text>
      </ChartCommentary>
      <Footnote>Loss cost: incurred losses divided by insured car-years, rolling 12 months. Sample values.</Footnote>
    </Slide>
  );
}
