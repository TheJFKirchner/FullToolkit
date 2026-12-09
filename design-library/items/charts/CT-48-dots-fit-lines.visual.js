// CT-48 dots-fit-lines, copied from the design library. Edit freely.
// Use for showing actual points against a long and a short fitted line over the same periods; draws grey dots, the long fit dashed grey and the short fit in blue, each fit named at its end.
// data: label (text, one); actual (number, one); fit (number, one or more)
// recipe: fit: one column per fit, longest first, empty where a fit does not apply; the shortest fit last
// from: design-library
const file   = "sample";
const label  = "group";
const actual = "actual";
const fit    = ["fit_long", "fit_short"];   // the last fit in blue, the earlier ones dashed grey
const format = "$,";

export const sample = [
 {"group": "Period 1", "actual": 5000, "fit_long": 5100, "fit_short": null},
 {"group": "Period 2", "actual": 5500, "fit_long": 5450, "fit_short": null},
 {"group": "Period 3", "actual": 5900, "fit_long": 5800, "fit_short": null},
 {"group": "Period 4", "actual": 6100, "fit_long": 6150, "fit_short": 6100},
 {"group": "Period 5", "actual": 6200, "fit_long": 6500, "fit_short": 6200},
 {"group": "Period 6", "actual": 6300, "fit_long": 6850, "fit_short": 6300},
];

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

export default (rows, h) => ({
  grid:  { left: 8, right: 170, top: 30, bottom: 8, containLabel: true },
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
  yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
  series: fit.map((c, i) => {
    const last = i === fit.length - 1;
    return { type: "line", name: h.title(c), data: rows.map(r => r[c]), showSymbol: false,
      itemStyle: { color: last ? "var(--blue)" : "var(--chart-muted)" },
      lineStyle: { type: last ? "solid" : "dashed", width: last ? 5 : 3 },
      endLabel: { show: true, formatter: h.title(c), color: last ? "var(--blue)" : "var(--muted)", fontWeight: last ? 600 : 400 } };
  }).concat([{ type: "line", name: h.title(actual), data: rows.map(r => r[actual]),
    itemStyle: { color: "var(--muted)" }, lineStyle: { width: 0 }, symbol: "circle", symbolSize: 10 }]),
});
