// CT-35 plain-line, copied from the design library. Edit freely.
// note: Paid amount by month as one line. Reads the month table the paid-claims script writes (one row per month, sorted by date).
// data: label (text, one); value (number, one or more)
const file   = "data/paid_by_month.csv";
const label  = "month";
const value  = ["paid_amount"];
const format = "$short";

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
