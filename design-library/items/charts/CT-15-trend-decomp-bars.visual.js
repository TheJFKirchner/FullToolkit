// CT-15 trend-decomp-bars, copied from the design library. Edit freely.
// Use for showing what drives each group's trend and where the drivers offset, such as trend by product; draws horizontal bars per group split into unit cost, utilisation and mix, increases right of zero and decreases left, a tick at the net and the net trend in a right-hand column.
// data: label (text, one); driver (number, one or more); net (number, one); net-label (text, one)
// recipe: driver: one column per driver, each its effect in points; net: the drivers combined (multiplicatively for a trend); net-label: net as text, e.g. +6.0%
// from: design-library
const file        = "sample";
const label       = "group";
const driver      = ["unit_cost", "utilisation", "mix"];
const net         = "net";
const net_label   = "net_label";
const format      = "+,.1";   // points, one decimal: +3.5
const axis_format = ",";

export const sample = [
 {"group": "Product A", "unit_cost": 3.5, "utilisation": 2, "mix": 0.5, "net": 6, "net_label": "+6.0%"},
 {"group": "Product B", "unit_cost": 4, "utilisation": -1.5, "mix": 0.5, "net": 3, "net_label": "+3.0%"},
 {"group": "Product C", "unit_cost": 2.5, "utilisation": 4, "mix": -1, "net": 5.5, "net_label": "+5.5%"},
 {"group": "Product D", "unit_cost": 3, "utilisation": 1, "mix": -2, "net": 2, "net_label": "+2.0%"},
 {"group": "All products", "unit_cost": 3.3, "utilisation": 1.4, "mix": -0.4, "net": 4.3, "net_label": "+4.3%"},
];

export const basisLine = "Allowed PMPM trend, Jan to Sep 2026 on the same months of 2025, split multiplicatively and shown as points; the tick on each bar marks the net. Sample values.";

export const notesText = `
- Each driver is one stacked series; ECharts stacks positives and negatives separately, so decreases grow left from zero and the bars stay honest.
- The net is a thin \`rect\` scatter on the bar, and its text (the \`net_label\` column) is the label of a second category axis on the right (same row order), so totals read as a column.
- Keep three or four drivers. Labels under about 0.4 points will not fit inside; drop their label and give the figure in the note.
`;

export default (rows, h) => {
  const look = [["var(--blue)", "var(--paper)"], ["var(--muted)", "var(--paper)"], ["var(--chart-muted)", "var(--ink)"]];   // fill, label
  const last = rows.length - 1;   // the total row comes last
  return {
    legend: { top: 0, left: 0, data: driver.map(c => h.title(c)) },
    grid:   { left: 8, right: 8, top: 44, bottom: 34, containLabel: true },
    xAxis:  { type: "value", minInterval: 1, splitNumber: 10, axisLabel: { formatter: h.fmt(axis_format) },
      name: "Contribution to PMPM trend (percentage points)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: [
      { type: "category", inverse: true, axisLine: { onZero: false },
        data: rows.map((r, i) => i === last ? { value: r[label], textStyle: { fontWeight: 700, color: "var(--navy)" } } : r[label]) },
      { type: "category", inverse: true, position: "right", axisLine: { show: false, onZero: false }, data: rows.map(r => r[net_label]),
        name: "Net trend", nameLocation: "start", nameGap: 14, nameTextStyle: { color: "var(--navy)", fontSize: 13, fontWeight: 600, align: "right" },
        axisLabel: { color: "var(--navy)", fontWeight: 700, fontSize: 16 } },
    ],
    series: [
      ...driver.map((c, i) => ({ type: "bar", name: h.title(c), stack: "trend", barWidth: 30,
        itemStyle: { color: look[i % 3][0], borderColor: "var(--paper)", borderWidth: 1 },
        label: { show: true, position: "inside", fontSize: 13, fontWeight: 600, color: look[i % 3][1], formatter: h.fmt(format) },
        data: rows.map(r => r[c]) })),
      { type: "scatter", name: h.title(net), symbol: "rect", symbolSize: [4, 42], z: 6, itemStyle: { color: "var(--navy)" },
        data: rows.map(r => [r[net], r[label]]),
        markLine: { silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "solid", width: 1.5 }, label: { show: false }, data: [{ xAxis: 0 }] } },
    ],
  };
};
