// CT-06 waterfall, copied from the design library. Edit freely.
// Use for bridging from a starting figure to an ending figure by cause, or showing which driver accounts for most of a change, such as prior to current PMPM by trend component; draws a vertical bridge with the totals dark grey, the step that matters in blue and the other steps light grey.
// data: step (text, one); base (number, one); total (number, one); rise (number, optional); fall (number, optional); key (number, optional); axis-start (figure, optional)
// recipe: One row per bar; total: the opening and closing figures, empty on steps; each step's size goes in rise or fall (always positive; the label adds + or −), or in key for the one step to stand out (a rise); base: 0 on totals, the running total before a rise, after a fall; axis-start: where the value axis starts (a round figure below the lowest step), else worked out
// from: presentation
const file       = "sample";
const step       = "step";
const base       = "base";         // the invisible lift under each bar
const total      = "total";
const rise       = "rise";         // null: no rises
const fall       = "fall";         // null: no falls
const key        = "key";          // null: no highlighted step
const axis_start = "axis_start";   // a figure: where the value axis starts; null: worked out from the bars
const format     = "$,";

export const sample = [
 {"step": "2025\nPMPM", "base": 0, "total": 480, "rise": null, "fall": null, "key": null, "axis_start": 440},
 {"step": "Unit cost", "base": 480, "total": null, "rise": null, "fall": null, "key": 16},
 {"step": "Utilisation", "base": 496, "total": null, "rise": 7, "fall": null, "key": null},
 {"step": "Service mix", "base": 503, "total": null, "rise": 3, "fall": null, "key": null},
 {"step": "Benefit\nchanges", "base": 502, "total": null, "rise": null, "fall": 4, "key": null},
 {"step": "2026 YTD\nPMPM", "base": 0, "total": 502, "rise": null, "fall": null, "key": null},
];

export const basisLine = "Allowed PMPM, Jan to Sep 2026 against the same months of 2025, incurred and paid through Oct 2026 with IBNR. Steps are each driver's effect in dollars PMPM. Sample values.";

export const notesText = `
- The first series is an invisible base (the \`base\` column) that lifts each step; a step down sits on the level after the fall, and its label says "−".
- A bridge between two large totals may start the axis above zero, as here; the axis title says so.
- Keep four to six steps; group small ones as "Other".
`;

export default (rows, h) => {
  const bar = (c, color, text, labelColor) => c && ({ type: "bar", name: h.title(c), stack: "w", barWidth: "56%",
    itemStyle: { color }, data: rows.map(r => r[c]),
    label: { show: true, position: "top", color: labelColor, formatter: p => text + h.format(p.value, format) } });
  const n = (r, c) => (c && r[c] != null ? r[c] : 0);
  const low = Math.min(...rows.map(r => (r[total] != null ? r[total] : r[base])));                  // where the steps start
  const top = Math.max(...rows.map(r => n(r, total) + n(r, base) + n(r, rise) + n(r, fall) + n(r, key)));
  const given = h.first(rows, axis_start), start = given != null ? given : Math.floor((low - (top - low)) / 10) * 10;   // the axis is cut below the steps
  return {
    grid:  { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[step]), axisLabel: { interval: 0, lineHeight: 18 } },
    yAxis: { type: "value", min: start, splitNumber: 4, axisLabel: { formatter: h.fmt(format) },
      name: "Allowed PMPM ($); axis starts at " + h.format(start, format), nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: [
      { type: "bar", stack: "w", silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[base]) },
      bar(total, "var(--muted)", "", "var(--ink)"),
      bar(rise, "var(--chart-muted)", "+", "var(--ink)"),
      bar(fall, "var(--chart-muted)", "−", "var(--ink)"),
      bar(key, "var(--blue)", "+", "var(--blue)"),
    ].filter(Boolean),
  };
};
