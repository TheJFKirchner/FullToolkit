// CP-05 dumbbell-callout, copied from the design library (the deck's JSX form). Edit freely.
// Use for movement between two points across several items: the dumbbell chart filling the slide, one callout line under it for what to take from it.
// data: the chart's rows (group, the two period columns, low, gap: CT-08 dumbbell, drawn with <Chart>)
// Copy DumbbellCallout into a slide file: <DumbbellCallout chart={<Chart option={dumbbell} rows={data.rows} />}> the callout's words </DumbbellCallout>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function DumbbellCallout({ chart, children }) {
  return (
    <Body>
      <div data-layout="CP-05" style={{ flex: 1, display: "grid", gridTemplateRows: "1fr auto", gap: 14, minHeight: 0, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>{chart}</div>
        <div className="callout" data-kind="cards" style={{ padding: "12px 24px" }}>{children}</div>
      </div>
    </Body>
  );
}

// CT-08 dumbbell, copied from the design library. Edit freely.
const dumbbell = (() => {
  // Use for showing movement between two points for several items at once, and which moved most and which way; draws two dots per item joined by a short bar, the earlier grey, the later dark, the item that matters in blue.
  // data: label (text, one); start (number, one); end (number, one); low (number, one); gap (number, one)
  // recipe: low: the smaller of start and end; gap: the difference between them (the joining bar)
  const label  = "group";
  const start  = "2024";
  const end    = "2025";
  const low    = "low";      // the smaller of start and end: the invisible base of the joining bar
  const gap    = "gap";      // the difference between them: the joining bar
  const format = ".0%";

  return (rows, h) => {
    const top = Math.max(...rows.map(r => r[gap]));   // the pair that moved most is blue
    const dot = (c, color, labelColor, z, bold) => ({ type: "scatter", name: h.title(c), symbolSize: 17, z, itemStyle: { color, opacity: 1 },
      data: rows.map((r, i) => {
        const hot = r[gap] === top && c === end, up = r[end] >= r[start], side = (c === end) === up ? "right" : "left";   // each label sits outside its pair
        return { value: [r[c], r[label]], itemStyle: { color: hot ? "var(--blue)" : color, opacity: 1 },
          label: { show: true, position: side, distance: 8, color: hot ? "var(--blue)" : labelColor, fontWeight: bold ? 600 : 400,
            formatter: (i === 0 ? h.title(c) + ": " : "") + h.format(r[c], format) } };
      }) });
    return {
      grid:  { left: 8, right: 100, top: 30, bottom: 52, containLabel: true },
      xAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) },
        name: "Combined ratio (%)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
      yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
      series: [
        { type: "bar", stack: "range", barWidth: 6, silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[low]) },
        { type: "bar", stack: "range", barWidth: 6, itemStyle: { color: "var(--chart-muted)" },
          data: rows.map(r => ({ value: r[gap], itemStyle: { color: r[gap] === top ? "var(--blue)" : "var(--chart-muted)" } })) },
        dot(start, "var(--chart-muted)", "var(--muted)", 4, false),
        dot(end, "var(--muted)", "var(--navy)", 5, true),
      ],
    };
  };
})();

export const sample = [
 {"2024": 1.12, "2025": 0.99, "group": "Commercial auto", "low": 0.99, "gap": 0.13},
 {"2024": 1.04, "2025": 0.98, "group": "Personal auto", "low": 0.98, "gap": 0.06},
 {"2024": 0.92, "2025": 0.9, "group": "Commercial property", "low": 0.9, "gap": 0.02},
 {"2024": 0.88, "2025": 0.87, "group": "Workers compensation", "low": 0.87, "gap": 0.01},
 {"2024": 0.97, "2025": 1.01, "group": "Homeowners", "low": 0.97, "gap": 0.04},
 {"2024": 0.99, "2025": 1.03, "group": "General liability", "low": 0.99, "gap": 0.04},
];

export default function Preview() {
  const top = sample[0];
  return (
    <Slide layout="CP-05">
      <Kicker>Side by side</Kicker>
      <Headline>Commercial auto moved furthest, from a <Fig v={top["2024"]} f=".0%" /> combined ratio to <Fig v={top["2025"]} f=".0%" /></Headline>
      <DumbbellCallout chart={<Chart option={dumbbell} rows={sample} />}>
        <Text>Four of six lines improved; homeowners and general liability each worsened by 4 points and are now above 100%.</Text>
      </DumbbellCallout>
      <Footnote>Combined ratio: claims and expenses as a share of premium earned; above 100% means an underwriting loss. Calendar years 2024 and 2025. Sample values.</Footnote>
    </Slide>
  );
}
