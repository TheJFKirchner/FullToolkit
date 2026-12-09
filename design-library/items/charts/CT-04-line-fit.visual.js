// CT-04 line-fit, copied from the design library. Edit freely.
// Use for showing a steady rate of change, or how closely actuals follow a fitted or expected path, such as quarterly PMPM against a fitted annual trend; draws the actual line in blue, the latest period dashed as an estimate, and a dashed grey fitted line, both ends labelled.
// data: period (text, one); actual (number, one); fitted (number, optional); estimate (number, optional); rate (figure, optional)
// recipe: fitted: a log-linear fit to the complete periods; actual: empty for incomplete periods; estimate: empty except the last complete period and the incomplete ones, so the dashed line joins the solid one; rate: the fit's rate a year as a fraction (0.06), the same on every row
// from: presentation
const file        = "sample";
const period      = "period";
const actual      = "actual";
const fitted      = "fitted";       // null: no fitted line
const estimate    = "estimate";     // null: no dashed estimate
const rate        = "rate";         // a figure: the fit's rate a year, shown on its label; null: the fitted value instead
const format      = "$,";
const rate_format = "+.1%";

export const sample = [
 {"period": "Q4 24", "actual": 725, "fitted": 722, "estimate": null, "rate": 0.06},
 {"period": "Q1 25", "actual": 730, "fitted": 733, "estimate": null, "rate": 0.06},
 {"period": "Q2 25", "actual": 750, "fitted": 743, "estimate": null, "rate": 0.06},
 {"period": "Q3 25", "actual": 750, "fitted": 754, "estimate": null, "rate": 0.06},
 {"period": "Q4 25", "actual": 765, "fitted": 765, "estimate": null, "rate": 0.06},
 {"period": "Q1 26", "actual": 780, "fitted": 777, "estimate": null, "rate": 0.06},
 {"period": "Q2 26", "actual": 785, "fitted": 788, "estimate": 785, "rate": 0.06},
 {"period": "Q3 26 est.", "actual": null, "fitted": 800, "estimate": 805, "rate": 0.06},
];

export const basisLine = "Allowed PMPM by incurred quarter, paid through Oct 2026; Q3 26 is completed with factors (dashed). The fitted line is a log-linear fit to the complete quarters. Sample values.";

export const notesText = `
- Two lines that end close together: offset one end label up and the other down.
- The latest, incomplete period is a second series starting at the last complete point, dashed, so the line stays unbroken.
- A truncated value axis is fine for lines; with \`min\` and \`max\`, set \`interval\` too.
`;

export default (rows, h) => {
  const r1 = h.first(rows, rate);
  const end = (color, weight, dy, text) => ({ show: true, color, fontWeight: weight, offset: [0, dy], formatter: text });
  const joined = r => r[estimate] != null && r[actual] != null;   // the dashed line starts on the last solid point, without a second dot
  return {
    grid:  { left: 8, right: 150, top: 40, bottom: 34, containLabel: true },
    xAxis: { type: "category", boundaryGap: false,
      data: rows.map(r => (r[actual] == null ? { value: r[period], textStyle: { color: "var(--muted)" } } : r[period])),   // incomplete periods muted
      name: "Incurred quarter", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) },
      name: "Allowed PMPM ($)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: [
      fitted && { type: "line", name: h.title(fitted), data: rows.map(r => r[fitted]), showSymbol: false,
        itemStyle: { color: "var(--muted)" }, lineStyle: { type: "dashed", width: 2, color: "var(--muted)" },
        endLabel: end("var(--muted)", 400, 16, p => h.title(fitted) + " " + (r1 == null ? h.format(p.value, format) : h.format(r1, rate_format) + " a year")) },
      { type: "line", name: h.title(actual), data: rows.map(r => r[actual]), symbolSize: 7,
        itemStyle: { color: "var(--blue)" }, lineStyle: { width: 4, color: "var(--blue)" } },
      estimate && { type: "line", name: h.title(actual) + " estimate", data: rows.map(r => joined(r) ? { value: r[estimate], symbol: "none" } : r[estimate]), symbolSize: 8,
        itemStyle: { color: "var(--paper)", borderColor: "var(--blue)", borderWidth: 2 }, lineStyle: { width: 3, type: "dashed", color: "var(--blue)" },
        endLabel: end("var(--blue)", 600, -12, p => h.title(actual) + " " + h.format(p.value, format) + " est.") },
    ].filter(Boolean),
  };
};
