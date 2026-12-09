// CT-33 stop-loss-excess, copied from the design library. Edit freely.
// Use for showing how often and how far large claimants pierce the specific stop-loss attachment, year by year, against the expected excess; draws bars of excess dollars above the attachment with the claimant count under each year and the expected excess as a dashed line, the latest year dashed as an estimate.
// data: label (text, one); excess (number, one); expected (number, optional); attachment (figure, optional)
// recipe: excess: the claims above the attachment point only; label can carry the claimant count on a second line
// from: design-library
const file     = "sample";
const label    = "group";
const excess   = "excess";
const expected   = "expected";     // null: no expected line
const attachment = "attachment";   // a figure: the specific attachment point, in the axis name; null: not named
const format     = "$short.1";     // one decimal always: $3.0M
const axis_format = "$short";

export const sample = [
 {"group": "2021\n11 claimants", "excess": 1900000, "expected": 2200000, "attachment": 250000},
 {"group": "2022\n13 claimants", "excess": 2400000, "expected": 2300000},
 {"group": "2023\n12 claimants", "excess": 2100000, "expected": 2500000},
 {"group": "2024\n16 claimants", "excess": 3000000, "expected": 2700000},
 {"group": "2025\n19 claimants", "excess": 3600000, "expected": 2900000},
 {"group": "2026 YTD\n14 claimants", "excess": 2800000, "expected": 2300000},
];

export const basisLine = "Incurred claims per claimant above a $250K specific attachment, the same in every year; 2026 is Jan to Sep, paid through Oct 2026 with IBNR, so it is an estimate. Expected excess is the pooling charge collected for the year. Sample values.";

export const notesText = `
- Bars are the excess only (what stop-loss pays), not the claimants' whole cost (that is CT-24); the axis title says so.
- The claimant count goes in the row label, so frequency and severity read together; the expected excess is a dashed line labelled at the right. The last row is the estimate year, drawn dashed.
- If the attachment changed over the years, restate earlier years at today's attachment or mark the change with a \`markLine\`.
`;

export default (rows, h) => {
  const last = rows.length - 1, att = h.first(rows, attachment);   // the latest year is an estimate
  const top = Math.max(...rows.slice(0, last).map(r => r[excess]));   // the worst complete year is blue
  return {
    grid:  { left: 8, right: 130, top: 40, bottom: 8, containLabel: true },
    xAxis: { type: "category", data: rows.map(r => r[label]), axisLabel: { interval: 0, lineHeight: 19, fontSize: 14 } },
    yAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(axis_format) },
      name: "Claims above the " + (att == null ? "" : h.format(att, axis_format) + " ") + "specific attachment ($M)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: [
      { type: "bar", name: h.title(excess), barWidth: "52%", label: { show: true, position: "insideBottom", distance: 10, fontSize: 15, fontWeight: 600 },
        data: rows.map((r, i) => i === last
          ? { value: r[excess], itemStyle: { color: "var(--tint)", borderColor: "var(--blue)", borderWidth: 1.5, borderType: "dashed" }, label: { color: "var(--blue)", formatter: p => h.format(p.value, format) + " est." } }
          : { value: r[excess], itemStyle: { color: r[excess] === top ? "var(--blue)" : "var(--chart-muted)" }, label: { color: r[excess] === top ? "var(--paper)" : "var(--ink)", formatter: h.fmt(format) } }) },
      expected && { type: "line", name: h.title(expected), data: rows.map(r => r[expected]), symbol: "rect", symbolSize: 8, z: 5,
        lineStyle: { width: 2, type: "dashed", color: "var(--navy)" }, itemStyle: { color: "var(--navy)" },
        endLabel: { show: true, color: "var(--navy)", fontSize: 13, lineHeight: 17, offset: [30, 0], formatter: "Expected excess\n(pooling charge)" } },
    ].filter(Boolean),
  };
};
