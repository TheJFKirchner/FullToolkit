// CT-48 dots-fit-lines, copied from the design library. Edit freely.
// data: label (text, one); actual (number, one); fit (number, one or more)
// recipe: fit: one column per fit, longest first, empty where a fit does not apply; the shortest fit last
const file   = "sample";
const label  = "group";
const actual = "actual";
const fit    = ["long_fit", "short_fit"];   // the last fit in blue, the earlier ones dashed grey
const format = "$,";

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
