// CT-14 bars-rate-dual-axis, copied from the design library. Edit freely.
// Use for showing two measures of different units for the same groups, such as PMPM and trend by product against the pricing trend; draws two side-by-side panels on one shared group axis, each with its own titled value axis, and puts every group past the reference in blue in both panels.
// data: label (text, one); level (number, one); change (number, one); reference (figure, optional)
// from: design-library
const file          = "sample";
const label         = "group";
const level         = "level";
const change        = "change";
const reference     = "pricing_trend";   // a figure: its first value draws the line in the change panel, named by its column; null draws none
const level_format  = "$,";
const change_format = "+.1%";
const axis_format   = ".0%";   // the change panel's ticks

export const sample = [
 {"group": "Product A", "level": 520, "change": 0.055, "pricing_trend": 0.07},
 {"group": "Product B", "level": 410, "change": 0.09, "pricing_trend": 0.07},
 {"group": "Product C", "level": 610, "change": 0.06, "pricing_trend": 0.07},
 {"group": "Product D", "level": 360, "change": 0.08, "pricing_trend": 0.07},
 {"group": "Product E", "level": 470, "change": 0.045, "pricing_trend": 0.07},
];

export const basisLine = "Allowed PMPM Jan to Sep 2026 and its change on the same months of 2025, paid through Oct 2026 with IBNR. Blue: products trending above the 7.0% pricing trend (Products B and D). Sample values.";

export const notesText = `
- Two measures get two panels, never two axes on one plot: each panel has its own titled value axis, and the reference line lives only in the panel whose unit it shares.
- The panels share the category axis (same \`data\`, both \`inverse\`); the right panel hides its labels.
- Every group past the reference is blue in both panels, so the reader can carry a product across.
`;

export default (rows, h) => {
  const ref = h.first(rows, reference);
  const past = r => ref != null && r[change] > ref;   // blue in both panels: past the reference
  const groups = rows.map(r => r[label]);
  return {
    title: [
      { text: "Allowed PMPM, Jan to Sep 2026 ($)", left: "15%", top: 0, textStyle: { fontSize: 14, fontWeight: 600, color: "var(--navy)" } },
      { text: "PMPM trend on the same months of 2025 (%)", left: "60%", top: 0, textStyle: { fontSize: 14, fontWeight: 600, color: "var(--navy)" } },
    ],
    grid: [
      { left: 110, width: "36%", top: 56, bottom: 30 },
      { left: "60%", right: 60, top: 56, bottom: 30 },
    ],
    xAxis: [
      { gridIndex: 0, type: "value", min: 0, axisLabel: { formatter: h.fmt(level_format), fontSize: 13 } },
      { gridIndex: 1, type: "value", min: 0, max: ref == null ? null : v => Math.max(v.max, ref),
        axisLabel: { formatter: h.fmt(axis_format), fontSize: 13 } },
    ],
    yAxis: [
      { gridIndex: 0, type: "category", inverse: true, data: groups, axisLabel: { fontSize: 15 } },
      { gridIndex: 1, type: "category", inverse: true, data: groups, axisLabel: { show: false } },
    ],
    series: [
      { type: "bar", name: h.title(level), xAxisIndex: 0, yAxisIndex: 0, barWidth: "56%",
        label: { show: true, position: "right", fontSize: 14, formatter: h.fmt(level_format) },
        data: rows.map(r => ({ value: r[level], itemStyle: { color: past(r) ? "var(--blue)" : "var(--chart-muted)" } })) },
      { type: "bar", name: h.title(change), xAxisIndex: 1, yAxisIndex: 1, barWidth: "56%",
        label: { show: true, position: "insideLeft", distance: 8, fontSize: 14, fontWeight: 600, formatter: h.fmt(change_format) },
        data: rows.map(r => ({ value: r[change], itemStyle: { color: past(r) ? "var(--blue)" : "var(--chart-muted)" },
          label: { color: past(r) ? "var(--paper)" : "var(--ink)" } })),
        markLine: ref == null ? undefined : {
          silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "dashed", width: 1.5 },
          label: { position: "start", color: "var(--navy)", formatter: h.title(reference) + " " + h.format(ref, change_format.replace("+", "")) },
          data: [{ xAxis: ref }],
        } },
    ],
  };
};
