// CT-29 rate-buildup-bridge, copied from the design library. Edit freely.
// Use for walking a renewal from experience to the required premium and setting it against the current premium and the proposed rate action; draws a PMPM bridge through trend, plan changes, the credibility blend with manual, administration and margin, with the current and proposed premiums as reference lines.
// data: step (text, one); base (number, one); total (number, one); rise (number, optional); fall (number, optional); key (number, optional); current (figure, optional); required (figure, optional); proposed (figure, optional); proposed-change (figure, optional); required-change (figure, optional); axis-start (figure, optional)
// recipe: As a waterfall, one row per bar; total: the figures that start from the floor (experience, projected claims), empty on steps; each step's size in rise or fall (always positive), key the closing required premium (blue); base: 0 on totals and key, the running total before a rise, after a fall; proposed-change and required-change: each premium over the current one minus 1 (0.055); axis-start: where the value axis starts, else worked out
// from: design-library
const file            = "sample";
const step            = "step";
const base            = "base";              // the invisible lift under each bar
const total           = "total";
const rise            = "rise";              // null: no rises
const fall            = "fall";              // null: no falls
const key             = "key";               // null: no closing bar
const current         = "current_premium";   // a figure: a dashed line, named by its column; null draws none
const required        = "required";          // a figure: the required premium
const proposed        = "proposed";          // a figure: the proposed premium, the solid line (else the line sits at required); null: none
const proposed_change = "proposed_change";   // a figure: the proposed rate action, a fraction (0.055); null: none
const required_change = "required_change";   // a figure: the rate change required (0.07); null: none
const axis_start      = "axis_start";        // a figure: where the value axis starts; null: worked out from the bars
const format          = "$,";
const change_format   = "+.1%";

export const sample = [
 {"step": "Experience\nclaims", "base": 0, "total": 400, "rise": null, "fall": null, "key": null, "current_premium": 470, "required": 503, "proposed": 496, "proposed_change": 0.055, "required_change": 0.07, "axis_start": 300},
 {"step": "Trend\n8.0%", "base": 400, "total": null, "rise": 32, "fall": null, "key": null},
 {"step": "Plan\nchanges", "base": 426, "total": null, "rise": null, "fall": 6, "key": null},
 {"step": "Credibility\n70% / 30%", "base": 426, "total": null, "rise": 7, "fall": null, "key": null},
 {"step": "Projected\nclaims", "base": 0, "total": 433, "rise": null, "fall": null, "key": null},
 {"step": "Admin-\nistration", "base": 433, "total": null, "rise": 55, "fall": null, "key": null},
 {"step": "Margin", "base": 488, "total": null, "rise": 15, "fall": null, "key": null},
 {"step": "Required\npremium", "base": 0, "total": null, "rise": null, "fall": null, "key": 503},
];

export const basisLine = "2025 incurred claims, paid through Oct 2026, projected 18 months at 8.0% a year; 70% credibility on the group's own experience, 30% on the manual rate ($450). Proposed action +5.5% leaves a shortfall of $7 PMPM against required. Sample values.";

export const notesText = `
- A bridge: an invisible base lifts each step; totals (experience, projected claims) start from the axis floor in grey, the closing required premium in blue.
- The credibility step is the move from the group's projected experience to the blend with manual; state the weights in its row label and the manual rate in the basis.
- Current and required premiums are \`markLine\`s, labelled at the right, so the gap to required reads at once. The axis starts above zero; its title says so.
`;

export default (rows, h) => {
  const one = c => h.first(rows, c), cur = one(current), req = one(required), pro = one(proposed);
  const bar = (c, color, text, labelColor, extra) => c && ({ type: "bar", name: h.title(c), stack: "w", barWidth: "56%",
    itemStyle: { color }, data: rows.map(r => r[c]),
    label: { show: true, position: "top", color: labelColor, formatter: p => text + h.format(p.value, format) }, ...extra });
  const n = (r, c) => (c && r[c] != null ? r[c] : 0);
  const low = Math.min(...rows.map(r => (r[total] != null ? r[total] : r[key] != null ? r[key] : r[base])));
  const top = Math.max(...rows.map(r => n(r, total) + n(r, base) + n(r, rise) + n(r, fall) + n(r, key)));
  const given = one(axis_start), start = given != null ? given : Math.floor((low - (top - low)) / 10) * 10;   // the axis is cut below the steps
  const said = (c, v, ch) => h.title(c) + (one(ch) != null ? " " + h.format(one(ch), change_format) : "") + "  " + h.format(v, format);
  const lines = [
    cur == null ? null : { yAxis: cur, lineStyle: { color: "var(--muted)", type: "dashed", width: 1.5 },
      label: { position: "end", color: "var(--muted)", formatter: h.title(current) + " " + h.format(cur, format) } },
    (pro != null ? pro : req) == null ? null : { yAxis: pro != null ? pro : req, lineStyle: { color: "var(--navy)", type: "solid", width: 2 },
      label: { position: "end", color: "var(--navy)", fontWeight: 600, lineHeight: 18,
        formatter: [pro != null ? said(proposed, pro, proposed_change) : null, req != null ? said(required, req, required_change) : null].filter(Boolean).join("\n") } },
  ].filter(Boolean);
  return {
    grid:  { left: 8, right: 200, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[step]), axisLabel: { interval: 0, lineHeight: 18, fontSize: 14 } },
    yAxis: { type: "value", min: start, splitNumber: 6, axisLabel: { formatter: h.fmt(format) },
      name: "PMPM, renewal year ($); axis starts at " + h.format(start, format), nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: [
      { type: "bar", stack: "w", silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[base]) },
      bar(total, "var(--muted)", "", "var(--ink)", { markLine: { silent: true, symbol: "none", data: lines } }),
      bar(rise, "var(--chart-muted)", "+", "var(--ink)"),
      bar(fall, "var(--chart-muted)", "−", "var(--ink)"),
      bar(key, "var(--blue)", "", "var(--blue)"),
    ].filter(Boolean),
  };
};
