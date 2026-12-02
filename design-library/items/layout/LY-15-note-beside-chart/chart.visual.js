// CT-58 bars-plan-line, copied from the design library. Edit freely.
// data: label (text, one); value (number, one); plan (number, one)
const file   = "sample";
const label  = "group";
const value  = "trend";  
const plan   = "plan";
const format = ".1%";

export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format) } },
  series: [
    { type: "bar", name: h.title(value), barMaxWidth: 64, itemStyle: { color: "var(--chart-muted)" },
      label: { show: true, position: "top", formatter: h.fmt(format) }, data: rows.map(r => r[value]) },
    { type: "line", name: h.title(plan), symbol: "none", lineStyle: { type: "dashed", width: 2 },
      itemStyle: { color: "var(--blue)" }, data: rows.map(r => r[plan]) },
  ],
});
