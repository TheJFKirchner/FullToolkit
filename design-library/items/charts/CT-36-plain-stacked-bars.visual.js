// CT-36 plain-stacked-bars, copied from the design library. Edit freely.
// Use for showing how parts make up a total across groups or periods: plain stacked bars, one colour per part, a legend naming them.
// data: label (text, one); part (number, one or more)
// from: design-library
const file   = "sample";
const label  = "group";
const part   = ["part_a", "part_b", "part_c"];
const format = ",";

export const sample = [
 {"group": "Group A", "part_a": 30, "part_b": 20, "part_c": 10},
 {"group": "Group B", "part_a": 25, "part_b": 15, "part_c": 10},
 {"group": "Group C", "part_a": 40, "part_b": 25, "part_c": 15},
 {"group": "Group D", "part_a": 20, "part_b": 10, "part_c": 5},
 {"group": "Group E", "part_a": 35, "part_b": 15, "part_c": 10},
];

export const notesText = `
- Each part column is one layer of the stack, bottom first, in the theme's series order.
- For shares rather than amounts, give each part as a % of its bar's total so every bar reaches 100.
`;

export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format, part[0]) } },
  series: part.map(c => ({
    type: "bar", name: h.title(c), stack: "total", barMaxWidth: 64,
    data: rows.map(r => r[c]),
  })),
});
