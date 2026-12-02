// CT-08 dumbbell, copied from the design library. Edit freely.
// data: label (text, one); start (number, one); end (number, one); low (number, one); gap (number, one)
// recipe: low: the smaller of start and end; gap: the difference between them (the joining bar)
const file   = "sample";
const label  = "group";
const start  = "2024";
const end    = "2025";
const low    = "low";      // the smaller of start and end: the invisible base of the joining bar
const gap    = "gap";      // the difference between them: the joining bar
const format = ".0%";

export default (rows, h) => {
  const top = Math.max(...rows.map(r => r[gap]));   // the pair that moved most is blue
  const dot = (c, color, labelColor, z, bold) => ({ type: "scatter", name: h.title(c), symbolSize: 17, z, itemStyle: { color, opacity: 1 },
    data: rows.map((r, i) => {
      const hot = r[gap] === top && c === end, up = r[end] >= r[start], side = (c === end) === up ? "right" : "left";   // each label sits outside its pair
      return { value: [r[c], r[label]], itemStyle: { color: hot ? "var(--blue)" : color, opacity: 1 },
        label: { show: true, position: side, distance: 8, color: hot ? "var(--blue)" : labelColor, fontWeight: bold ? 600 : 400,
          formatter: (i === 0 ? h.title(c) + ": " : "") + h.format(r[c], format) } };
    }) });
  return {
    grid:  { left: 8, right: 100, top: 8, bottom: 4, containLabel: true },
    xAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
    series: [
      { type: "bar", stack: "range", barWidth: 6, silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[low]) },
      { type: "bar", stack: "range", barWidth: 6, itemStyle: { color: "var(--chart-muted)" },
        data: rows.map(r => ({ value: r[gap], itemStyle: { color: r[gap] === top ? "var(--blue)" : "var(--chart-muted)" } })) },
      dot(start, "var(--chart-muted)", "var(--muted)", 4, false),
      dot(end, "var(--muted)", "var(--navy)", 5, true),
    ],
  };
};
