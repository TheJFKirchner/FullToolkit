// CT-37 plain-scatter, copied from the design library. Edit freely.
// Use for showing how two measures move together across items: plain dots on two value axes, each dot named.
// data: x (number, one); y (number, one); name (text, one)
// from: design-library
const file     = "sample";
const x        = "measure_x";
const y        = "measure_y";
const name     = "group";
const x_format = ",";
const y_format = ",";

export const sample = [
 {"group": "Group A", "measure_x": 10, "measure_y": 40},
 {"group": "Group B", "measure_x": 25, "measure_y": 55},
 {"group": "Group C", "measure_x": 40, "measure_y": 35},
 {"group": "Group D", "measure_x": 55, "measure_y": 70},
 {"group": "Group E", "measure_x": 70, "measure_y": 60},
];

export const notesText = `
- One dot per row: x and y place it, name labels it.
- Name the axes (xAxis.name, yAxis.name) with the measure and unit.
`;

export default (rows, h) => ({
  grid:  { left: 8, right: 70, top: 36, bottom: 30, containLabel: true },
  xAxis: { type: "value", axisLabel: { formatter: h.fmt(x_format) },
    name: h.title(x), nameLocation: "middle", nameGap: 30, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
  yAxis: { type: "value", axisLabel: { formatter: h.fmt(y_format) },
    name: h.title(y), nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
  series: [{
    type: "scatter", name: "Items", symbolSize: 14,
    label: { show: true, position: "right", formatter: p => p.value[2] },
    data: rows.map(r => [r[x], r[y], r[name]]),
  }],
});
