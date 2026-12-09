// CT-46 donut-lead, copied from the design library. Edit freely.
// Use for showing one part of a whole as a lead slice; draws a donut with the first row in blue, named and valued in the centre, and the other slices light grey with outside labels.
// data: label (text, one); value (number, one)
// recipe: The lead slice first, then the others
// from: design-library
const file   = "sample";
const label  = "group";
const value  = "measure_a";    // the first row is the lead slice, named in the centre
const format = "${v}m";

export const sample = [
 {"group": "Group A", "measure_a": 25},
 {"group": "Group B", "measure_a": 4},
 {"group": "All other groups", "measure_a": 2},
];

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

export default (rows, h) => ({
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
