// CT-12 year-overlay-lines, copied from the design library. Edit freely.
// Use for reading seasonality and the year-over-year gap at once, such as PMPM by incurred month for three years; draws one line per year across the calendar months, the current year in blue with its incomplete months dashed and the earlier years in greys.
// data: period (text, one); prior (number, one or more); current (number, one); estimate (number, optional)
// recipe: period: the periods of the year along the axis (calendar months, Jan to Dec), one row each; prior: one column per earlier year, most recent first; current: empty after the last reported period; estimate: empty except the last reported period and the completed periods after it
// from: design-library
const file     = "sample";
const period   = "period";
const prior    = ["2025", "2024"];   // earlier years, most recent first
const current  = "2026";
const estimate = "estimate";               // null: no dashed completed months
const format   = "$,";

export const sample = [
 {"2024": 440, "2025": 470, "2026": 505, "period": "Jan", "estimate": null},
 {"2024": 445, "2025": 475, "2026": 510, "period": "Feb", "estimate": null},
 {"2024": 470, "2025": 500, "2026": 535, "period": "Mar", "estimate": null},
 {"2024": 460, "2025": 490, "2026": 525, "period": "Apr", "estimate": null},
 {"2024": 470, "2025": 500, "2026": 535, "period": "May", "estimate": null},
 {"2024": 465, "2025": 495, "2026": 530, "period": "Jun", "estimate": 530},
 {"2024": 465, "2025": 495, "2026": null, "period": "Jul", "estimate": 530},
 {"2024": 475, "2025": 505, "2026": null, "period": "Aug", "estimate": 540},
 {"2024": 470, "2025": 500, "2026": null, "period": "Sep", "estimate": 535},
 {"2024": 485, "2025": 515, "2026": null, "period": "Oct", "estimate": null},
 {"2024": 485, "2025": 515, "2026": null, "period": "Nov", "estimate": null},
 {"2024": 510, "2025": 540, "2026": null, "period": "Dec", "estimate": null},
];

export const keyHtml = `
<div class="key"><span><i></i>2026 reported</span><span><i class="dash thin"></i>2026 completed with factors</span><span><i class="mid thin"></i>2025</span><span><i class="lite dot"></i>2024</span></div>
`;

export const basisLine = "Allowed PMPM by incurred month, paid through Oct 2026; Jul to Sep 2026 are completed with factors. Jan to Jun 2026 runs 7.2% above the same months of 2025. Sample values.";

export const notesText = `
- The current year is two series: reported months (solid) and the completed months (dashed) that start at the last reported month, so the line is unbroken.
- End labels replace a legend; the current year ends mid-axis, so its label is lifted with \`offset\`. Three years is the most that stays readable; older years go lighter and dotted so they separate in print.
- Hollow markers are circles filled \`var(--paper)\` with a coloured border (ECharts' own \`emptyCircle\` fills white, wrong in dark themes).
`;

export default (rows, h) => {
  const look = [{ color: "var(--muted)", width: 2.5 }, { color: "var(--chart-muted)", width: 2.5, type: "dotted" }];
  const end = (c, color, extra, after) => ({ show: true, color, formatter: p => h.title(c) + "  " + h.format(p.value, format) + (after || ""), ...extra });
  return {
    grid:  { left: 8, right: 130, top: 40, bottom: 34, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[period]),
      name: "Incurred month", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) },
      name: "Allowed PMPM ($)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: [
      ...prior.map((c, i) => { const s = look[Math.min(i, look.length - 1)];
        return { type: "line", name: h.title(c), data: rows.map(r => r[c]), showSymbol: false,
          lineStyle: { width: s.width, type: s.type || "solid", color: s.color }, itemStyle: { color: s.color }, endLabel: end(c, "var(--muted)") }; }).reverse(),
      { type: "line", name: h.title(current), data: rows.map(r => r[current]), symbolSize: 7, lineStyle: { width: 4, color: "var(--blue)" }, itemStyle: { color: "var(--blue)" } },
      estimate && { type: "line", name: h.title(estimate),
        data: rows.map(r => r[estimate] != null && r[current] != null ? { value: r[estimate], symbol: "none" } : r[estimate]),
        symbol: "circle", symbolSize: 8, lineStyle: { width: 3, type: "dashed", color: "var(--blue)" },
        itemStyle: { color: "var(--paper)", borderColor: "var(--blue)", borderWidth: 2 },
        endLabel: end(current, "var(--blue)", { fontWeight: 600, offset: [4, -14] }, " est.") },
    ].filter(Boolean),
  };
};
