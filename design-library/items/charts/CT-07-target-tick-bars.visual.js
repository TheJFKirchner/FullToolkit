// CT-07 target-tick-bars, copied from the design library. Edit freely.
// Use for showing each item against its own target or plan and picking out the one item the reader must look at, a miss or a beat, such as loss ratio by product against target; draws horizontal bars with a dark tick at each target, the chosen item in blue with its value inside the bar.
// data: label (text, one); value (number, one); target (number, one)
// from: presentation
const file   = "sample";
const label  = "group";
const value  = "measure_a";
const target = "target";
const format = ".0%";

export const sample = [
 {"group": "Product B", "measure_a": 0.91, "target": 0.85},
 {"group": "Product A", "measure_a": 0.83, "target": 0.84},
 {"group": "Product D", "measure_a": 0.86, "target": 0.88},
 {"group": "Product C", "measure_a": 0.79, "target": 0.82},
];

export const basisLine = "Incurred claims with IBNR over earned premium, paid through Oct 2026. Product B is 6 points over its 85% target; the others are at or under theirs. Sample values.";

export const notesText = `
- The tick is a scatter series with a thin rectangle symbol, one per row at its own target; size its height to the bar width.
- Blue marks the item to look at, whichever way it went: for a loss ratio that is the bar past its tick; for a measure where higher is better, the one short of it. Change \`past\` and say which in the text.
- The same target for every item: one \`markLine\` instead of ticks.
`;

export default (rows, h) => {
  const past = r => r[value] > r[target];
  const tick = Math.max(8, Math.min(58, Math.round(200 / rows.length)));   // the tick fits its row, so its label stays on the chart with many rows   // blue marks the item to look at: here the bar past its tick (a miss); reverse it when higher is better
  return {
    grid:  { left: 8, right: 30, top: 30, bottom: 34, containLabel: true },
    xAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(format) },
      name: "Incurred loss ratio, Jan to Sep 2026 (%)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
    series: [
      { type: "bar", name: h.title(value), barWidth: "46%", itemStyle: { color: "var(--chart-muted)" },
        label: { show: true, position: "insideRight", formatter: h.fmt(format), color: "var(--navy)", fontWeight: 600 },
        labelLayout: { hideOverlap: true },   // many rows: a label with no room is left out, never drawn over its neighbour
        data: rows.map(r => ({ value: r[value], itemStyle: { color: past(r) ? "var(--blue)" : "var(--chart-muted)" }, label: { color: past(r) ? "var(--paper)" : "var(--navy)" } })) },
      { type: "scatter", name: h.title(target), symbol: "rect", symbolSize: [4, tick], z: 5, labelLayout: { hideOverlap: true }, itemStyle: { color: "var(--navy)" },
        label: { show: true, position: "top", distance: 3, color: "var(--muted)", formatter: p => h.title(target) + " " + h.format(p.value[0], format) },
        data: rows.map(r => [r[target], r[label]]) },
    ],
  };
};
