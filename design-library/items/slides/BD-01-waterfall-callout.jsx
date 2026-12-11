// BD-01 waterfall-callout, copied from the design library (the deck's JSX form). Edit freely.
// Use for a bridge from one figure to another by cause: the waterfall across the slide, one callout under it that says what the bridge means.
// data: the chart's rows (library chart CT-42, a vertical waterfall: paste its block and draw it with <Chart>); the callout's figures as <Fig>
// Copy WaterfallCallout into a slide file: <WaterfallCallout chart={<Chart option={waterfall} rows={data.rows} />}> the callout's words </WaterfallCallout>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function WaterfallCallout({ chart, children }) {
  return (
    <Body>
      <div data-layout="BD-01" style={{ flex: 1, display: "grid", gridTemplateRows: "1fr auto", gap: 16, minHeight: 0, minWidth: 0 }}>
        {chart}
        <div className="callout" data-kind="callout" style={{ padding: "14px 22px" }}>{children}</div>
      </div>
    </Body>
  );
}

export const sample = [
 {"step": "2024", "base": 0, "total": 52, "rise": null, "fall": null, "key": null},
 {"step": "Catastrophe claims", "base": 52, "total": null, "rise": null, "fall": null, "key": 11.5},
 {"step": "Large losses", "base": 63.5, "total": null, "rise": 5, "fall": null, "key": null},
 {"step": "Attritional claims", "base": 68.5, "total": null, "rise": 6.6, "fall": null, "key": null},
 {"step": "Rate increases", "base": 71, "total": null, "rise": null, "fall": 4.1, "key": null},
 {"step": "2025", "base": 0, "total": 71, "rise": null, "fall": null, "key": null},
];

// library chart CT-42 waterfall-bridge, pasted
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
    <Slide layout="BD-01">
      <Kicker>Loss ratio bridge</Kicker>
      <Headline>Catastrophe claims added <Fig v={11.5} f=",.1" /> points to the commercial property loss ratio in 2025</Headline>
      <WaterfallCallout chart={<Chart option={waterfall} rows={sample} />}>
        <Text>Without catastrophe claims the loss ratio would have risen 7.5 points, to 59.5%. Rate increases took 4.1 points off.</Text>
      </WaterfallCallout>
      <Footnote>Loss ratio: incurred claims divided by earned premium, accident years 2024 and 2025 as of December 2025. Steps are points of loss ratio. Large losses are single claims above $250,000; attritional claims are those below it. Sample values.</Footnote>
    </Slide>
  );
}
