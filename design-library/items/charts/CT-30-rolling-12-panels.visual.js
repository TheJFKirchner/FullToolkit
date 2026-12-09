// CT-30 rolling-12-panels, copied from the design library. Edit freely.
// Use for showing the run rate of a cost and its trend without the noise of single months, such as rolling 12-month PMPM and rolling 12-month trend; draws two stacked panels on one month axis, the level above and the trend percent below against the pricing trend, the months not yet complete shaded and dashed.
// data: period (text, one); level (number, one); level-estimate (number, optional); trend (number, one); trend-estimate (number, optional); reference (figure, optional)
// recipe: period: one row per month; level: the 12 months ending each period; trend: its change on the 12 months a year earlier, in %; each -estimate column is empty except the last complete point and the points that include completed months
// from: design-library
const file           = "sample";
const period         = "period";
const level          = "level";
const level_estimate = "level_estimate";   // null: none; empty except the last complete point and the points that include completed months
const trend          = "trend";
const trend_estimate = "trend_estimate";   // null: none
const reference      = "pricing_trend";    // a figure: a dashed line in the trend panel, named by its column; null draws none
const level_format   = "$,";
const trend_format   = ".1%";
const axis_format    = ".0%";   // the trend panel's ticks

export const sample = [
 {"period": "Oct 24", "level": 476, "level_estimate": null, "trend": 0.062, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Nov 24", "level": 477, "level_estimate": null, "trend": 0.058, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Dec 24", "level": 480, "level_estimate": null, "trend": 0.061, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Jan 25", "level": 483, "level_estimate": null, "trend": 0.066, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Feb 25", "level": 486, "level_estimate": null, "trend": 0.067, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Mar 25", "level": 488, "level_estimate": null, "trend": 0.063, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Apr 25", "level": 490, "level_estimate": null, "trend": 0.059, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "May 25", "level": 492, "level_estimate": null, "trend": 0.062, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Jun 25", "level": 497, "level_estimate": null, "trend": 0.068, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Jul 25", "level": 500, "level_estimate": null, "trend": 0.069, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Aug 25", "level": 501, "level_estimate": null, "trend": 0.065, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Sep 25", "level": 503, "level_estimate": null, "trend": 0.062, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Oct 25", "level": 506, "level_estimate": null, "trend": 0.064, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Nov 25", "level": 510, "level_estimate": null, "trend": 0.07, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Dec 25", "level": 515, "level_estimate": null, "trend": 0.073, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Jan 26", "level": 516, "level_estimate": null, "trend": 0.068, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Feb 26", "level": 518, "level_estimate": null, "trend": 0.065, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Mar 26", "level": 521, "level_estimate": null, "trend": 0.068, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Apr 26", "level": 525, "level_estimate": null, "trend": 0.073, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "May 26", "level": 529, "level_estimate": null, "trend": 0.076, "trend_estimate": null, "pricing_trend": 0.07},
 {"period": "Jun 26", "level": 532, "level_estimate": 532, "trend": 0.072, "trend_estimate": 0.072, "pricing_trend": 0.07},
 {"period": "Jul 26", "level": null, "level_estimate": 533, "trend": null, "trend_estimate": 0.067, "pricing_trend": 0.07},
 {"period": "Aug 26", "level": null, "level_estimate": 537, "trend": null, "trend_estimate": 0.07, "pricing_trend": 0.07},
 {"period": "Sep 26", "level": null, "level_estimate": 542, "trend": null, "trend_estimate": 0.076, "pricing_trend": 0.07},
];

export const basisLine = "Allowed PMPM by incurred month, each point the 12 months ending that month, paid through Oct 2026; the last three points include months completed with factors (shaded, dashed). Sample values.";

export const notesText = `
- Level and trend are two panels on one category axis (two grids, the top one hiding its labels), never two value axes on one plot.
- Each line is two series: complete months solid, the points that include incomplete months dashed, under a \`markArea\` that says why.
- Rolling 12-month trend compares each 12-month window with the 12 months before it; it needs 24 months of history before the first point.
`;

export default (rows, h) => {
  const ref = h.first(rows, reference), periods = rows.map(r => r[period]);
  const from = rows.find(r => level_estimate && r[level_estimate] != null);   // the shaded months start at the last complete point
  const shade = from ? [[{ xAxis: from[period] }, { xAxis: periods[periods.length - 1] }]] : [];
  const head = (text, top) => ({ text, left: 8, top, textStyle: { fontSize: 14, fontWeight: 600, color: "var(--navy)" } });
  const line = (c, g, color, width, type, fmtSpec, extra) => c && ({ type: "line", name: h.title(c), xAxisIndex: g, yAxisIndex: g, data: rows.map(r => r[c]), showSymbol: false,
    lineStyle: { width, type, color }, itemStyle: { color }, ...extra });
  const tail = (color, spec) => ({ endLabel: { show: true, color, fontWeight: 700, fontSize: 14, formatter: p => h.format(p.value, spec) + " est." } });
  return {
    title: [head("Rolling twelve-month allowed PMPM ($)", 0), head("Rolling twelve-month PMPM trend on the twelve months before (%)", "50%")],
    grid:  [{ left: 60, right: 110, top: 28, height: "34%" }, { left: 60, right: 110, top: "58%", bottom: 30 }],
    xAxis: [{ gridIndex: 0, type: "category", boundaryGap: false, data: periods, axisLabel: { show: false } },
            { gridIndex: 1, type: "category", boundaryGap: false, data: periods, axisLabel: { interval: 2, fontSize: 13 } }],
    yAxis: [{ gridIndex: 0, type: "value", scale: true, splitNumber: 4, axisLabel: { formatter: h.fmt(level_format), fontSize: 13 } },
            { gridIndex: 1, type: "value", scale: true, splitNumber: 4, minInterval: 0.01, axisLabel: { formatter: h.fmt(axis_format), fontSize: 13 } }],
    series: [
      line(level, 0, "var(--blue)", 3.5, "solid", null, { markArea: { silent: true, itemStyle: { color: "var(--chart-muted)", opacity: 0.3 },
        label: { show: true, position: "insideBottom", formatter: "Incomplete:\ncompleted\nwith factors", color: "var(--muted)", fontSize: 12, lineHeight: 15 }, data: shade } }),
      line(level_estimate, 0, "var(--blue)", 3, "dashed", null, tail("var(--blue)", level_format)),
      line(trend, 1, "var(--navy)", 3, "solid", null, { markArea: { silent: true, itemStyle: { color: "var(--chart-muted)", opacity: 0.3 }, label: { show: false }, data: shade },
        markLine: ref == null ? undefined : { silent: true, symbol: "none", lineStyle: { color: "var(--muted)", type: "dashed", width: 1.5 },
          label: { position: "insideStartTop", color: "var(--muted)", formatter: h.title(reference) + " " + h.format(ref, trend_format) }, data: [{ yAxis: ref }] } }),
      line(trend_estimate, 1, "var(--navy)", 2.5, "dashed", null, tail("var(--navy)", "+" + trend_format)),
    ].filter(Boolean),
  };
};
