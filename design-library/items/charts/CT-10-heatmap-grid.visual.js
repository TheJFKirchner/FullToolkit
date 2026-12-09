// CT-10 heatmap-grid, copied from the design library. Edit freely.
// Use for showing a pattern across two dimensions or pointing at one part of a grid of figures, such as the latest diagonal of a claims development triangle; draws a small grid of figures on light grey cells, the cells that matter in blue with paper-coloured text.
// data: column (text, one); row (text, one); value (number, one); flag (number, one)
// recipe: One row per cell; flag 1 marks the cells that stand out (one diagonal, row or cell), 0 the rest
// from: presentation
const file   = "sample";
const column = "group_a";
const row    = "group_b";
const value  = "measure_a";
const flag   = "flag";      // 1 marks the cells that stand out, 0 the rest
const format = ",.2";   // two decimals always: 1.50

export const sample = [
 {"group_a": "Month 1 to 2", "group_b": "Jun 26", "measure_a": 1.5, "flag": 0},
 {"group_a": "Month 2 to 3", "group_b": "Jun 26", "measure_a": 1.2, "flag": 0},
 {"group_a": "Month 3 to 4", "group_b": "Jun 26", "measure_a": 1.07, "flag": 0},
 {"group_a": "Month 4 to 5", "group_b": "Jun 26", "measure_a": 1.04, "flag": 1},
 {"group_a": "Month 1 to 2", "group_b": "Jul 26", "measure_a": 1.51, "flag": 0},
 {"group_a": "Month 2 to 3", "group_b": "Jul 26", "measure_a": 1.21, "flag": 0},
 {"group_a": "Month 3 to 4", "group_b": "Jul 26", "measure_a": 1.09, "flag": 1},
 {"group_a": "Month 1 to 2", "group_b": "Aug 26", "measure_a": 1.53, "flag": 0},
 {"group_a": "Month 2 to 3", "group_b": "Aug 26", "measure_a": 1.24, "flag": 1},
 {"group_a": "Month 1 to 2", "group_b": "Sep 26", "measure_a": 1.58, "flag": 1},
];

export const basisLine = "Paid claims by incurred month, paid through Oct 2026. The blue diagonal is the latest payment month: each of its factors is above the one above it, so October paid faster than usual. Sample values.";

export const notesText = `
- One row per cell; the piecewise \`visualMap\` colours by the flag column, so only the chosen cells stand out.
- Keep it to one highlighted diagonal, row or cell; a full triangle is a table, not this item.
`;

export default (rows, h) => ({
  grid:  { left: 40, right: 8, top: 60, bottom: 8, containLabel: true },
  xAxis: { type: "category", position: "top", axisLine: { show: false }, data: h.unique(rows, column),
    name: "Age-to-age paid development factor, by months since incurral", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
  yAxis: { type: "category", inverse: true, axisLine: { show: false }, data: h.unique(rows, row),
    name: "Incurred month", nameLocation: "start", nameGap: 12, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "center" } },
  visualMap: { show: false, type: "piecewise", dimension: 3, pieces: [{ value: 0, color: "var(--rule)" }, { value: 1, color: "var(--blue)" }] },
  series: [{
    type: "heatmap", itemStyle: { borderColor: "var(--paper)", borderWidth: 4 },
    label: { show: true, fontSize: 17, color: "var(--navy)", formatter: p => h.format(p.value[2], format) },
    data: rows.map(r => ({ value: [r[column], r[row], r[value], r[flag]],
      label: r[flag] ? { color: "var(--paper)", fontWeight: 600 } : undefined })),
  }],
});
