// CT-02 bars-ranked, copied from the design library. Edit freely.
// Use for ranking items on one measure when the labels are long, or showing which item drives a result, such as PMPM trend by service category; draws horizontal bars sorted largest first, the leader in blue, values at the bar ends and the overall figure as a reference line.
// data: label (text, one); value (number, one); reference (figure, optional)
// recipe: Sort rows largest first; reference: the overall figure the bars are read against
// from: presentation
const file        = "sample";
const label       = "group";
const value       = "measure_a";
const reference   = "all_services";   // a figure: its first value draws the line, named by its column; null draws none
const format      = "+.1%";
const axis_format = ".0%";            // the axis ticks

export const sample = [
 {"group": "Pharmacy", "measure_a": 0.115, "all_services": 0.065},
 {"group": "Outpatient", "measure_a": 0.08, "all_services": 0.065},
 {"group": "Professional", "measure_a": 0.055, "all_services": 0.065},
 {"group": "Inpatient", "measure_a": 0.04, "all_services": 0.065},
 {"group": "Emergency", "measure_a": 0.025, "all_services": 0.065},
];

export const basisLine = "Allowed PMPM, incurred Jan to Sep 2026 and paid through Oct 2026 with IBNR, against the same months of 2025. Sample values.";

export const notesText = `
- \`inverse: true\` on the category axis puts the first item at the top; sort the data largest first.
- One reference line (the overall figure) tells the reader which bars are above average; give it a label that names it.
- \`grid.right\` leaves room for the last value label.
`;

export default (rows, h) => {
  const ref = h.first(rows, reference);
  return {
    grid:  { left: 8, right: 70, top: 30, bottom: 34, containLabel: true },
    xAxis: { type: "value", min: 0, axisLabel: { formatter: h.fmt(axis_format) },
      name: h.title(value), nameLocation: "middle", nameGap: 34,
      nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "category", inverse: true, data: rows.map(r => r[label]) },
    series: [{
      type: "bar", name: h.title(value), barWidth: "56%",
      label: { show: true, position: "right", fontSize: 15, formatter: h.fmt(format) },
      labelLayout: { hideOverlap: true },   // many rows: a label with no room is left out, never drawn over its neighbour
      data: rows.map((r, i) => ({ value: r[value], itemStyle: { color: i === 0 ? "var(--blue)" : "var(--chart-muted)" } })),   // the leader (first row) in blue
      markLine: ref == null ? undefined : {
        silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
        label: { position: "start", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, format) },
        data: [{ xAxis: ref }],
      },
    }],
  };
};
