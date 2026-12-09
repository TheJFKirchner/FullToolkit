// CT-32 util-per-1000-panels, copied from the design library. Edit freely.
// Use for comparing utilisation per 1,000 members by service category against last year and a benchmark, each in its own unit; draws one small panel per category with last year and this year to date as bars, the benchmark as a line, and the change on each in the panel title, categories more than 5% over benchmark in blue.
// data: period (text, one); value-1 (number, one); benchmark-1 (figure, optional); value-2 (number, optional); benchmark-2 (figure, optional); value-3 (number, optional); benchmark-3 (figure, optional); value-4 (number, optional); benchmark-4 (figure, optional); panel-change (number, optional); panel-gap (number, optional)
// recipe: One panel per measure (1 to 4), each on its own scale, named by its column: value is the rate per 1,000 for each period; panel_file: a second small table, one row a panel in panel order, with the latest period's change on the first (panel-change, 0.03) and on the benchmark (panel-gap, 0.07)
// from: design-library
const file          = "sample";
const panel_file    = "panels";             // one row a panel, in panel order: its changes for the title; null: no change line
const period        = "period";
const value_1       = "Inpatient admits";   // each panel is named by its column
const benchmark_1   = "benchmark_1";        // a figure: its first value draws the benchmark line; null draws none
const value_2       = "Outpatient visits";  // panels 2 to 4: null leaves them out
const benchmark_2   = "benchmark_2";
const value_3       = "Office visits";
const benchmark_3   = "benchmark_3";
const value_4       = "High-tech imaging";
const benchmark_4   = "benchmark_4";
const panel_change  = "change";             // panel_file: the latest period on the first, a fraction (0.03)
const panel_gap     = "gap";                // panel_file: the latest period on the benchmark (0.07); null: none
const format        = ",";
const panel_format  = "+.0%";

export const sample = {
  "sample": [
 {"period": "2025", "Inpatient admits": 60, "benchmark_1": 58, "Outpatient visits": 1820, "benchmark_2": 1800, "Office visits": 4150, "benchmark_3": 4100, "High-tech imaging": 150, "benchmark_4": 140},
 {"period": "2026 YTD", "Inpatient admits": 62, "benchmark_1": 58, "Outpatient visits": 1900, "benchmark_2": 1800, "Office visits": 4300, "benchmark_3": 4100, "High-tech imaging": 160, "benchmark_4": 140},
  ],
  "panels": [
 {"change": 0.03, "gap": 0.07},
 {"change": 0.04, "gap": 0.06},
 {"change": 0.04, "gap": 0.05},
 {"change": 0.07, "gap": 0.14},
  ],
};

export const basisLine = "Annualised services per 1,000 members, 412,000 member months Jan to Sep 2026 against 398,000 in the same months of 2025; 2026 counts completed with factors (dashed bars). Benchmark: an external norm adjusted to this population's age and sex. Sample values.";

export const notesText = `
- One panel per measure because each has its own unit and size; a shared axis would flatten all but the largest. Each panel starts at zero and takes its own scale.
- The benchmark is a \`markLine\` labelled at the right; a measure more than 5% over it has its latest figure in blue. The latest period is an estimate, drawn dashed.
- State member months for both periods in the basis: utilisation per 1,000 means nothing without its denominator.
`;

export default (rows, h, files) => {
  const panels = [[value_1, benchmark_1], [value_2, benchmark_2], [value_3, benchmark_3], [value_4, benchmark_4]].filter(p => p[0]);
  const info = (panel_file && files[panel_file]) || [];
  const left = i => i % 2 ? "51%" : "1.0%", top = i => i < 2 ? 0 : "40%";
  const last = rows.length - 1, first = rows[0][period], latest = String(rows[last][period]);   // the latest period is an estimate
  const over = (c, b) => rows[last][c] > h.first(rows, b) * 1.05;   // blue: more than 5% over the benchmark
  const change = i => { const r = info[i]; if (!r) return "";
    const parts = [r[panel_change] != null ? h.format(r[panel_change], panel_format) + " on " + first : null, panel_gap && r[panel_gap] != null ? h.format(r[panel_gap], panel_format) + " on benchmark" : null].filter(Boolean);
    return parts.length ? "\n{" + (panel_gap && r[panel_gap] < 0 ? "g" : "d") + "|" + parts.join(", ") + "}" : ""; };
  return {
    title: panels.map(([c, b], i) => ({ left: left(i), top: top(i),
      text: "{n|" + h.title(c) + "}\n{v|" + h.format(rows[last][c], format) + "}{u| per thousand, " + latest + "}" + change(i),
      textStyle: { rich: { n: { fontSize: 14, fontWeight: 600, color: "var(--navy)", lineHeight: 20 }, v: { fontSize: 18, fontWeight: 700, color: over(c, b) ? "var(--blue)" : "var(--navy)" },
        u: { fontSize: 12, color: "var(--muted)" }, d: { fontSize: 12, color: "var(--bad)", lineHeight: 18 }, g: { fontSize: 12, color: "var(--good)", lineHeight: 18 } } } })),
    grid:  panels.map((p, i) => ({ left: left(i), width: "46%", top: i < 2 ? 72 : "63%", height: "23%", containLabel: true })),
    xAxis: panels.map((p, i) => ({ gridIndex: i, type: "category", data: rows.map(r => r[period]), axisLabel: { fontSize: 12 } })),
    yAxis: panels.map((p, i) => ({ gridIndex: i, type: "value", min: 0, splitNumber: 2, axisLabel: { fontSize: 11 } })),
    series: panels.map(([c, b], i) => { const bm = h.first(rows, b);
      return { type: "bar", name: h.title(c), xAxisIndex: i, yAxisIndex: i, barWidth: "46%", itemStyle: { color: "var(--chart-muted)" },
        label: { show: true, position: "insideBottom", distance: 6, fontSize: 12, fontWeight: 600, formatter: h.fmt(format) },
        data: rows.map((r, j) => j === last ? { value: r[c], itemStyle: { color: "var(--tint)", borderColor: "var(--blue)", borderWidth: 1.5, borderType: "dashed" } } : r[c]),
        markLine: bm == null ? undefined : { silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "solid", width: 2 },
          label: { position: "insideEndTop", color: "var(--navy)", fontSize: 12, formatter: "Benchmark " + h.format(bm, format) }, data: [{ yAxis: bm }] } }; }),
  };
};
