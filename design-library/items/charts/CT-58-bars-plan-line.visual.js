// CT-58 bars-plan-line, copied from the design library. Edit freely.
// Use for one measure by period against a plan or reference: grey bars with value labels and a dashed blue line for the plan, a legend naming both.
// data: label (text, one); value (number, one); plan (number, one)
// from: design-library
const file   = "sample";
const label  = "group";
const value  = "measure";
const plan   = "plan";
const format = ".1%";

export const sample = [
 {"group": "Jan", "measure": 0.045, "plan": 0.035},
 {"group": "Feb", "measure": 0.05, "plan": 0.035},
 {"group": "Mar", "measure": 0.065, "plan": 0.035},
 {"group": "Apr", "measure": 0.07, "plan": 0.035},
 {"group": "May", "measure": 0.075, "plan": 0.035},
 {"group": "Jun", "measure": 0.065, "plan": 0.035},
];

export const notesText = `
- Bars are the measure, the dashed line is the plan; both read the same format const.
`;

export default (rows, h) => {
  /* Value labels sit across the top of each bar while they fit; with many bars or long labels they turn upright, so they never
     overlap at any width (3 to 30 bars). The axis leaves room above the tallest bar, so its label is never cut off. */
  const longest = Math.max(1, ...rows.map(r => String(h.format(r[value], format)).length));
  const upright = rows.length * (longest * 7 + 10) > 400;
  return {
    legend: { top: 0, right: 0 },
    grid:   { left: 8, right: 24, top: 40, bottom: 8, containLabel: true },
    xAxis:  { type: "category", data: rows.map(r => r[label]) },
    yAxis:  { type: "value", boundaryGap: [0, upright ? "30%" : "12%"], axisLabel: { formatter: h.fmt(format) } },
    series: [
      { type: "bar", name: h.title(value), barMaxWidth: 64, itemStyle: { color: "var(--chart-muted)" },
        label: upright
          ? { show: true, position: "top", rotate: 90, align: "left", verticalAlign: "middle", distance: 4, fontSize: 11, formatter: h.fmt(format) }
          : { show: true, position: "top", formatter: h.fmt(format) },
        labelLayout: { hideOverlap: true }, data: rows.map(r => r[value]) },
      { type: "line", name: h.title(plan), symbol: "none", lineStyle: { type: "dashed", width: 2 },
        itemStyle: { color: "var(--blue)" }, data: rows.map(r => r[plan]) },
    ],
  };
};
