// CT-35 plain-line, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "s2_paid_by_month";
const label  = "paid_date";
const value  = ["paid_amount"];
const format = "$short";
const label_format = "month";   // 2026-06 shows Jun 26

export default (rows, h) => ({
  grid:  { left: 8, right: 130, top: 20, bottom: 8, containLabel: true },
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => h.format(r[label], label_format)) },
  yAxis: { type: "value", axisLabel: { formatter: h.fmt(format, value[0]) } },
  series: value.map(c => ({
    type: "line", name: "Paid", showSymbol: false,
    endLabel: { show: true, formatter: "{a}" },
    data: rows.map(r => r[c]),
  })),
});
