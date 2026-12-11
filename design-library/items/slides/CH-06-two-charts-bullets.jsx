// CH-06 two-charts-bullets, copied from the design library (the deck's JSX form). Edit freely.
// Use for two measures that make up one result: a titled chart each side by side, three short bullets in a row under them.
// data: both charts' rows (library chart CT-47, a line: paste its block once and draw it twice with <Chart>); the bullets' figures as <Fig>
// Copy TwoCharts into a slide file: <TwoCharts titleA="..." chartA={<Chart option={line} rows={data.a} />} titleB="..." chartB={<Chart option={line} rows={data.b} part="chart2" />}> three <li> </TwoCharts>.
import { Slide, Kicker, Headline, Body, Footnote, Bullets, Text, Chart, Fig } from "../../tool/index.js";

function TwoCharts({ titleA, chartA, titleB, chartB, children }) {
  const column = { display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 };
  return (
    <Body>
      <div data-layout="CH-06" style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr auto", gap: "18px 40px", minHeight: 0, minWidth: 0 }}>
        <div style={column}><div className="commentary" style={{ flex: "none" }}><Text className="commentary-title">{titleA}</Text></div>{chartA}</div>
        <div style={column}><div className="commentary" style={{ flex: "none" }}><Text className="commentary-title">{titleB}</Text></div>{chartB}</div>
        <div className="commentary" style={{ gridColumn: "1 / -1" }}>{children}</div>
      </div>
    </Body>
  );
}

export const sample = [
 {"group": "2021", "measure_a": 14.6, "event": null},
 {"group": "2022", "measure_a": 14.4, "event": null},
 {"group": "2023", "measure_a": 14.3, "event": null},
 {"group": "2024", "measure_a": 14.2, "event": null},
 {"group": "2025", "measure_a": 14, "event": null},
];

export const sampleSeverity = [
 {"group": "2021", "measure_a": 4510, "event": null},
 {"group": "2022", "measure_a": 4850, "event": null},
 {"group": "2023", "measure_a": 5180, "event": null},
 {"group": "2024", "measure_a": 5540, "event": null},
 {"group": "2025", "measure_a": 5940, "event": null},
];

// library chart CT-47 line-lead, pasted (one function, made once for each chart with that chart's number format)
const label  = "group";
const value  = ["measure_a"];   // the first line in blue, the rest grey; one line gets a label on every point
const event  = null;                      // a figure: the label where a dashed marker stands, named by its column; null: none

const makeLine = (format) => (rows, h) => {
  const at = h.first(rows, event), solo = value.length === 1;
  return {
    grid:  { left: 8, right: solo ? 40 : 150, top: 30, bottom: 8, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
    yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
    series: value.map((c, i) => ({
      type: "line", name: h.title(c), data: rows.map(r => r[c]),
      showSymbol: solo, symbolSize: 9,
      itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" },
      lineStyle: { width: i === 0 ? 5 : 3 },
      label: { show: solo, position: "top", color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: h.fmt(format) },
      endLabel: { show: !solo, color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: p => h.title(c) + "  " + h.format(p.value, format) },
      markLine: i === 0 && at != null ? { symbol: "none", silent: true,
        lineStyle: { color: "var(--muted)", type: "dashed", width: 1.5 },
        label: { formatter: h.title(event), color: "var(--muted)" }, data: [{ xAxis: at }] } : undefined,
    })),
  };
};

const line = makeLine(",.1");        // frequency
const lineSeverity = makeLine("$,");   // severity

export default function Preview() {
  return (
    <Slide layout="CH-06">
      <Kicker>Frequency and severity</Kicker>
      <Headline>Cost per claim rose <Fig v={0.071} f=".1%" /> a year while frequency fell <Fig v={0.01} f=".1%" /></Headline>
      <TwoCharts titleA="Frequency: claims per 100 cars" chartA={<Chart option={line} rows={sample} />}
        titleB="Severity: average cost per claim" chartB={<Chart option={lineSeverity} rows={sampleSeverity} part="chart2" />}>
        <Bullets style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 30 }}>
          <li>Frequency drifted down from 14.6 to 14.0 claims per 100 cars over four years.</li>
          <li>Severity rose every year, from $4,510 to $5,940 per claim.</li>
          <li>Together they give the 6.0% loss cost trend. All of the increase comes from severity.</li>
        </Bullets>
      </TwoCharts>
      <Footnote>Frequency: reported claims per 100 insured car-years. Severity: incurred loss per claim. All coverages, accident years 2021 to 2025. Both charts are drawn to the same relative scale. Sample values.</Footnote>
    </Slide>
  );
}
