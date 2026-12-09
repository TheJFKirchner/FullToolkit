// CT-44 highlight-bars, copied from the design library. Edit freely.
// Use for comparing a few groups or periods with the bars that matter in blue and the rest light grey, values on the bars, an optional dashed reference line; bars below zero hang down with their label under them.
// data: label (text, one); value (number, one); highlight (number, optional); reference (figure, optional)
// recipe: highlight: 1 on the bars to stand out, 0 on the rest; reference: the figure the bars are read against, the same on every row
// from: design-library
const file      = "sample";
const label     = "group";
const value     = "measure_a";
const highlight = "flag";      // 1 marks the bars that stand out, 0 the rest; null: none
const reference = null;    // a figure: its first value draws a dashed line, named by its column; null: none
const format    = "+.0%";

export const sample = [
 {"group": "Severity", "measure_a": 0.08, "flag": 1},
 {"group": "Mix", "measure_a": 0.02, "flag": 0},
 {"group": "Frequency", "measure_a": -0.02, "flag": 0},
 {"group": "Total", "measure_a": 0.08, "flag": 0},
];

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

export default (rows, h) => {
  const ref = h.first(rows, reference);
  /* value labels turn upright when the bars are many or the labels long, so they never overlap (3 to 30 bars); the axis leaves
     room above and below the bars for them */
  const longest = Math.max(1, ...rows.map(r => String(h.format(r[value], format)).length));
  const upright = rows.length * (longest * 7 + 10) > 400, gap = upright ? "30%" : "12%";
  return {
    grid:  { left: 8, right: ref == null ? 24 : 150, top: 36, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[label]) },
    yAxis: { type: "value", show: false, boundaryGap: [rows.some(r => r[value] < 0) ? gap : 0, gap] },
    series: [{
      type: "bar", name: h.title(value), barWidth: "56%",
      label: upright ? { show: true, position: "top", rotate: 90, align: "left", verticalAlign: "middle", distance: 4, fontSize: 11, fontWeight: 600, formatter: h.fmt(format) }
        : { show: true, position: "top", fontWeight: 600, formatter: h.fmt(format) },
      labelLayout: { hideOverlap: true },
      data: rows.map(r => ({ value: r[value],
        itemStyle: { color: highlight && r[highlight] ? "var(--blue)" : "var(--chart-muted)" },
        label: { position: r[value] < 0 ? "bottom" : "top", align: upright ? (r[value] < 0 ? "right" : "left") : undefined, color: highlight && r[highlight] ? "var(--blue)" : "var(--ink)" } })),
      markLine: ref == null ? undefined : { symbol: "none", silent: true,
        lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
        label: { position: "end", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
        data: [{ yAxis: ref }] },
    }],
  };
};
