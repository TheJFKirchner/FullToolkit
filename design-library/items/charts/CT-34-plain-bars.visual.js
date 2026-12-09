// CT-34 plain-bars, copied from the design library. Edit freely.
// Use for the plainest comparison of one or more measures across groups or periods: vertical bars with value labels, one colour per measure, a legend naming them.
// data: label (text, one); value (number, one or more)
// from: design-library
const file   = "sample";
const label  = "group";
const value  = ["measure_a"];
const format = ",";

export const sample = [
 {"group": "Group A", "measure_a": 60},
 {"group": "Group B", "measure_a": 45},
 {"group": "Group C", "measure_a": 80},
 {"group": "Group D", "measure_a": 35},
 {"group": "Group E", "measure_a": 55},
];

export const notesText = `
- Each value column is one series of bars, coloured in the theme's series order; the legend names them by column.
- Labels and the axis use the format const: "$short", ".1%" ... (support/chart-scripts.md, section 3).
`;

export default (rows, h) => {
  /* Value labels sit across the top of each bar while they fit; with many bars or long labels they turn upright, so they never
     overlap at any width (3 to 30 bars). The axis leaves room above the tallest bar, so its label is never cut off. */
  const bars = rows.length * value.length;
  const longest = Math.max(1, ...value.flatMap(c => rows.map(r => String(h.format(r[c], format, c)).length)));
  const upright = bars * (longest * 7 + 10) > 400;
  return {
    legend: { top: 0, right: 0 },
    grid:   { left: 8, right: 24, top: 40, bottom: 8, containLabel: true },
    xAxis:  { type: "category", data: rows.map(r => r[label]) },
    yAxis:  { type: "value", boundaryGap: [0, upright ? "30%" : "12%"], axisLabel: { formatter: h.fmt(format, value[0]) } },
    series: value.map(c => ({
      type: "bar", name: h.title(c), barMaxWidth: 64,
      label: upright
        ? { show: true, position: "top", rotate: 90, align: "left", verticalAlign: "middle", distance: 4, fontSize: 11, formatter: h.fmt(format, c) }
        : { show: true, position: "top", formatter: h.fmt(format, c) },
      labelLayout: { hideOverlap: true },
      data: rows.map(r => r[c]),
    })),
  };
};
