// CT-47 line-lead, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more); event (figure, optional)
// recipe: value: the line that matters first; event: the period label where the marker stands, the same on every row
const file   = "sample";
const label  = "group";
const value  = ["current", "prior"];             // the first line in blue, the rest grey; one line gets a label on every point
const event  = null;                          // a figure: the label where a dashed marker stands, named by its column; null: none
const format = "${v}K";

export const sample = [
 {"group": "Jan", "current": 44, "prior": 40},
 {"group": "Feb", "current": 47, "prior": 42},
 {"group": "Mar", "current": 52, "prior": 45},
 {"group": "Apr", "current": 55, "prior": 44},
 {"group": "May", "current": 58, "prior": 47},
 {"group": "Jun", "current": 62, "prior": 48},
];

export default (rows, h) => {
  const at = h.first(rows, event), solo = value.length === 1;
  return {
    grid:  { left: 8, right: solo ? 40 : 150, top: 30, bottom: 8, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[label]) },
    yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
    series: value.map((c, i) => ({
      type: "line", name: h.title(c), data: rows.map(r => r[c]),
      showSymbol: solo, symbolSize: 9,
      itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" },
      lineStyle: { width: i === 0 ? 4 : 2, type: i === 0 ? "solid" : "dashed" },
      label: { show: solo, position: "top", color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: h.fmt(format) },
      endLabel: { show: !solo, color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: p => h.title(c) + "  " + h.format(p.value, format) },
      markLine: i === 0 && at != null ? { symbol: "none", silent: true,
        lineStyle: { color: "var(--muted)", type: "dashed", width: 1.5 },
        label: { formatter: h.title(event), color: "var(--muted)" }, data: [{ xAxis: at }] } : undefined,
    })),
  };
};
