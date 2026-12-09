// CT-31 tornado-fan, copied from the design library. Edit freely.
// Use for showing how uncertain a projection is and which assumptions move it most, such as projected PMPM for next year; draws a sensitivity tornado of each assumption's effect on the central estimate beside a fan of the projection with 50% and 90% ranges around the dashed central line.
// data: assumption (text, one); low (number, one); high (number, one); period (text, one); fan-base (number, one); fan-outer (number, one); fan-inner (number, one); actual (number, one); projected (number, one)
// recipe: Two tables side by side: assumption, low, high (the change when one assumption moves, widest first); period (one row per period, actual then projected) and the fan, a stack from fan-base (the 90% low): fan-outer is 90% low to 50% low (drawn below and above the inner band), fan-inner the 50% band; all fan columns empty before the projection starts
// from: design-library
const file       = "sample";
const assumption = "assumption";
const low        = "low";
const high       = "high";
const period     = "period";
const fan_base   = "fan_base";
const fan_outer  = "90% range";   // named for the range it shows: its end label
const fan_inner  = "50% range";
const actual     = "actual";
const projected  = "central";
const format     = "+$,";
const fan_format = "$,";
const axis_format = ",";   // the tornado's ticks

export const sample = [
 {"assumption": "Trend ±1 pt", "low": -6, "high": 6, "period": null, "fan_base": null, "90% range": null, "50% range": null, "actual": null, "central": null},
 {"assumption": "Large claims ±$1M", "low": -5, "high": 7, "period": null, "fan_base": null, "90% range": null, "50% range": null, "actual": null, "central": null},
 {"assumption": "Completion ±2%", "low": -4, "high": 4, "period": null, "fan_base": null, "90% range": null, "50% range": null, "actual": null, "central": null},
 {"assumption": "Membership mix", "low": -2, "high": 3, "period": null, "fan_base": null, "90% range": null, "50% range": null, "actual": null, "central": null},
 {"assumption": "Pharmacy rebates", "low": -3, "high": 2, "period": null, "fan_base": null, "90% range": null, "50% range": null, "actual": null, "central": null},
 {"assumption": null, "low": null, "high": null, "period": "Q3 25", "fan_base": null, "90% range": null, "50% range": null, "actual": 505, "central": null},
 {"assumption": null, "low": null, "high": null, "period": "Q4 25", "fan_base": null, "90% range": null, "50% range": null, "actual": 512, "central": null},
 {"assumption": null, "low": null, "high": null, "period": "Q1 26", "fan_base": null, "90% range": null, "50% range": null, "actual": 518, "central": null},
 {"assumption": null, "low": null, "high": null, "period": "Q2 26", "fan_base": null, "90% range": null, "50% range": null, "actual": 522, "central": null},
 {"assumption": null, "low": null, "high": null, "period": "Q3 26", "fan_base": 528, "90% range": 0, "50% range": 0, "actual": 528, "central": 528},
 {"assumption": null, "low": null, "high": null, "period": "Q4 26", "fan_base": 528, "90% range": 4, "50% range": 6, "actual": null, "central": 535},
 {"assumption": null, "low": null, "high": null, "period": "Q1 27", "fan_base": 530, "90% range": 7, "50% range": 10, "actual": null, "central": 542},
 {"assumption": null, "low": null, "high": null, "period": "Q2 27", "fan_base": 532, "90% range": 9, "50% range": 14, "actual": null, "central": 548},
 {"assumption": null, "low": null, "high": null, "period": "Q3 27", "fan_base": 534, "90% range": 12, "50% range": 16, "actual": null, "central": 554},
 {"assumption": null, "low": null, "high": null, "period": "Q4 27", "fan_base": 536, "90% range": 14, "50% range": 20, "actual": null, "central": 560},
];

export const basisLine = "Allowed PMPM by incurred quarter, actual through Q3 26 (paid through Oct 2026 with IBNR), projected to Q4 27. Tornado bars are the change in Q4 27 PMPM from moving one assumption to its low or high value, the others held; the fan bands are the 50% (blue) and 90% (grey) ranges. Sample values.";

export const notesText = `
- Two grids side by side: the tornado on a value x axis centred on zero (one row per assumption, widest first, low and high as one stack each side), the fan on the time axis. The rows hold both tables: tornado rows leave the period columns empty, period rows leave the assumption columns empty.
- The fan is a stack of transparent-line areas: an invisible base at the 90% low, then 90%-to-50%, the 50% band, and 50%-to-90% (the outer column drawn twice); the projected line is dashed because it is a projection. The fan bands are \`silent\` so the chart stays within the run check's four-series reading limit.
- Keep the tornado to five or six assumptions, and state in the basis what low and high mean.
`;

export default (rows, h) => {
  const tor = rows.filter(r => r[assumption] != null), fan = rows.filter(r => r[period] != null);   // two tables in one: the tornado rows, then the period rows
  const at = { xAxisIndex: 1, yAxisIndex: 1 };
  const head = (text, left) => ({ text, left, top: 0, textStyle: { fontSize: 14, fontWeight: 600, color: "var(--navy)" } });
  const side = (c, color, position) => ({ type: "bar", name: h.title(c), xAxisIndex: 0, yAxisIndex: 0, stack: "t", barWidth: "56%", itemStyle: { color },
    label: { show: true, position, fontSize: 13, color: "var(--ink)", formatter: h.fmt(format) }, data: tor.map(r => r[c]) });
  const band = (c, color, opacity, extra) => ({ type: "line", name: h.title(c), ...at, stack: "fan", showSymbol: false, data: fan.map(r => r[c]),
    lineStyle: { opacity: 0 }, areaStyle: { color, opacity }, itemStyle: { color }, ...extra });
  const end = fan[fan.length - 1] || {}, lo90 = end[fan_base], hi90 = lo90 + 2 * end[fan_outer] + end[fan_inner];   // the band's ends at the last period
  return {
    title: [head("Effect of each assumption on the " + h.title(projected).toLowerCase() + " " + h.format(end[projected], fan_format) + " ($)", 8), head("Projected allowed PMPM, with ranges ($)", "50%")],
    grid:  [{ left: 8, width: "40%", top: 34, bottom: 30, containLabel: true }, { left: "52%", right: 120, top: 34, bottom: 30, containLabel: true }],
    xAxis: [{ gridIndex: 0, type: "value", min: v => -Math.max(Math.abs(v.min), Math.abs(v.max)) * 1.4, max: v => Math.max(Math.abs(v.min), Math.abs(v.max)) * 1.4, axisLabel: { formatter: h.fmt(axis_format), fontSize: 13 } },
            { gridIndex: 1, type: "category", boundaryGap: false, data: fan.map(r => r[period]), axisLabel: { interval: 1, fontSize: 13 } }],
    yAxis: [{ gridIndex: 0, type: "category", inverse: true, axisLine: { onZero: false }, data: tor.map(r => r[assumption]), axisLabel: { fontSize: 14 } },
            { gridIndex: 1, type: "value", scale: true, axisLabel: { formatter: h.fmt(fan_format), fontSize: 13 } }],
    series: [
      side(low, "var(--chart-muted)", "left"),
      { ...side(high, "var(--blue)", "right"), markLine: { silent: true, symbol: "none", lineStyle: { color: "var(--navy)", width: 1.5, type: "solid" }, label: { show: false }, data: [{ xAxis: 0 }] } },
      { type: "line", name: "_base", ...at, stack: "fan", silent: true, showSymbol: false, data: fan.map(r => r[fan_base]), lineStyle: { opacity: 0 }, itemStyle: { opacity: 0 } },
      band(fan_outer, "var(--chart-muted)", 0.45),
      band(fan_inner, "var(--blue)", 0.25),
      band(fan_outer, "var(--chart-muted)", 0.45, { endLabel: { show: true, color: "var(--muted)", fontSize: 13, lineHeight: 16, offset: [4, -6], formatter: h.title(fan_outer) + "\n" + h.format(lo90, fan_format) + " to " + h.format(hi90, fan_format) } }),
      { type: "line", name: h.title(actual), ...at, data: fan.map(r => r[actual]), symbolSize: 6, lineStyle: { width: 3, color: "var(--navy)" }, itemStyle: { color: "var(--navy)" } },
      { type: "line", name: h.title(projected), ...at, data: fan.map(r => r[projected]), showSymbol: false, lineStyle: { width: 3, type: "dashed", color: "var(--blue)" }, itemStyle: { color: "var(--blue)" },
        endLabel: { show: true, color: "var(--blue)", fontWeight: 700, fontSize: 14, offset: [4, 18], formatter: p => h.title(projected) + " " + h.format(p.value, fan_format) } },
    ],
  };
};
