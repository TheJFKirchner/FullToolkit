// CT-04 line-fit, copied from the design library. Edit freely.
// data: period (text, one); actual (number, one); fitted (number, optional); estimate (number, optional); rate (figure, optional)
// recipe: fitted: a log-linear fit to the complete periods; actual: empty for incomplete periods; estimate: empty except the last complete period and the incomplete ones, so the dashed line joins the solid one; rate: the fit's rate a year as a fraction (0.06), the same on every row
const file        = "sample";
const period      = "period";
const actual      = "actual";
const fitted      = "fitted";       // null: no fitted line
const estimate    = null;     // null: no dashed estimate
const rate        = "rate";         // a figure: the fit's rate a year, shown on its label; null: the fitted value instead
const format      = "$,";
const rate_format = "+.1%";

export default (rows, h) => {
  const r1 = h.first(rows, rate);
  const end = (color, weight, dy, text) => ({ show: true, color, fontWeight: weight, offset: [0, dy], formatter: text });
  const joined = r => r[estimate] != null && r[actual] != null;   // the dashed line starts on the last solid point, without a second dot
  return {
    grid:  { left: 8, right: 120, top: 30, bottom: 8, containLabel: true },
    xAxis: { type: "category", boundaryGap: false,
      data: rows.map(r => (r[actual] == null ? { value: r[period], textStyle: { color: "var(--muted)" } } : r[period])), },   // incomplete periods muted
    yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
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
