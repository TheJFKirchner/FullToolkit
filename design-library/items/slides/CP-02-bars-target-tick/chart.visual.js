// CT-07 target-tick-bars, copied from the design library. Edit freely.
// data: label (text, one); value (number, one); target (number, one)
const file   = "sample";
const label  = "group";
const value  = "measure_a";
const target = "expected";
const format = ".0%";

export default (rows, h) => {
  const past = r => r[value] > r[target];   // blue marks the item to look at: here the bar past its tick (a miss); reverse it when higher is better
  return {
    grid:  { left: 8, right: 30, top: 24, bottom: 8, containLabel: true },
    xAxis: { type: "value", min: 0, show: false },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
    series: [
      { type: "bar", name: h.title(value), barWidth: "46%", itemStyle: { color: "var(--chart-muted)" },
        label: { show: true, position: "insideRight", formatter: h.fmt(format), color: "var(--navy)", fontWeight: 600 },
        data: rows.map(r => ({ value: r[value], itemStyle: { color: past(r) ? "var(--blue)" : "var(--chart-muted)" }, label: { color: past(r) ? "var(--paper)" : "var(--navy)" } })) },
      { type: "scatter", name: h.title(target), symbol: "rect", symbolSize: [4, 58], z: 5, itemStyle: { color: "var(--navy)" },
        label: { show: true, position: "top", distance: 3, color: "var(--muted)", formatter: p => h.title(target) + " " + h.format(p.value[0], format) },
        data: rows.map(r => [r[target], r[label]]) },
    ],
  };
};
