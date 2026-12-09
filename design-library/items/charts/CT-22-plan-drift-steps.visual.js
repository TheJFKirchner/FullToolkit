// CT-22 plan-drift-steps, copied from the design library. Edit freely.
// Use for showing when a gap to budget started to open and how large it has grown; draws bars for each period's amount over or under budget, shaded by direction, with the running total as a dark step line, dashed where it includes an estimate, and its year-to-date figure and percent of budget labelled at the end.
// data: period (text, one); variance (number, one); running (number, one); estimate (number, optional); share (figure, optional)
// recipe: One row per period (months), amounts in $K; variance: each period against budget; running: its cumulative sum, empty for the estimated period; estimate: empty except the last complete period and the estimated one; share: the year to date over the year-to-date budget, a fraction (0.031)
// from: james-themes
const file         = "sample";
const period       = "period";
const variance     = "variance";
const running      = "running";
const estimate     = "estimate";    // null: no dashed estimate
const share        = "share";       // a figure: the year to date as a share of budget (0.031), on the end label; null: none
const format       = "+,";          // the bars' labels, in $K
const axis_format  = ",";
const share_format = "+.1%";

export const sample = [
 {"period": "Jan", "variance": -120, "running": -120, "estimate": null, "share": 0.031},
 {"period": "Feb", "variance": -60, "running": -180, "estimate": null},
 {"period": "Mar", "variance": 80, "running": -100, "estimate": null},
 {"period": "Apr", "variance": 40, "running": -60, "estimate": null},
 {"period": "May", "variance": 160, "running": 100, "estimate": null},
 {"period": "Jun", "variance": 220, "running": 320, "estimate": null},
 {"period": "Jul", "variance": 180, "running": 500, "estimate": null},
 {"period": "Aug", "variance": 260, "running": 760, "estimate": 760},
 {"period": "Sep est.", "variance": 300, "running": null, "estimate": 1060},
];

export const basisLine = "Incurred claims against a budget of $3,800K a month, paid through Oct 2026; September is an estimate, so its bar and the last step are dashed. Over budget in the warning shade, under in the favourable shade. Sample values.";

export const notesText = `
- The running total is a column (the sum of the monthly bars); \`step: "middle"\` makes each month a flat tread. The step into an estimated month is a second, dashed series starting at the last complete month.
- Monthly bars are muted (\`opacity\` 0.45) so the dark running line leads; their signed labels sit on a separate invisible scatter, because a bar's opacity fades its own label.
- For a measure where over is good, swap \`var(--bad)\` and \`var(--good)\`.
`;

export default (rows, h) => {
  const est = r => r[running] == null;   // the estimated period has no running total of its own
  const sh = h.first(rows, share), last = rows[rows.length - 1], when = String(last[period]).replace(/\s*est\.?$/, "");
  return {
    grid:  { left: 8, right: 150, top: 40, bottom: 34, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => (est(r) ? { value: r[period], textStyle: { color: "var(--muted)" } } : r[period])), axisLabel: { interval: 0 },
      name: "Incurred month, 2026", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "value", axisLabel: { formatter: h.fmt(axis_format) },
      name: "Claims over (+) or under (−) budget ($K)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: [
      { type: "bar", name: h.title(variance), barWidth: "55%",
        data: rows.map(r => ({ value: r[variance], itemStyle: est(r) ? { color: "var(--tint)", borderColor: "var(--bad)", borderWidth: 1.5, borderType: "dashed" }
          : { color: r[variance] > 0 ? "var(--bad)" : "var(--good)", opacity: 0.45 } })) },
      { type: "scatter", name: "_labels", symbolSize: 1, silent: true, itemStyle: { color: "transparent" },   // signed labels, apart from the bars so their fade does not touch them
        label: { show: true, fontSize: 13, fontWeight: 600, color: "var(--ink)", distance: 4 },
        data: rows.map(r => ({ value: [r[period], r[variance]], label: { position: r[variance] >= 0 ? "top" : "bottom",
          formatter: h.format(r[variance], format) + (est(r) ? " est." : "") } })) },
      { type: "line", name: "Running total", step: "middle", symbol: "none", z: 5, data: rows.map(r => r[running]),
        lineStyle: { width: 3.5, color: "var(--navy)" }, itemStyle: { color: "var(--navy)" },
        markLine: { silent: true, symbol: "none", lineStyle: { color: "var(--navy)", width: 1.5, type: "solid" },
          label: { show: true, position: "insideStartTop", formatter: "Budget", color: "var(--muted)" }, data: [{ yAxis: 0 }] } },
      estimate && { type: "line", name: "Running total, with estimate", step: "middle", symbol: "none", showAllSymbol: true, z: 5,
        data: rows.map(r => r[estimate] == null ? null : est(r) ? { value: r[estimate], symbol: "rect", symbolSize: 11 } : r[estimate]),
        lineStyle: { width: 3, type: "dashed", color: "var(--navy)" }, itemStyle: { color: "var(--navy)" },
        endLabel: { show: true, color: "var(--navy)", fontWeight: 700, fontSize: 14, lineHeight: 19, offset: [6, 0],
          formatter: p => h.format(p.value, "+$,") + "K year to date" + (sh == null ? "" : "\n" + h.format(sh, share_format) + " of budget") + (est(last) ? "\nincl. " + when + " estimate" : "") } },
    ].filter(Boolean),
  };
};
