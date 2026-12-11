// CH-03 dots-two-fits, copied from the design library (the deck's JSX form). Edit freely.
// Use for a trend that depends on how far back you fit: a title, bullets and the so-what on the left, dots with a long and a short fitted line on the right.
// data: the chart's rows (library chart CT-48, dots and fit lines: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy FitCommentary into a slide file: <FitCommentary chart={<Chart option={fits} rows={data.rows} />}> words </FitCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function FitCommentary({ chart, children }) {
  return (
    <Body>
      <div data-layout="CH-03" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 2fr", gap: 36, minHeight: 0, minWidth: 0 }}>
        <div className="commentary">{children}</div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "Jun 21", "actual": 4650, "long_fit": 4938, "short_fit": null},
 {"group": "Dec 21", "actual": 5020, "long_fit": 5144, "short_fit": null},
 {"group": "Jun 22", "actual": 5480, "long_fit": 5359, "short_fit": null},
 {"group": "Dec 22", "actual": 5790, "long_fit": 5583, "short_fit": null},
 {"group": "Jun 23", "actual": 6060, "long_fit": 5816, "short_fit": null},
 {"group": "Dec 23", "actual": 6270, "long_fit": 6059, "short_fit": null},
 {"group": "Jun 24", "actual": 6420, "long_fit": 6312, "short_fit": 6419},
 {"group": "Dec 24", "actual": 6560, "long_fit": 6576, "short_fit": 6559},
 {"group": "Jun 25", "actual": 6700, "long_fit": 6850, "short_fit": 6702},
 {"group": "Dec 25", "actual": 6850, "long_fit": 7136, "short_fit": 6848},
];

// library chart CT-48 dots-fit-lines, pasted
const label  = "group";
const actual = "actual";
const fit    = ["long_fit", "short_fit"];   // the last fit in blue, the earlier ones dashed grey
const format = "$,";

const fits = (rows, h) => ({
  grid:  { left: 8, right: 170, top: 30, bottom: 8, containLabel: true },
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
  yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
  series: fit.map((c, i) => {
    const last = i === fit.length - 1;
    return { type: "line", name: h.title(c), data: rows.map(r => r[c]), showSymbol: false,
      itemStyle: { color: last ? "var(--blue)" : "var(--chart-muted)" },
      lineStyle: { type: last ? "solid" : "dashed", width: last ? 5 : 3 },
      endLabel: { show: true, formatter: h.title(c), color: last ? "var(--blue)" : "var(--muted)", fontWeight: last ? 600 : 400 } };
  }).concat([{ type: "line", name: h.title(actual), data: rows.map(r => r[actual]),
    itemStyle: { color: "var(--muted)" }, lineStyle: { width: 0 }, symbol: "circle", symbolSize: 10 }]),
});

export default function Preview() {
  return (
    <Slide layout="CH-03">
      <Kicker>Fitting period</Kicker>
      <Headline>Collision repair costs now grow <Fig v={0.044} f=".1%" /> a year, down from <Fig v={0.085} f=".1%" /> over the full five years</Headline>
      <FitCommentary chart={<Chart option={fits} rows={sample} />}>
        <Text className="commentary-title">Is the trend slowing?</Text>
        <Bullets>
          <li>The dots are the average collision claim. It climbed fastest in 2021 and 2022.</li>
          <li>A fit to all five years gives 8.5% a year. A fit to the last two gives 4.4%.</li>
          <li>Used car and parts prices stopped rising in 2024, so the recent pace is the better guide.</li>
        </Bullets>
        <Text className="so-what">We select 5.5%, above the two-year fit, because repair labour rates are still rising.</Text>
      </FitCommentary>
      <Footnote>Average incurred cost per collision claim, rolling 12 months to each half-year end, June 2021 to December 2025. Lines are exponential fits to all ten points and to the last four. Sample values.</Footnote>
    </Slide>
  );
}
