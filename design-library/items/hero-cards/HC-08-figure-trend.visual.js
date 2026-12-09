// HC-08 figure-trend, copied from the design library. Edit freely.
// Use for a figure with its change on last year and a small this-year-against-last-year line under it in the same card; best used on a dashboard when the latest month's PMPM or utilisation needs its path shown, not just its level.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); basis (text, optional); point (text, one); line-now (number, one); line-before (number, one); unit (text, optional)
// recipe: One card per measure, its first row carrying the card's columns; point, line-now, line-before: one row per point of the card's small chart (this year, last year); unit: the card's number format for its chart ("$,")
// frames: any
// from: james-themes
const file = "sample";
const label = "measure";
const value = "figure";
const change = "change";
const compare = "compare"; // the words after the change, in plain text; null: none
const status = "status";
const basis = "basis";
const point = "step";
const line_now = "now";
const line_before = "before";
const unit = "unit"; // each card's own number format for its chart ("$,"); null: line_now_format
const line_now_format = ",";

export const css = `
.fit > [data-visual] { flex: 1; min-height: 0; display: flex; }
.visual-out { flex: 1; display: flex; }
.lib-cards { flex: 1; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.lib-card { display: flex; flex-direction: column; }
.lib-card .chart { flex: 1; min-height: 170px; margin-top: 10px; }
.cardbasis { margin-top: 6px; padding-top: 10px; border-top: 1px solid var(--rule); }
`;

export const sample = [
 {"measure": "Allowed PMPM, June", "figure": "$418", "change": "▲ $24 (6.1%)", "compare": "on June last year · lower is better", "status": "bad", "basis": "Incurred by month, paid through Sep, completed · all products", "unit": "$,", "step": "Jan", "now": 398, "before": 376},
 {"measure": "Allowed PMPM, June", "step": "Feb", "now": 402, "before": 380},
 {"measure": "Allowed PMPM, June", "step": "Mar", "now": 405, "before": 383},
 {"measure": "Allowed PMPM, June", "step": "Apr", "now": 409, "before": 386},
 {"measure": "Allowed PMPM, June", "step": "May", "now": 414, "before": 390},
 {"measure": "Allowed PMPM, June", "step": "Jun", "now": 418, "before": 394},
 {"measure": "Inpatient admissions per 1,000, June", "figure": "61", "change": "▼ 3 (4.7%)", "compare": "on June last year · lower is better", "status": "good", "basis": "Incurred by month, annualised per 1,000 members, paid through Sep", "unit": ",", "step": "Jan", "now": 66, "before": 63},
 {"measure": "Inpatient admissions per 1,000, June", "step": "Feb", "now": 65, "before": 64},
 {"measure": "Inpatient admissions per 1,000, June", "step": "Mar", "now": 64, "before": 64},
 {"measure": "Inpatient admissions per 1,000, June", "step": "Apr", "now": 63, "before": 65},
 {"measure": "Inpatient admissions per 1,000, June", "step": "May", "now": 62, "before": 64},
 {"measure": "Inpatient admissions per 1,000, June", "step": "Jun", "now": 61, "before": 64},
];

export const basisLine = "Sample values";

export default (rows, h) => {
  /* each card's small this-year-against-last-year chart, drawn by ECharts inside the card (h.chart) */
  const chart = (g, spec) => h.chart({
    grid: { left: 4, right: 96, top: 10, bottom: 4, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: g.map(p => p[point]), axisLabel: { fontSize: 12 } },
    yAxis: { type: "value", scale: true, splitNumber: 3, axisLabel: { fontSize: 12, formatter: h.fmt(spec) } },
    series: [
      { type: "line", name: "Last year", data: g.map(p => p[line_before]), showSymbol: false, itemStyle: { color: "var(--chart-muted)" }, lineStyle: { type: "dashed", width: 2 },
        endLabel: { show: true, color: "var(--muted)", fontSize: 12, formatter: p => "Last year " + h.format(p.value, spec) } },
      { type: "line", name: "This year", data: g.map(p => p[line_now]), showSymbol: false, itemStyle: { color: "var(--blue)" }, lineStyle: { width: 3 },
        endLabel: { show: true, color: "var(--blue)", fontSize: 12, fontWeight: 600, formatter: p => "This year " + h.format(p.value, spec) } },
    ],
  });
  return h.html`
<div class="lib-cards">${h.unique(rows, label).map(l => { const g = rows.filter(p => p[label] === l), r = g[0]; return h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${l}</div>
<div class="lib-card-figure">${r[value]}</div>
<div class="lib-card-note"><span class="lib-card-delta ${r[status]}">${r[change]}</span> ${compare ? r[compare] : ""}</div>
${chart(g, unit && r[unit] ? r[unit] : line_now_format)}
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`; })}
</div>`;
};
