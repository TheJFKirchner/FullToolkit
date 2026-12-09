// CT-08 dumbbell, copied from the design library. Edit freely.
// Use for showing movement between two points for several items at once, and which moved most and which way, such as loss ratio by product last year against this year to date; draws two dots per item joined by a short bar, the earlier grey, the later dark, the item that matters in blue.
// data: label (text, one); start (number, one); end (number, one); low (number, one); gap (number, one)
// recipe: low: the smaller of start and end; gap: the difference between them (the joining bar)
// from: presentation
const file   = "sample";
const label  = "group";
const start  = "2025";
const end    = "2026 YTD";
const low    = "low";      // the smaller of start and end: the invisible base of the joining bar
const gap    = "gap";      // the difference between them: the joining bar
const format = ".0%";

export const sample = [
 {"2025": 1.04, "group": "Product A", "2026 YTD": 0.91, "low": 0.91, "gap": 0.13},
 {"2025": 0.92, "group": "Product B", "2026 YTD": 0.9, "low": 0.9, "gap": 0.02},
 {"2025": 0.88, "group": "Product C", "2026 YTD": 0.89, "low": 0.88, "gap": 0.01},
 {"2025": 0.84, "group": "Product D", "2026 YTD": 0.83, "low": 0.83, "gap": 0.01},
];

export const basisLine = "2025 full year against Jan to Sep 2026, incurred claims with IBNR over earned premium, paid through Oct 2026; the 2026 figures are estimates. Sample values.";

export const notesText = `
- The joining bar is a stacked pair: an invisible base at the lower value, then the gap.
- Each label sits on the outside of its pair: for an item that moved up (Product C) the later label goes right.
- Label the two periods in words on the first row only; the rest carry just the values.
`;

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
    grid:  { left: 8, right: 100, top: 30, bottom: 34, containLabel: true },
    xAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) },
      name: "Incurred loss ratio (%)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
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
