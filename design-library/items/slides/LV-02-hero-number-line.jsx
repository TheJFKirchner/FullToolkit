// LV-02 hero-number-line, copied from the design library (the deck's JSX form). Edit freely.
// Use for one number that carries the slide: the figure very large on the left with what it means under it, its trend as a line on the right.
// data: the figure (a <Fig>); the chart's rows (any library line chart, drawn with <Chart>)
// Copy HeroNumberLine into a slide file: <HeroNumberLine figure={<Fig v={data.x} f=".0%" />} chart={<Chart ... />}> words </HeroNumberLine>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function HeroNumberLine({ figure, chart, children }) {
  return (
    <Body>
      <div data-layout="LV-02" style={{ flex: 1, display: "grid", gridTemplateColumns: "5fr 6fr", gap: 44, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div className="stat">
            <p className="stat-value" data-kind="figure" style={{ fontSize: "104pt" }}>{figure}</p>
            {children}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
      </div>
    </Body>
  );
}

export const sample = [
 {"year": "2022", "actual": 36}, {"year": "2023", "actual": 37.8}, {"year": "2024", "actual": 40},
 {"year": "2025", "actual": 43.6}, {"year": "2026", "actual": 47.5},
];

const line = (rows, h) => ({
  grid: { left: 8, right: 40, top: 20, bottom: 8, containLabel: true },
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r.year) },
  yAxis: { type: "value", min: 30, axisLabel: { formatter: h.fmt("{v}k") } },
  series: [{ type: "line", name: "Average claim", showSymbol: false, data: rows.map(r => r.actual) }],
});

export default function Preview() {
  return (
    <Slide layout="LV-02">
      <Kicker>The one number</Kicker>
      <Headline>The average claim costs 9% more each year</Headline>
      <HeroNumberLine figure={<Fig v={0.09} f=".0%" />} chart={<Chart option={line} rows={sample} />}>
        <Text className="stat-label text-lg">a year, against the 5% in our prices</Text>
        <Text className="text-lg" style={{ marginTop: 24 }}>A claim that cost $40,000 in 2024 costs $47,500 today.</Text>
      </HeroNumberLine>
      <Footnote>Average cost of a closed claim by year, in thousands of dollars. Sample values.</Footnote>
    </Slide>
  );
}
