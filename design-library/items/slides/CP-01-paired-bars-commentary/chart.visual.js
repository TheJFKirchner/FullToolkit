// CT-34 plain-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "sample";
const label  = "line";
const value  = ["expected","actual"];
const format = "${v}m";

export default (rows, h) => {
  const last = value[value.length - 1], top = Math.max(...rows.map(r => r[last]));   // the largest bar of the last measure is blue
  return {
  legend: { top: 0, left: 8 },
  grid:   { left: 8, right: 8, top: 56, bottom: 4, containLabel: true },
  xAxis:  { type: "category", axisLabel: { interval: 0, width: 110, overflow: "break" }, data: rows.map(r => r[label]) },
  yAxis:  { type: "value", show: false },
  series: value.map((c, i) => ({
    type: "bar", name: h.title(c), barGap: "8%",
    itemStyle: { color: c === last ? "var(--muted)" : "var(--chart-muted)" },
    label: { show: true, position: "top", color: c === last ? "var(--ink)" : "var(--muted)", formatter: h.fmt(format, c) },
    data: rows.map(r => (c === last && r[c] === top ? { value: r[c], itemStyle: { color: "var(--blue)" }, label: { color: "var(--blue)", fontWeight: 600 } } : r[c])),
  })),
  };
};
