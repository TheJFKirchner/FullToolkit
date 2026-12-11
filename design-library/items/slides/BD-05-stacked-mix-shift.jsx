// BD-05 stacked-mix-shift, copied from the design library (the deck's JSX form). Edit freely.
// Use for a change in what a whole is made of: stacked bars for two periods across the top, bullets and a callout under them.
// data: the chart's rows (library chart CT-45, stacked rows: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy MixShift into a slide file: <MixShift chart={<Chart option={stacked} rows={data.rows} />} callout={<Text>words</Text>}> the bullets </MixShift>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function MixShift({ chart, callout, children }) {
  return (
    <Body>
      <div data-layout="BD-05" style={{ flex: 1, display: "grid", gridTemplateRows: "1fr auto", gap: 18, minHeight: 0, minWidth: 0 }}>
        {chart}
        <div style={{ display: "grid", gridTemplateColumns: "3fr 2fr", gap: 36, alignItems: "center" }}>
          <div className="commentary">{children}</div>
          <div className="callout" data-kind="callout" style={{ padding: "16px 22px" }}>{callout}</div>
        </div>
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "2021", "commercial": 0.18, "personal_auto": 0.46, "homeowners": 0.26, "other": 0.1},
 {"group": "2025", "commercial": 0.27, "personal_auto": 0.38, "homeowners": 0.25, "other": 0.1},
];

// library chart CT-45 stacked-rows, pasted
const label  = "group";
const part   = ["commercial", "personal_auto", "homeowners", "other"];   // the first part in blue, the rest grey
const format = ".0%";

const stacked = (rows, h) => ({
  grid:  { left: 8, right: 8, top: 4, bottom: 4, containLabel: true },
  xAxis: { type: "value", show: false },
  yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
  series: part.map((c, i) => ({
    type: "bar", name: h.title(c), stack: "total", barWidth: "62%",
    itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)", borderColor: "var(--paper)", borderWidth: 2 },
    label: { show: true, position: "inside", lineHeight: 22, fontWeight: i === 0 ? 600 : 400,
      color: i === 0 ? "var(--paper)" : "var(--ink)", formatter: p => p.seriesName + "\n" + h.format(p.value, format) },
    data: rows.map(r => r[c]),
  })),
});

export default function Preview() {
  return (
    <Slide layout="BD-05">
      <Kicker>Book of business</Kicker>
      <Headline>Commercial lines grew from <Fig v={sample[0].commercial} f=".0%" /> to <Fig v={sample[1].commercial} f=".0%" /> of written premium in four years</Headline>
      <MixShift chart={<Chart option={stacked} rows={sample} />} callout={<Text>Commercial claims take longer to settle, so more of the reserve now rests on long-range estimates.</Text>}>
        <Bullets>
          <li>Commercial premium almost doubled, from $256m to $502m.</li>
          <li>Personal auto lost 8 points of share while its premium still grew 8%.</li>
        </Bullets>
      </MixShift>
      <Footnote>Share of gross written premium by line of business, 2021 ($1.42bn) and 2025 ($1.86bn). Other is marine, surety and specialty. Sample values.</Footnote>
    </Slide>
  );
}
