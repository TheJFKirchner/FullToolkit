// CT-16 development-curves, copied from the design library. Edit freely.
// Use for showing how fast claims complete and whether recent months are paying slower or faster than a complete month; draws one cumulative curve per incurral month against months of run-out, a complete month as the grey reference, recent months stopping where their data ends and the latest projected to ultimate as a dashed line.
// data: age (text, one); reference (number, one); projected (number, optional); recent (number, any); latest (number, one)
// recipe: One column per incurral month, cumulative % paid by months since incurral, empty after its data ends; reference: a complete older month; projected: the latest month carried to 100%
// from: design-library
const file      = "sample";
const age       = "age";
const reference = "Sep 25";                        // a complete older month
const projected = "Sep 26 projected";              // null: no projected line
const recent    = ["Jun 26", "Jul 26", "Aug 26"];  // recent months, each stopping where its data ends
const latest    = "Sep 26";
const format    = ".0%";

export const sample = [
 {"age": "0", "Sep 25": 0.42, "Sep 26 projected": null, "Jun 26": 0.4, "Jul 26": 0.39, "Aug 26": 0.38, "Sep 26": 0.36},
 {"age": "1", "Sep 25": 0.7, "Sep 26 projected": 0.61, "Jun 26": 0.66, "Jul 26": 0.65, "Aug 26": 0.64, "Sep 26": 0.61},
 {"age": "2", "Sep 25": 0.83, "Sep 26 projected": 0.75, "Jun 26": 0.79, "Jul 26": 0.78, "Aug 26": 0.76, "Sep 26": null},
 {"age": "3", "Sep 25": 0.89, "Sep 26 projected": 0.82, "Jun 26": 0.86, "Jul 26": 0.85, "Aug 26": null, "Sep 26": null},
 {"age": "4", "Sep 25": 0.925, "Sep 26 projected": 0.87, "Jun 26": 0.9, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "5", "Sep 25": 0.945, "Sep 26 projected": 0.903, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "6", "Sep 25": 0.96, "Sep 26 projected": 0.927, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "7", "Sep 25": 0.972, "Sep 26 projected": 0.944, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "8", "Sep 25": 0.98, "Sep 26 projected": 0.958, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "9", "Sep 25": 0.987, "Sep 26 projected": 0.97, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "10", "Sep 25": 0.992, "Sep 26 projected": 0.98, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "11", "Sep 25": 0.996, "Sep 26 projected": 0.99, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
 {"age": "12", "Sep 25": 1, "Sep 26 projected": 1, "Jun 26": null, "Jul 26": null, "Aug 26": null, "Sep 26": null},
];

export const keyHtml = `
<div class="key"><span><i></i>Latest month, reported</span><span><i class="dash thin"></i>Projected to ultimate</span><span><i class="mid thin"></i>Recent months, reported to date</span><span><i class="lite"></i>Complete reference month</span></div>
`;

export const basisLine = "Incurred claims paid through Oct 2026. At month 1 the latest month is 61% paid against 70% for the reference: recent months are paying slower, so completion factors from older months would understate IBNR. Sample values.";

export const notesText = `
- Each curve stops where its data ends; only the latest month is projected (dashed), or the tails pile up.
- The labels for the recent months are moved into the empty lower right with \`labelLayout\` (\`x\`, \`y\` as % of the chart) and joined to their last point by a \`labelLine\`, so no curve or projection runs through them.
- Keep the curves within the run check's four-series limit: the projection is \`silent\`, and two recent months are shown; use incurral quarters and run-out quarters for a longer view.
`;

export default (rows, h) => {
  const end = c => { let k = -1; rows.forEach((r, i) => { if (r[c] != null) k = i; }); return k; };   // where a curve's data ends
  const tag = (c, text) => rows.map((r, i) => i === end(c) ? { value: r[c], label: { show: true, ...text(r) } } : r[c]);
  const said = c => r => h.title(c) + "  " + h.format(r[c], format) + " at month " + r[age];
  const curve = (c, i, color, width, bold) => ({ type: "line", name: h.title(c), symbolSize: bold ? 8 : 6, z: 6 + i,
    data: tag(c, r => ({ formatter: said(c)(r), color, fontWeight: bold ? 700 : 400, fontSize: 14 })),
    labelLayout: { x: "52%", y: (40 + 8 * i) + "%", align: "left", verticalAlign: "middle" },
    labelLine: { show: true, length2: 0, lineStyle: { color, width: 1 } },
    lineStyle: { width, color }, itemStyle: { color } });
  return {
    grid:  { left: 8, right: 30, top: 40, bottom: 34, containLabel: true },
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[age]),
      name: "Months of run-out after the incurral month", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "value", scale: true, max: v => Math.max(1, v.max), axisLabel: { formatter: h.fmt(format) },
      name: "Paid to date, % of estimated ultimate", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: [
      { type: "line", name: h.title(reference), showSymbol: false, z: 1, lineStyle: { width: 7, color: "var(--chart-muted)" }, itemStyle: { color: "var(--chart-muted)" },
        data: tag(reference, r => ({ position: "top", formatter: h.title(reference) + ", complete", color: "var(--muted)" })) },
      projected && { type: "line", name: h.title(projected), showSymbol: false, z: 4, lineStyle: { width: 2.5, type: "dashed", color: "var(--blue)" }, itemStyle: { color: "var(--blue)" },
        data: tag(projected, r => ({ position: "bottom", distance: 10, formatter: h.title(projected), color: "var(--blue)" })) },
      ...recent.map((c, i) => curve(c, i, "var(--muted)", 2, false)),
      curve(latest, recent.length, "var(--blue)", 4, true),
    ].filter(Boolean),
  };
};
