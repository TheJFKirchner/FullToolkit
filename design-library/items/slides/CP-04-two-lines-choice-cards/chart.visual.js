// CT-35 plain-line, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "sample";
const label  = "group";
const value  = ["paid_method","blended_method"];
const format = "${v}m";

export default (rows, h) => ({
  grid:  { left: 8, right: 130, top: 20, bottom: 8, containLabel: true },
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
  yAxis: { type: "value", axisLabel: { formatter: h.fmt(format, value[0]) } },
  series: value.map(c => ({
    type: "line", name: h.title(c), showSymbol: false,
    endLabel: { show: true, formatter: "{a}" },
    data: rows.map(r => r[c]),
  })),
});
