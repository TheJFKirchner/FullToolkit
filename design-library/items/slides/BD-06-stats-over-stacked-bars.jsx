// BD-06 stats-over-stacked-bars, copied from the design library (the deck's JSX form). Edit freely.
// Use for a total and its two causes: three figures in a row across the top, stacked bars by category on the left under them, bullets and the so-what on the right.
// data: the three figures (each a <Fig>); the chart's rows (library chart CT-45, stacked rows: paste its block and draw it with <Chart>)
// Copy StatsOverBars into a slide file: <StatsOverBars stats={<> three .stat blocks </>} chart={<Chart option={stacked} rows={data.rows} />}> words </StatsOverBars>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function StatsOverBars({ stats, chart, children }) {
  return (
    <Body>
      <div data-layout="BD-06" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 30 }}>{stats}</div>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "3fr 2fr", gap: 36, minHeight: 0, minWidth: 0, marginTop: 18 }}>
        {chart}
        <div className="commentary">{children}</div>
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "Pharmacy", "unit_cost": 9.6, "utilization": 4.1},
 {"group": "Outpatient", "unit_cost": 7.2, "utilization": 4.4},
 {"group": "Inpatient", "unit_cost": 5.3, "utilization": 0.4},
 {"group": "Professional", "unit_cost": 2.6, "utilization": 1.4},
];

// library chart CT-45 stacked-rows, pasted
const label  = "group";
const part   = ["unit_cost", "utilization"];   // the first part in blue, the rest grey
const format = "$cents";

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
    <Slide layout="BD-06">
      <Kicker>Medical cost</Kicker>
      <Headline>Unit cost explains 70% of the <Fig v={35} f="$," /> rise in medical cost per member per month</Headline>
      <StatsOverBars stats={<>
        <div className="stat"><p className="stat-value plain" data-kind="figure" style={{ fontSize: "38pt" }}><Fig v={447} f="$," /></p><Text className="stat-label" style={{ marginTop: 8 }}>cost per member per month, 2025</Text><Text className="stat-note">Up 8.5% from $412 in 2024</Text></div>
        <div className="stat"><p className="stat-value" data-kind="figure" style={{ fontSize: "38pt" }}><Fig v={24.7} f="+$cents" /></p><Text className="stat-label" style={{ marginTop: 8 }}>from unit cost</Text><Text className="stat-note">Price paid for each service, up 6.0%</Text></div>
        <div className="stat"><p className="stat-value plain" data-kind="figure" style={{ fontSize: "38pt" }}><Fig v={10.3} f="+$cents" /></p><Text className="stat-label" style={{ marginTop: 8 }}>from utilization</Text><Text className="stat-note">Services used per member, up 2.5%</Text></div>
      </>} chart={<Chart option={stacked} rows={sample} />}>
        <Bullets>
          <li>Pharmacy adds the most, $13.70, and $9.60 of it is the price of specialty drugs.</li>
          <li>Inpatient use is almost flat; its $5.30 is new hospital contract rates.</li>
        </Bullets>
        <Text className="so-what">Contract and drug pricing terms reach 70% of the increase.</Text>
      </StatsOverBars>
      <Footnote>Allowed medical and pharmacy cost per member per month, commercial group members, 2025 against 2024. Unit cost: price paid per service. Utilization: number of services per member, including the small combined effect of the two. Sample values.</Footnote>
    </Slide>
  );
}
