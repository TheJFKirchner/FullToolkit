// CT-10 heatmap-grid, copied from the design library. Edit freely.
// data: column (text, one); row (text, one); value (number, one); flag (number, one)
// recipe: One row per cell; flag 1 marks the cells that stand out (one diagonal, row or cell), 0 the rest
const file   = "sample";
const column = "age";
const row    = "cohort";
const value  = "factor";
const flag   = "flag";      // 1 marks the cells that stand out, 0 the rest
const format = ",.2";   // two decimals always: 1.50

export default (rows, h) => ({
  grid:  { left: 8, right: 8, top: 34, bottom: 4, containLabel: true },
  xAxis: { type: "category", position: "top", axisLine: { show: false }, axisTick: { show: false }, data: h.unique(rows, column) },
  yAxis: { type: "category", inverse: true, axisLine: { show: false }, axisTick: { show: false }, data: h.unique(rows, row) },
  visualMap: { show: false, type: "piecewise", dimension: 3, pieces: [{ value: 0, color: "var(--rule)" }, { value: 1, color: "var(--blue)" }] },
  series: [{
    type: "heatmap", itemStyle: { borderColor: "var(--paper)", borderWidth: 4 },
    label: { show: true, fontSize: 17, color: "var(--navy)", formatter: p => h.format(p.value[2], format) },
    data: rows.map(r => ({ value: [r[column], r[row], r[value], r[flag]],
      label: r[flag] ? { color: "var(--paper)", fontWeight: 600 } : undefined })),
  }],
});
