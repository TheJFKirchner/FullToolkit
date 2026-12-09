// CT-02 bars-ranked, copied from the design library. Edit freely.
// note: Paid amount by claim type, largest first, leader in blue. Reads the report's claim type table.
// data: label (text, one); value (number, one); reference (figure, optional)
// recipe: Sort rows largest first; reference: the overall figure the bars are read against
const file        = "reports/claims-review::s2_paid_by_type::by_claim_type";
const label       = "claim_type";
const value       = "paid_amount";
const reference   = null;   // a figure: its first value draws the line, named by its column; null draws none
const format      = "$short";
const axis_format = "$short";           // the axis ticks

export default (rows, h) => {
  const ref = h.first(rows, reference);
  return {
    grid:  { left: 8, right: 70, top: 30, bottom: 34, containLabel: true },
    xAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(axis_format) },
      name: h.title(value), nameLocation: "middle", nameGap: 34,
      nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
    series: [{
      type: "bar", name: h.title(value), barWidth: "56%",
      label: { show: true, position: "right", fontSize: 15, formatter: h.fmt(format) },
      data: rows.map((r, i) => ({ value: r[value], itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" } })),   // the leader (first row) in blue
      markLine: ref == null ? undefined : {
        silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
        label: { position: "start", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
        data: [{ xAxis: ref }],
      },
    }],
  };
};
