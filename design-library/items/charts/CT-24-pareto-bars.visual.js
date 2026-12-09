// CT-24 pareto-bars, copied from the design library. Edit freely.
// Use for showing that a few drivers explain most of a total, such as large-claimant spend by condition; draws ranked bars with the leading few in blue, the claimant count under each name, and a running-share line on a second axis with an 80% reference.
// data: label (text, one); value (number, one); share (number, one); cut (figure, optional)
// recipe: Sort largest first with any All other last; value: in $M (3.4); share: the running total as a share of the grand total (0.3); cut: the share line to read against (0.8)
// from: james-themes
const file   = "sample";
const label  = "group";
const value  = "measure_a";
const share  = "share";
const cut    = "cut";       // a figure: the share the line is read against; null draws none
const format = "$,.1";   // the bars, in $M: $3.4M
const share_format = ".0%";

export const sample = [
 {"group": "Cancer\n9 claimants", "measure_a": 3.4, "share": 0.3, "cut": 0.8},
 {"group": "Cardiac\n6 claimants", "measure_a": 2.1, "share": 0.49, "cut": 0.8},
 {"group": "Transplant\n3 claimants", "measure_a": 1.6, "share": 0.63, "cut": 0.8},
 {"group": "Neonatal\n3 claimants", "measure_a": 1, "share": 0.72, "cut": 0.8},
 {"group": "Musculo-\nskeletal\n2 claimants", "measure_a": 0.8, "share": 0.79, "cut": 0.8},
 {"group": "Renal\n2 claimants", "measure_a": 0.6, "share": 0.85, "cut": 0.8},
 {"group": "All other\n5 claimants", "measure_a": 1.7, "share": 1, "cut": 0.8},
];

export const basisLine = "30 claimants with more than $250K allowed, incurred Jan to Sep 2026; bars are each claimant's whole allowed amount, not only the part over $250K. The top three conditions are 63% of the $11.2M. Sample values.";

export const notesText = `
- Say what the bar measures: the claimants' whole allowed amount, or only the excess over the threshold (the stop-loss view, CT-33). Put the claimant count under each name.
- Rank the bars largest first, with any "All other" last whatever its size; the running share column is worked out over that order. \`lead\` is how many bars are blue.
- Two axes, so both titles name their mark, and the right axis labels take the line colour; the share axis runs 0 to 1 so the gridlines meet.
`;

export default (rows, h) => {
  const lead = 3, last = rows.length - 1;   // how many bars lead in blue; "All other" comes last
  const cutAt = h.first(rows, cut);
  const look = i => i < lead ? ["var(--blue)", "var(--paper)"] : i === last ? ["var(--chart-muted)", "var(--ink)"] : ["var(--muted)", "var(--paper)"];
  return {
    grid:  { left: 8, right: 8, top: 66, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[label]), axisLabel: { interval: 0, color: "var(--ink)", lineHeight: 18 } },
    yAxis: [
      { type: "value", min: 0, minInterval: 1, axisLabel: { formatter: v => h.format(v, "$,") + "M" },
        name: "■ Bars: total allowed for large claimants ($M)", nameLocation: "end", nameGap: 30, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
      { type: "value", min: 0, max: 1, interval: 0.25, splitLine: { show: false }, axisLabel: { formatter: h.fmt(share_format), color: "var(--navy)" },
        name: "Line: running share of that total (%)", nameLocation: "end", nameGap: 30, nameTextStyle: { color: "var(--navy)", fontSize: 13, align: "right", fontWeight: 600 } },
    ],
    series: [
      { type: "bar", name: h.title(value), barWidth: "58%", label: { show: true, position: "insideBottom", distance: 8, fontSize: 14, fontWeight: 600, formatter: p => h.format(p.value, format) + "M" },
        data: rows.map((r, i) => ({ value: r[value], itemStyle: { color: look(i)[0] }, label: { color: look(i)[1] } })) },
      { type: "line", name: h.title(share), yAxisIndex: 1, symbol: "rect", symbolSize: 8, z: 5, data: rows.map(r => r[share]),
        lineStyle: { width: 2.5, color: "var(--navy)" }, itemStyle: { color: "var(--navy)" },
        label: { show: true, position: "top", distance: 8, fontSize: 14, fontWeight: 700, color: "var(--navy)", backgroundColor: "var(--paper)", padding: [1, 4], formatter: h.fmt(share_format) },
        markLine: cutAt == null ? undefined : { silent: true, symbol: "none", lineStyle: { color: "var(--muted)", type: "dashed", width: 1.5 },
          label: { position: "insideEndBottom", color: "var(--muted)", formatter: h.format(cutAt, share_format) + " of total" }, data: [{ yAxis: cutAt }] } },
    ],
  };
};
