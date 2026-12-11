// BD-03 number-small-waterfall, copied from the design library (the deck's JSX form). Edit freely.
// Use for one result with a short bridge behind it: the figure and two bullets in a callout on the left, a small waterfall on the right.
// data: the figure (a <Fig>); the chart's rows (library chart CT-42, a vertical waterfall: paste its block and draw it with <Chart>)
// Copy NumberWaterfall into a slide file: <NumberWaterfall figure={<Fig v={data.x} f="+.1%" />} chart={<Chart option={waterfall} rows={data.rows} />}> words </NumberWaterfall>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function NumberWaterfall({ figure, chart, children }) {
  return (
    <Body>
      <div data-layout="BD-03" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 2fr", gap: 36, minHeight: 0, minWidth: 0 }}>
        <div className="callout" data-kind="callout" style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>{figure}{children}</div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"step": "At 4.0% trend", "base": 0, "total": 5.2, "rise": null, "fall": null, "key": null},
 {"step": "Trend to 6.0%", "base": 5.2, "total": null, "rise": 5.1, "fall": null, "key": null},
 {"step": "At 6.0% trend", "base": 0, "total": 10.3, "rise": null, "fall": null, "key": null},
];

// library chart CT-42 waterfall-bridge, pasted
const step   = "step";
const base   = "base";     // the invisible lift under each bar
const total  = "total";
const rise   = "rise";
const fall   = null;
const key    = null;       // the one step to stand out
const format = "{v}%";

const waterfall = (rows, h) => {
  const bar = (c, color, text, labelColor) => c && ({ type: "bar", name: h.title(c), stack: "w", barWidth: "58%",
    itemStyle: { color }, data: rows.map(r => r[c]),
    label: { show: true, position: "top", color: labelColor, fontWeight: 600, formatter: p => (p.value == null ? "" : text + h.format(p.value, format)) } });
  return {
    grid:  { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[step]), axisLabel: { interval: 0, lineHeight: 18 } },
    yAxis: { type: "value", axisLabel: { formatter: h.fmt(format) } },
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
    <Slide layout="BD-03">
      <Kicker>Effect on the indication</Kicker>
      <Headline>Moving the trend from 4.0% to 6.0% roughly doubles the rate indication</Headline>
      <NumberWaterfall figure={
        <div className="stat">
          <p className="stat-value" data-kind="figure"><Fig v={0.103} f="+.1%" /></p>
          <Text className="stat-label">indicated rate change</Text>
          <Text className="stat-note">At the selected 6.0% trend. It is +5.2% at the current 4.0%.</Text>
        </div>
      } chart={<Chart option={waterfall} rows={sample} />}>
        <Bullets style={{ marginTop: 22 }}>
          <li>Losses are trended 2.5 years forward, to the middle of the new rate period.</li>
          <li>Two more points of trend add 5.1 points of rate.</li>
        </Bullets>
      </NumberWaterfall>
      <Footnote>Rate indication: the overall rate change the experience supports. Trend period runs from the middle of the experience period to the middle of the period the new rates are in force. Sample values.</Footnote>
    </Slide>
  );
}
