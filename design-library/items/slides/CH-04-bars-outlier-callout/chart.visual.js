// CT-44 highlight-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one); highlight (number, optional); reference (figure, optional)
// recipe: highlight: 1 on the bars to stand out, 0 on the rest; reference: the figure the bars are read against, the same on every row
const file      = "sample";
const label     = "group";
const value     = "measure_a";
const highlight = "left_out_of_the_fit";   // 1 marks the bars that stand out, 0 the rest; null: none
const reference = "normal";    // a figure: its first value draws a dashed line, named by its column; null: none
const format    = ",.1";

export default (rows, h) => {
  const ref = h.first(rows, reference);
  return {
    grid:  { left: 8, right: ref == null ? 8 : 150, top: 36, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[label]) },
    yAxis: { type: "value", show: false },
    series: [{
      type: "bar", name: h.title(value), barWidth: "56%",
      label: { show: true, position: "top", fontWeight: 600, formatter: h.fmt(format) },
      data: rows.map(r => ({ value: r[value],
        itemStyle: { color: highlight && r[highlight] ? "var(--blue)" : "var(--chart-muted)" },
        label: { position: r[value] < 0 ? "bottom" : "top", color: highlight && r[highlight] ? "var(--blue)" : "var(--ink)",
          formatter: highlight && r[highlight] ? h.format(r[value], format) + ", " + h.title(highlight).toLowerCase() : undefined } })),   // the marked bar says why, in its column's name
      markLine: ref == null ? undefined : { symbol: "none", silent: true,
        lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
        label: { position: "end", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
        data: [{ yAxis: ref }] },
    }],
  };
};
