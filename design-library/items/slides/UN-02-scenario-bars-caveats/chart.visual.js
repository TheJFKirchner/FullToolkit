// CT-02 bars-ranked, copied from the design library. Edit freely.
// data: label (text, one); value (number, one); reference (figure, optional)
// recipe: Sort rows largest first; reference: the overall figure the bars are read against
const file        = "sample";
const label       = "group";
const value       = "measure_a";
const reference   = null;   // a figure: its first value draws the line, named by its column; null draws none
const format      = "${v}M";
const axis_format = "${v}M";            // the axis ticks

export default (rows, h) => {
  const ref = h.first(rows, reference);
  return {
    grid:  { left: 8, right: 70, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: "value", min: 0, show: false, axisLabel: { formatter: h.fmt(axis_format) } },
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
