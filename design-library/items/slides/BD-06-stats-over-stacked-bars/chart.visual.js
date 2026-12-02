// CT-45 stacked-rows, copied from the design library. Edit freely.
// data: label (text, one); part (number, one or more)
// recipe: One column per part; the part that matters first
const file   = "sample";
const label  = "group";
const part   = ["unit_cost", "utilization"];   // the first part in blue, the rest grey
const format = "$cents";

export default (rows, h) => ({
  grid:  { left: 8, right: 130, top: 4, bottom: 4, containLabel: true },
  xAxis: { type: "value", show: false },
  yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
  series: part.map((c, i) => ({
    type: "bar", name: h.title(c), stack: "total", barWidth: "62%",
    itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" },
    label: { show: true, position: i === 0 ? "insideLeft" : "right", fontWeight: i === 0 ? 600 : 400,   // the first part inside its bar, the rest to the right
      color: i === 0 ? "var(--paper)" : "var(--muted)", formatter: p => (p.dataIndex === 0 ? p.seriesName + " " : "") + h.format(p.value, format) },
    data: rows.map(r => r[c]),
  })),
});
