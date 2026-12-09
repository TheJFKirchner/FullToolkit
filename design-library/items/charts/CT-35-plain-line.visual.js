// CT-35 plain-line, copied from the design library. Edit freely.
// Use for one or more measures over time: plain lines, each named at its end, no highlight.
// data: label (text, one); value (number, one or more)
// from: design-library
const file   = "sample";
const label  = "group";
const value  = ["measure_a", "measure_b"];
const format = ",";

export const sample = [
 {"group": "Jan", "measure_a": 40, "measure_b": 30},
 {"group": "Feb", "measure_a": 45, "measure_b": 32},
 {"group": "Mar", "measure_a": 43, "measure_b": 35},
 {"group": "Apr", "measure_a": 50, "measure_b": 33},
 {"group": "May", "measure_a": 54, "measure_b": 38},
 {"group": "Jun", "measure_a": 58, "measure_b": 40},
];

export const notesText = `
- Each value column is one line, coloured in the theme's series order and named at its end by its column; grid.right leaves room for the names (longer ones wrap; close ones are pushed apart).
- A gap in the data (an empty value) breaks the line there.
`;

export default (rows, h) => ({
  grid:  { left: 8, right: 130, top: 20, bottom: 8, containLabel: true },
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
  yAxis: { type: "value", axisLabel: { formatter: h.fmt(format, value[0]) } },
  series: value.map(c => ({
    type: "line", name: h.title(c), showSymbol: false,
    endLabel: { show: true, formatter: "{a}" },
    data: rows.map(r => r[c]),
  })),
});
