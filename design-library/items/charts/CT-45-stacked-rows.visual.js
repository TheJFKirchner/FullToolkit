// CT-45 stacked-rows, copied from the design library. Edit freely.
// Use for comparing how parts make up a whole across a few rows (two periods, a few groups); draws horizontal stacked bars, the first part in blue and the others light grey, each segment named and valued inside.
// data: label (text, one); part (number, one or more)
// recipe: One column per part; the part that matters first
// from: design-library
const file   = "sample";
const label  = "group";
const part   = ["commercial", "personal_auto", "homeowners", "other"];   // the first part in blue, the rest grey
const format = ".0%";

export const sample = [
 {"group": "Start", "commercial": 0.2, "personal_auto": 0.45, "homeowners": 0.25, "other": 0.1},
 {"group": "End", "commercial": 0.3, "personal_auto": 0.35, "homeowners": 0.25, "other": 0.1},
];

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

export default (rows, h) => ({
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
