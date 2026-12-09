// CT-43 waterfall-horizontal, copied from the design library. Edit freely.
// Use for bridging from a starting figure to an ending figure by cause when the step names are long; draws a horizontal bridge with the totals dark grey, the step that matters in blue and the other steps light grey, signed labels at the bar ends.
// data: step (text, one); base (number, one); total (number, optional); rise (number, optional); fall (number, optional); key (number, optional)
// recipe: One row per bar, top to bottom; total: the opening and closing figures, empty on steps; each step size goes in rise or fall (always positive; the label adds + or -), or in key for the one step to stand out (a rise); base: 0 on totals, the running total before a rise, after a fall
// from: design-library
const file   = "sample";
const step   = "step";
const base   = "base";     // the invisible lift under each bar
const total  = "total";
const rise   = "rise";
const fall   = "fall";
const key    = "key";      // the one step to stand out
const format = "{v}%";

export const sample = [
 {"step": "Start", "base": 0, "total": 4, "rise": null, "fall": null, "key": null},
 {"step": "Driver A", "base": 4, "total": null, "rise": null, "fall": null, "key": 3},
 {"step": "Driver B", "base": 7, "total": null, "rise": 2, "fall": null, "key": null},
 {"step": "Driver C", "base": 9, "total": null, "rise": 1, "fall": null, "key": null},
 {"step": "Driver D", "base": 9, "total": null, "rise": null, "fall": 1, "key": null},
 {"step": "End", "base": 0, "total": 9, "rise": null, "fall": null, "key": null},
];

export const basisLine = "What is bridged, the period and the basis. Sample values.";

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

export default (rows, h) => {
  const bar = (c, color, text, labelColor) => c && ({ type: "bar", name: h.title(c), stack: "w", barWidth: "58%",
    itemStyle: { color }, data: rows.map(r => r[c]),
    label: { show: true, position: "right", color: labelColor, fontWeight: 600, formatter: p => (p.value == null ? "" : text + h.format(p.value, format)) } });
  return {
    grid:  { left: 8, right: 40, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: "value", show: false, min: 0 },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[step]) },
    series: [
      { type: "bar", stack: "w", silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[base]) },
      bar(total, "var(--muted)", "", "var(--ink)"),
      bar(rise, "var(--chart-muted)", "+", "var(--ink)"),
      bar(fall, "var(--chart-muted)", "−", "var(--ink)"),
      bar(key, "var(--blue)", "+", "var(--blue)"),
    ].filter(Boolean),
  };
};
