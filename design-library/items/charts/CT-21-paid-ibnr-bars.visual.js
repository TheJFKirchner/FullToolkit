// CT-21 paid-ibnr-bars, copied from the design library. Edit freely.
// Use for a monthly measure whose recent months are not yet complete, such as incurred PMPM with IBNR; draws bars by incurred month with the paid amount solid and the estimated unreported amount as a dashed, lighter cap, the total above each bar and last year as a dashed line.
// data: period (text, one); paid (number, one); ibnr (number, one); prior (number, optional)
// recipe: One row per period (months); ibnr: empty for complete periods; prior: the same periods a year earlier
// from: james-themes
const file   = "sample";
const period = "period";
const paid   = "paid";
const ibnr   = "ibnr";
const prior  = "prior";     // null: no last-year line
const format = "$,";

export const sample = [
 {"period": "Oct 25", "paid": 480, "ibnr": null, "prior": 455},
 {"period": "Nov 25", "paid": 470, "ibnr": null, "prior": 445},
 {"period": "Dec 25", "paid": 505, "ibnr": null, "prior": 475},
 {"period": "Jan 26", "paid": 485, "ibnr": null, "prior": 460},
 {"period": "Feb 26", "paid": 490, "ibnr": null, "prior": 460},
 {"period": "Mar 26", "paid": 510, "ibnr": null, "prior": 480},
 {"period": "Apr 26", "paid": 493, "ibnr": 7, "prior": 470},
 {"period": "May 26", "paid": 490, "ibnr": 15, "prior": 475},
 {"period": "Jun 26", "paid": 489, "ibnr": 26, "prior": 485},
 {"period": "Jul 26", "paid": 464, "ibnr": 46, "prior": 480},
 {"period": "Aug 26", "paid": 426, "ibnr": 94, "prior": 490},
 {"period": "Sep 26", "paid": 315, "ibnr": 210, "prior": 495},
];

export const basisLine = "Incurred PMPM by month, paid through Oct 2026; IBNR from completion factors. Totals over a dashed cap include an estimate. Sample values.";

export const notesText = `
- Paid and IBNR are one stack; the IBNR series carries the kit's estimate style (\`var(--tint)\` fill, dashed \`var(--blue)\` border). Months with no IBNR are empty, so no cap is drawn.
- The total label sits on the paid bar for complete months and on the cap for incomplete ones (paid plus IBNR, worked out in the label: a \`total\` column would be better); the label colour says which.
- Bars start at zero. Twelve months is the useful span; for longer, use quarters.
`;

export default (rows, h) => ({
  legend: { top: 0, right: 120, data: ["Paid to date", "IBNR estimate"] },
  grid:   { left: 8, right: 120, top: 44, bottom: 34, containLabel: true },
  xAxis:  { type: "category", data: rows.map(r => r[period]), axisLabel: { interval: 0, fontSize: 13 },
    name: "Incurred month", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
  yAxis:  { type: "value", min: 0, axisLabel: { formatter: h.fmt(format) },
    name: "Incurred PMPM ($)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
  series: [
    { type: "bar", name: "Paid to date", stack: "inc", barWidth: "62%", itemStyle: { color: "var(--blue)" },
      label: { position: "top", fontSize: 13, fontWeight: 600, formatter: h.fmt(format) },
      data: rows.map(r => ({ value: r[paid], label: { show: r[ibnr] == null } })) },   // a complete month shows its total on the paid bar
    { type: "bar", name: "IBNR estimate", stack: "inc", itemStyle: { color: "var(--tint)", borderColor: "var(--blue)", borderWidth: 1.5, borderType: "dashed" },
      label: { show: true, position: "top", fontSize: 13, fontWeight: 600, color: "var(--blue)", formatter: p => h.format(rows[p.dataIndex][paid] + p.value, format) },   // an estimated month shows its total on the cap
      data: rows.map(r => r[ibnr]) },
    prior && { type: "line", name: h.title(prior), data: rows.map(r => r[prior]), showSymbol: false, z: 6,
      lineStyle: { width: 2, type: "dashed", color: "var(--muted)" }, itemStyle: { color: "var(--muted)" },
      endLabel: { show: true, color: "var(--muted)", fontSize: 13, lineHeight: 17, offset: [30, 0], formatter: p => "Same month\nlast year " + h.format(p.value, format) } },
  ].filter(Boolean),
});
