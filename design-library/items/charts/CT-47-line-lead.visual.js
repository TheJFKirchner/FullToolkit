// CT-47 line-lead, copied from the design library. Edit freely.
// Use for one or more lines over periods with the line that matters in blue and the rest grey, each named at its end; an optional dashed marker where something happened. One line gets a label on every point.
// data: label (text, one); value (number, one or more); event (figure, optional)
// recipe: value: the line that matters first; event: the period label where the marker stands, the same on every row
// from: design-library
const file   = "sample";
const label  = "group";
const value  = ["guided_setup", "old_checklist"];   // the first line in blue, the rest grey; one line gets a label on every point
const event  = "launch";                      // a figure: the label where a dashed marker stands, named by its column; null: none
const format = ".0%";

export const sample = [
 {"group": "Period 1", "guided_setup": 0.05, "old_checklist": 0.05, "launch": "Period 3"},
 {"group": "Period 2", "guided_setup": 0.05, "old_checklist": 0.05, "launch": "Period 3"},
 {"group": "Period 3", "guided_setup": 0.04, "old_checklist": 0.05, "launch": "Period 3"},
 {"group": "Period 4", "guided_setup": 0.03, "old_checklist": 0.05, "launch": "Period 3"},
 {"group": "Period 5", "guided_setup": 0.03, "old_checklist": 0.05, "launch": "Period 3"},
 {"group": "Period 6", "guided_setup": 0.03, "old_checklist": 0.05, "launch": "Period 3"},
];

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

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
      lineStyle: { width: i === 0 ? 5 : 3 },
      label: { show: solo, position: "top", color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: h.fmt(format) },
      endLabel: { show: !solo, color: i === 0 ? "var(--blue)" : "var(--muted)", formatter: p => h.title(c) + "  " + h.format(p.value, format) },
      markLine: i === 0 && at != null ? { symbol: "none", silent: true,
        lineStyle: { color: "var(--muted)", type: "dashed", width: 1.5 },
        label: { formatter: h.title(event), color: "var(--muted)" }, data: [{ xAxis: at }] } : undefined,
    })),
  };
};
