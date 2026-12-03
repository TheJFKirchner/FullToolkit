// CT-34 plain-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "s4_paid_by_type";
const label  = "claim_type";
const value  = ["paid_amount"];
const format = "$short";

export default (rows, h) => ({
  legend: { top: 0, right: 0 },
  grid:   { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[label]) },
  yAxis:  { type: "value", axisLabel: { formatter: h.fmt(format, value[0]) } },
  series: value.map(c => ({
    type: "bar", name: "Paid by claim type", barMaxWidth: 64,
    label: { show: true, position: "top", formatter: h.fmt(format, c) },
    data: rows.map(r => r[c]),
  })),
});
