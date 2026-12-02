// CT-42 waterfall-bridge, copied from the design library. Edit freely.
// data: step (text, one); base (number, one); total (number, optional); rise (number, optional); fall (number, optional); key (number, optional)
// recipe: One row per bar; total: the opening and closing figures, empty on steps; each step size goes in rise or fall (always positive; the label adds + or -), or in key for the one step to stand out (a rise); base: 0 on totals, the running total before a rise, after a fall
const file   = "sample";
const step   = "step";
const base   = "base";     // the invisible lift under each bar
const total  = "total";
const rise   = "rise";
const fall   = "fall";
const key    = "key";      // the one step to stand out
const format = "{v}%";

export default (rows, h) => {
  const bar = (c, color, text, labelColor) => c && ({ type: "bar", name: h.title(c), stack: "w", barWidth: "58%",
    itemStyle: { color }, data: rows.map(r => r[c]),
    label: { show: true, position: "top", color: labelColor, fontWeight: 600, formatter: p => (p.value == null ? "" : text + h.format(p.value, format)) } });
  return {
    grid:  { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[step]), axisLabel: { interval: 0, lineHeight: 18 } },
    yAxis: { type: "value", axisLabel: { formatter: h.fmt(format) } },
    series: [
      { type: "bar", stack: "w", silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[base]) },
      bar(total, "var(--muted)", "", "var(--ink)"),
      bar(rise, "var(--chart-muted)", "+", "var(--ink)"),
      bar(fall, "var(--chart-muted)", "−", "var(--ink)"),
      bar(key, "var(--blue)", "+", "var(--blue)"),
    ].filter(Boolean),
  };
};
