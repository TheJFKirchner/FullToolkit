// CT-23 variance-split, copied from the design library. Edit freely.
// Use for showing which groups are over or under plan and by how much, in dollars and as a percent of plan; draws horizontal bars around a zero line, over in the warning colour extending right, under in the favourable colour extending left, sorted, with the total as a last row.
// data: label (text, one); variance (number, one); share (number, optional)
// recipe: Sort by variance, the total as the last row; share: each variance over that group's plan, a fraction (0.053)
// from: james-themes
const file         = "sample";
const label        = "group";
const variance     = "variance";
const share        = "share";      // the variance as a share of the group's plan (0.053), after the amount; null: the amount alone
const format       = "+$short";
const share_format = "+.1%";

export const sample = [
 {"group": "Region North", "variance": 420000, "share": 0.053},
 {"group": "Region South", "variance": 180000, "share": 0.03},
 {"group": "Region Central", "variance": 60000, "share": 0.015},
 {"group": "Region Mountain", "variance": -30000, "share": -0.015},
 {"group": "Region East", "variance": -90000, "share": -0.018},
 {"group": "Region West", "variance": -240000, "share": -0.04},
 {"group": "All regions", "variance": 300000, "share": 0.01},
];

export const basisLine = "Incurred claims with IBNR against plan, paid through Oct 2026; percent is of each region's plan ($31M in total). Over plan is unfavourable. Sample values.";

export const notesText = `
- Set \`axisLine.onZero: false\` on the category axis so the names stay at the left edge, clear of the bars going left; the zero line is a \`markLine\`.
- Each bar is a data object with its own colour and label side (over plan right in the warning shade, under plan left in the favourable one); the signed label carries the direction in print.
- Sort by value, largest over plan at the top; keep the total as the last row in a neutral dark colour.
`;

export default (rows, h) => {
  const last = rows.length - 1;   // the total comes last
  const reach = f => v => f(Math.abs(v.min), Math.abs(v.max));
  return {
    grid:  { left: 8, right: 130, top: 30, bottom: 34, containLabel: true },
    xAxis: { type: "value", min: v => -reach(Math.max)(v), max: reach(Math.max), axisLabel: { formatter: h.fmt(format.replace("+", "")) },
      name: "Claims against plan, Jan to Sep 2026", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "category", inverse: true, axisLine: { onZero: false, show: false }, axisLabel: { fontSize: 15 },
      data: rows.map((r, i) => i === last ? { value: r[label], textStyle: { fontWeight: 700, color: "var(--navy)" } } : r[label]) },
    series: [{
      type: "bar", name: h.title(variance), barWidth: 24, label: { show: true, fontSize: 15, fontWeight: 600 },
      data: rows.map((r, i) => ({ value: r[variance],
        itemStyle: { color: i === last ? "var(--navy)" : r[variance] > 0 ? "var(--bad)" : "var(--good)" },
        label: { position: r[variance] >= 0 ? "right" : "left", ...(i === last ? { color: "var(--navy)", fontWeight: 700 } : {}),
          formatter: h.format(r[variance], format) + (share && r[share] != null ? "  " + h.format(r[share], share_format) + (i === last ? " net" : "") : "") } })),
      markLine: { silent: true, symbol: "none", label: { show: true, position: "start", formatter: "Plan", color: "var(--muted)" },
        lineStyle: { color: "var(--navy)", width: 2, type: "solid" }, data: [{ xAxis: 0 }] },
    }],
  };
};
