// CT-13 product-panels, copied from the design library. Edit freely.
// Use for comparing several groups over time without a tangle of lines, such as PMPM actual against expected by product and quarter; draws one small panel per group on a shared scale, actual against expected in each, with the A/E ratio in the panel title and the line coloured by whether it is over, under or within tolerance.
// data: period (text, one); expected-1 (number, one); actual-1 (number, one); latest-1 (number, one); expected-2 (number, optional); actual-2 (number, optional); latest-2 (number, optional); expected-3 (number, optional); actual-3 (number, optional); latest-3 (number, optional); panel-name (text, optional); panel-ratio (number, optional); panel-tone (text, optional); panel-note (text, optional)
// recipe: One row per period; one panel per group (1 to 3): actual empty for the latest period; latest empty except the last complete period and the latest one; panel_file: a second small table, one row a panel in panel order, with the group's name, its A/E ratio over the last four periods (1.05), its tone against tolerance (over, under, within) and the words after the ratio (over by 5%)
// from: james-themes
const file        = "sample";
const panel_file  = "panels";        // one row a panel, in panel order: its name, A/E and state; null: no panel titles
const period      = "period";
const expected_1  = "expected_1";
const actual_1    = "actual_1";
const latest_1    = "latest_1";
const expected_2  = "expected_2";    // panels 2 and 3: null leaves them out
const actual_2    = "actual_2";
const latest_2    = "latest_2";
const expected_3  = "expected_3";
const actual_3    = "actual_3";
const latest_3    = "latest_3";
const panel_name  = "name";          // panel_file: the group's name
const panel_ratio = "ratio";         // panel_file: actual over expected (1.05); null: none
const panel_tone  = "tone";          // panel_file: over, under or within (tolerance); colours the line and the title
const panel_note  = "note";          // panel_file: the words after the ratio ("over by 5%"); null: none
const format       = "$,";
const panel_format = ".0%";

export const sample = {
  "sample": [
 {"period": "Q4 24", "expected_1": 480, "actual_1": 478, "latest_1": null, "expected_2": 400, "actual_2": 395, "latest_2": null, "expected_3": 560, "actual_3": 565, "latest_3": null},
 {"period": "Q1 25", "expected_1": 485, "actual_1": 490, "latest_1": null, "expected_2": 402, "actual_2": 396, "latest_2": null, "expected_3": 565, "actual_3": 575, "latest_3": null},
 {"period": "Q2 25", "expected_1": 490, "actual_1": 500, "latest_1": null, "expected_2": 405, "actual_2": 397, "latest_2": null, "expected_3": 570, "actual_3": 590, "latest_3": null},
 {"period": "Q3 25", "expected_1": 495, "actual_1": 512, "latest_1": null, "expected_2": 408, "actual_2": 398, "latest_2": null, "expected_3": 575, "actual_3": 600, "latest_3": null},
 {"period": "Q4 25", "expected_1": 500, "actual_1": 520, "latest_1": null, "expected_2": 410, "actual_2": 397, "latest_2": null, "expected_3": 580, "actual_3": 615, "latest_3": null},
 {"period": "Q1 26", "expected_1": 505, "actual_1": 528, "latest_1": null, "expected_2": 412, "actual_2": 399, "latest_2": null, "expected_3": 585, "actual_3": 622, "latest_3": null},
 {"period": "Q2 26", "expected_1": 510, "actual_1": 538, "latest_1": 538, "expected_2": 415, "actual_2": 400, "latest_2": 400, "expected_3": 590, "actual_3": 630, "latest_3": 630},
 {"period": "Q3 26", "expected_1": 515, "actual_1": null, "latest_1": 545, "expected_2": 418, "actual_2": null, "latest_2": 402, "expected_3": 595, "actual_3": null, "latest_3": 640},
  ],
  "panels": [
 {"name": "Product A", "ratio": 1.05, "tone": "over", "note": "over by 5%"},
 {"name": "Product B", "ratio": 0.97, "tone": "under", "note": "under by 3%"},
 {"name": "Product C", "ratio": 1.07, "tone": "over", "note": "over by 7%"},
  ],
};

export const keyHtml = `
<div class="key"><span><i></i>Actual, over by 2% or more</span><span><i class="good thin"></i>Actual, under by 2% or more</span><span><i class="mid thin"></i>Actual, within 2%</span><span><i class="lite dash thin"></i>Expected</span><span><i class="mid dash thin"></i>Latest period, incomplete</span></div>
`;

export const basisLine = "Incurred PMPM by quarter, paid through Oct 2026 with IBNR; A/E over the last four quarters, tolerance 2%. Same $350 to $650 scale in every panel. Sample values.";

export const notesText = `
- One grid, axis pair and title per panel (\`gridIndex\`, \`xAxisIndex\`, \`yAxisIndex\`); every value axis has the same \`min\` and \`max\`, or the panels mislead.
- Three states, each with its own line colour and its own words in the title (over, under, within): the words carry it in print. Set \`names\` and \`states\` by hand.
- Expected and the latest period are \`silent\` (no hover, no table column) so the chart stays within the run check's four-series reading limit across panels.
- Four to six panels fit across; more than six, use two rows (\`top\` and \`height\` per grid).
`;

export default (rows, h, files) => {
  const panels = [[expected_1, actual_1, latest_1], [expected_2, actual_2, latest_2], [expected_3, actual_3, latest_3]].filter(p => p[1]);
  const info   = (panel_file && files[panel_file]) || [], st = i => (info[i] && info[i][panel_tone]) || "within";
  const tone   = { over: ["var(--blue)", "var(--bad)", 3.5], under: ["var(--good)", "var(--good)", 2.5], within: ["var(--muted)", "var(--muted)", 2.5] };   // line, title, line width
  const n = panels.length, gap = 3.6, w = (97.2 - gap * (n - 1)) / n, at = i => (0.6 + i * (w + gap)) + "%";
  const all = panels.flatMap(p => p.flatMap(c => rows.map(r => r[c]))).filter(v => v != null);
  const lo = Math.floor(Math.min(...all) / 50) * 50, hi = Math.ceil(Math.max(...all) / 50) * 50;   // one scale for every panel
  const series = [];
  panels.forEach(([exp, act, lat], i) => {
    const t = tone[st(i)] || tone.within, ax = { xAxisIndex: i, yAxisIndex: i };
    series.push(
      { type: "line", name: "Expected", ...ax, data: rows.map(r => r[exp]), showSymbol: false,
        lineStyle: { width: 2, type: "dashed", color: "var(--chart-muted)" }, itemStyle: { color: "var(--chart-muted)" } },
      { type: "line", name: "Actual", ...ax, data: rows.map(r => r[act]), showSymbol: false,
        lineStyle: { width: t[2], color: t[0] }, itemStyle: { color: t[0] } },
      { type: "line", name: "Latest period", ...ax, symbol: "circle", symbolSize: 8,
        data: rows.map(r => r[lat] != null && r[act] != null ? { value: r[lat], symbol: "none" } : r[lat]),
        lineStyle: { width: 2.5, type: "dashed", color: t[0] }, itemStyle: { color: "var(--paper)", borderColor: t[0], borderWidth: 2 } });
  });
  const titleOf = i => {
    const r = info[i] || {}, c = (tone[st(i)] || tone.within)[1];
    const ratio = panel_ratio && r[panel_ratio] != null ? "{v|A/E " + h.format(r[panel_ratio], panel_format) + "}" : "";
    const note = panel_note && r[panel_note] != null ? "  {s|" + r[panel_note] + "}" : "";
    return { text: "{n|" + (r[panel_name] != null ? r[panel_name] : "") + "}" + (ratio || note ? "\n" + ratio + note : ""), left: at(i), top: 0,
      textStyle: { rich: { n: { fontSize: 15, fontWeight: 600, color: "var(--navy)", lineHeight: 22 }, v: { fontSize: 15, fontWeight: 700, color: c }, s: { fontSize: 13, color: c } } } };
  };
  return {
    title: info.length ? panels.map((p, i) => titleOf(i)) : undefined,
    grid:  panels.map((p, i) => ({ left: at(i), width: w + "%", top: 66, bottom: 6, containLabel: true })),
    xAxis: panels.map((p, i) => ({ gridIndex: i, type: "category", boundaryGap: false, data: rows.map(r => r[period]), axisLabel: { fontSize: 12, interval: rows.length - 2 } })),
    yAxis: panels.map((p, i) => ({ gridIndex: i, type: "value", min: lo, max: hi, interval: (hi - lo) / 3, axisLabel: { fontSize: 12, formatter: h.fmt(format) } })),
    series,
  };
};
