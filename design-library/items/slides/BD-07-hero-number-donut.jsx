// BD-07 hero-number-donut, copied from the design library (the deck's JSX form). Edit freely.
// Use for one share that carries the slide: the figure very large in a callout on the left with what it means, a donut of the parts on the right.
// data: the figure (a <Fig>); the chart's rows (library chart CT-46, a donut with a lead slice: paste its block and draw it with <Chart>)
// Copy HeroDonut into a slide file: <HeroDonut figure={<Fig v={data.x} f=".0%" />} chart={<Chart option={donut} rows={data.rows} />}> words </HeroDonut>.
import { Slide, Kicker, Headline, Body, Footnote, Text, Chart, Fig } from "../../tool/index.js";

function HeroDonut({ figure, chart, children }) {
  return (
    <Body>
      <div data-layout="BD-07" style={{ flex: 1, display: "grid", gridTemplateColumns: "3fr 2fr", gap: 36, minHeight: 0, minWidth: 0 }}>
        <div className="callout" data-kind="callout" style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "34px 44px" }}>
          <div className="stat">
            <p className="stat-value" data-kind="figure" style={{ fontSize: "96pt" }}>{figure}</p>
            {children}
          </div>
        </div>
        {chart}
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "General liability", "measure_a": 25},
 {"group": "Property", "measure_a": 4},
 {"group": "All other lines", "measure_a": 2},
];

// library chart CT-46 donut-lead, pasted
const label  = "group";
const value  = "measure_a";    // the first row is the lead slice, named in the centre
const format = "${v}m";

const donut = (rows, h) => ({
  series: [{
    type: "pie", radius: ["46%", "70%"], center: ["50%", "50%"], startAngle: 90,
    itemStyle: { borderColor: "var(--paper)", borderWidth: 3 },
    label: { show: true, lineHeight: 22, formatter: p => p.name + "\n" + h.format(p.value, format) },
    labelLine: { length: 10, length2: 10 },
    data: rows.map((r, i) => i === 0
      ? { name: r[label], value: r[value], itemStyle: { color: "var(--blue)" }, labelLine: { show: false },
          label: { position: "center", color: "var(--blue)", fontWeight: 600, fontSize: 17, lineHeight: 26 } }
      : { name: r[label], value: r[value], itemStyle: { color: "var(--chart-muted)" } }),
  }],
});

export default function Preview() {
  const total = 31;
  return (
    <Slide layout="BD-07">
      <Kicker>Reserve review</Kicker>
      <Headline>General liability accounts for <Fig v={sample[0].measure_a} f="${v}m" /> of the <Fig v={total} f="${v}m" /> reserve increase</Headline>
      <HeroDonut figure={<Fig v={sample[0].measure_a / total} f=".0%" />} chart={<Chart option={donut} rows={sample} />}>
        <Text className="stat-label text-xl">of the 2025 reserve increase came from general liability</Text>
        <Text className="stat-note" style={{ fontSize: "14pt", marginTop: 10 }}>Accident years 2019 to 2021 are settling for more than expected. Every other line together added $6m.</Text>
      </HeroDonut>
      <Footnote>Reserve increase: the rise during 2025 in the estimated final cost of claims from accident years 2024 and earlier. All other lines is net of a $1m release on property. Sample values.</Footnote>
    </Slide>
  );
}
