// CT-34 plain-bars (chart), from: design-library
// Use for the plainest comparison of one or more measures across groups or periods: vertical bars with value labels, one colour per measure, a legend naming them.
// data: label (text, one); value (number, one or more)
const file   = "sample";
const label  = "group";
const value  = ["measure_a"];
const format = ",";

export const sample = [
 {"group": "Group A", "measure_a": 60},
 {"group": "Group B", "measure_a": 45},
 {"group": "Group C", "measure_a": 80},
 {"group": "Group D", "measure_a": 35},
 {"group": "Group E", "measure_a": 55},
];

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format, value[0]) } },
  series: value.map(c => ({
    type: "bar", name: h.title(c), barMaxWidth: 64,
    label: { show: true, position: "top", formatter: h.fmt(format, c) },
    data: rows.map(r => r[c]),
  })),
});
