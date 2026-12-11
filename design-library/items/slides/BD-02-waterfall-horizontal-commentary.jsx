// BD-02 waterfall-horizontal-commentary, copied from the design library (the deck's JSX form). Edit freely.
// Use for a bridge whose step names are long: the horizontal waterfall on the left, a small title, bullets and the so-what on the right.
// data: the chart's rows (library chart CT-43, a horizontal waterfall: paste its block and draw it with <Chart>); the bullets' figures as <Fig>
// Copy WaterfallCommentary into a slide file: <WaterfallCommentary chart={<Chart option={waterfall} rows={data.rows} />}> words </WaterfallCommentary>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function WaterfallCommentary({ chart, children }) {
  return (
    <Body>
      <div data-layout="BD-02" style={{ flex: 1, display: "grid", gridTemplateColumns: "3fr 2fr", gap: 36, minHeight: 0, minWidth: 0 }}>
        {chart}
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

export const sample = [
 {"step": "June 2024 indication", "base": 0, "total": 4.1, "rise": null, "fall": null, "key": null},
 {"step": "Loss trend", "base": 4.1, "total": null, "rise": null, "fall": null, "key": 3.1},
 {"step": "Loss development", "base": 7.2, "total": null, "rise": 2.2, "fall": null, "key": null},
 {"step": "Expenses", "base": 9.4, "total": null, "rise": 0.5, "fall": null, "key": null},
 {"step": "Class mix", "base": 9.3, "total": null, "rise": null, "fall": 0.6, "key": null},
 {"step": "June 2025 indication", "base": 0, "total": 9.3, "rise": null, "fall": null, "key": null},
];

// library chart CT-43 waterfall-horizontal, pasted
const step   = "step";
const base   = "base";     // the invisible lift under each bar
const total  = "total";
const rise   = "rise";
const fall   = "fall";
const key    = "key";      // the one step to stand out
const format = "{v}%";

const waterfall = (rows, h) => {
  const bar = (c, color, text, labelColor) => c && ({ type: "bar", name: h.title(c), stack: "w", barWidth: "58%",
    itemStyle: { color }, data: rows.map(r => r[c]),
    label: { show: true, position: "right", color: labelColor, fontWeight: 600, formatter: p => (p.value == null ? "" : text + h.format(p.value, format)) } });
  return {
    grid:  { left: 8, right: 80, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: "value", show: false, min: 0 },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[step]) },
    series: [
      { type: "bar", stack: "w", silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[base]) },
      bar(total, "var(--muted)", "", "var(--ink)"),
      bar(rise, "var(--chart-muted)", "+", "var(--ink)"),
      bar(fall, "var(--chart-muted)", "−", "var(--ink)"),
      bar(key, "var(--blue)", "+", "var(--blue)"),
    ].filter(Boolean),
  };
};

export default function Preview() {
  return (
    <Slide layout="BD-02">
      <Kicker>Rate indication</Kicker>
      <Headline>The indicated rate change rose from <Fig v={sample[0].total / 100} f=".1%" /> to <Fig v={sample[5].total / 100} f=".1%" />, and loss trend is the largest part</Headline>
      <WaterfallCommentary chart={<Chart option={waterfall} rows={sample} />}>
        <Text className="commentary-title">Indicated rate change, June 2024 to June 2025</Text>
        <Bullets>
          <li>Loss trend adds 3.1 points: the selected severity trend moved from 5.0% to 7.5% a year.</li>
          <li>Loss development adds 2.2 points because accident years 2021 to 2023 settled above their reserves.</li>
          <li>Expenses add 0.5 points, and a shift toward lower-risk classes takes 0.6 points off.</li>
        </Bullets>
        <Text className="so-what">Trend and development explain the whole increase. Expenses and mix cancel each other out.</Text>
      </WaterfallCommentary>
      <Footnote>Rate indication: the rate change the data says is needed to reach the target loss ratio. Homeowners, state filing review as of June 2025 against June 2024. Steps are points of indicated rate change. Sample values.</Footnote>
    </Slide>
  );
}
