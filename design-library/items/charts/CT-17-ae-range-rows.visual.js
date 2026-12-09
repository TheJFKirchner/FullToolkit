// CT-17 ae-range-rows, copied from the design library. Edit freely.
// Use for showing actual against expected by segment over time, fairly across segments of different size; draws one row per segment with its expected range as a grey bar around 100%, the earlier periods as hollow dots, the current period as a dashed estimate marker, and any value outside the range as a labelled diamond in the favourable or unfavourable colour.
// data: label (text, one); low (number, one); range (number, one); earlier (number, one); estimate (number, optional); above (number, optional); below (number, optional)
// recipe: First one row per segment (label, low, range: the expected range, indexed to 100); then one row per point, giving its label and its value in earlier (a past period), estimate (the current period), above or below, other cells empty
// from: james-themes
const file     = "sample";
const label    = "group";
const low      = "low";
const range    = "Expected range (90%)";
const earlier  = "Q4 25 to Q2 26";
const estimate = "Q3 26 estimate";   // null: no current-period markers
const above    = "above";            // null: none; points above the expected range (unfavourable)
const below    = "below";            // null: none; points below the expected range (favourable)
const format   = ".0%";

export const sample = [
 {"group": "Product A\n960k member months", "low": 0.96, "Expected range (90%)": 0.08, "Q4 25 to Q2 26": null, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product B\n420k member months", "low": 0.94, "Expected range (90%)": 0.12, "Q4 25 to Q2 26": null, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product C\n180k member months", "low": 0.91, "Expected range (90%)": 0.18, "Q4 25 to Q2 26": null, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product D\n60k member months", "low": 0.85, "Expected range (90%)": 0.3, "Q4 25 to Q2 26": null, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product E\n25k member months", "low": 0.8, "Expected range (90%)": 0.4, "Q4 25 to Q2 26": null, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product A\n960k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 0.97, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product A\n960k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 0.99, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product A\n960k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1.01, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product B\n420k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product B\n420k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1.03, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product B\n420k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1.05, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product C\n180k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1.04, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product C\n180k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 0.97, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product C\n180k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1.01, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product D\n60k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 0.92, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product D\n60k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1.1, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product D\n60k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 0.96, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product E\n25k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 0.88, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product E\n25k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 1.12, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product E\n25k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": 0.95, "Q3 26 estimate": null, "above": null, "below": null},
 {"group": "Product A\n960k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": null, "Q3 26 estimate": 1.03, "above": null, "below": null},
 {"group": "Product C\n180k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": null, "Q3 26 estimate": 0.99, "above": null, "below": null},
 {"group": "Product D\n60k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": null, "Q3 26 estimate": 1.04, "above": null, "below": null},
 {"group": "Product B\n420k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": null, "Q3 26 estimate": null, "above": 1.08, "below": null},
 {"group": "Product E\n25k member months", "low": null, "Expected range (90%)": null, "Q4 25 to Q2 26": null, "Q3 26 estimate": null, "above": null, "below": 0.78},
];

export const basisLine = "Incurred claims against the pricing expected for each segment, paid through Oct 2026; Q3 26 is mostly IBNR, so it is an estimate. The range is wider where a segment has fewer member months. Sample values.";

export const notesText = `
- Each row is indexed to its own expected (100%), so small and large segments compare fairly; the range bar shows how much noise to expect at that size.
- The current period takes the estimate style (\`var(--tint)\` fill, dashed \`var(--blue)\` border) because it is mostly IBNR; its label says "est." too.
- Values outside the range are one series, each point coloured for its direction and labelled in words, so they read without colour.
`;

export default (rows, h) => {
  const segs = rows.filter(r => r[low] != null);                       // one row per segment: its expected range
  const pts = c => c ? rows.filter(r => r[c] != null) : [];            // one row per point
  const top = { show: true, position: "top", fontSize: 14 };
  const outside = (c, name, color, words) => c && pts(c).length && { type: "scatter", name, symbol: "diamond", symbolSize: 24, z: 6,
    itemStyle: { color, borderColor: "var(--paper)", borderWidth: 2 },
    label: { ...top, distance: 4, fontWeight: 700, color, formatter: p => h.format(p.value[0], format) + words },
    data: pts(c).map(r => [r[c], r[label]]) };
  return {
    legend: { top: 0, left: 0, itemGap: 16, data: [{ name: h.title(range), icon: "rect" }, { name: h.title(earlier), icon: "circle" },
      estimate && { name: h.title(estimate), icon: "circle" }, above && { name: "Outside, unfavourable", icon: "diamond" }, below && { name: "Outside, favourable", icon: "diamond" }].filter(Boolean) },
    grid:  { left: 8, right: 150, top: 44, bottom: 34, containLabel: true },
    xAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) },
      name: "Actual claims as % of expected (A/E)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "category", inverse: true, axisLabel: { fontSize: 14, lineHeight: 18 }, data: segs.map(r => r[label]) },
    series: [
      { type: "bar", stack: "range", silent: true, barWidth: 20, itemStyle: { opacity: 0 }, data: segs.map(r => r[low]) },
      { type: "bar", stack: "range", name: h.title(range), barWidth: 20, itemStyle: { color: "var(--chart-muted)" }, data: segs.map(r => r[range]),
        markLine: { silent: true, symbol: "none", lineStyle: { color: "var(--navy)", type: "solid", width: 1.5 },
          label: { position: "start", color: "var(--navy)", formatter: "Expected " + h.format(1, format) }, data: [{ xAxis: 1 }] } },
      { type: "scatter", name: h.title(earlier), symbolSize: 10, z: 4, itemStyle: { color: "var(--paper)", borderColor: "var(--muted)", borderWidth: 1.5 },
        data: pts(earlier).map(r => [r[earlier], r[label]]) },
      estimate && { type: "scatter", name: h.title(estimate), symbolSize: 20, z: 5,
        itemStyle: { color: "var(--tint)", borderColor: "var(--blue)", borderWidth: 2.5, borderType: "dashed" },
        label: { ...top, distance: 6, fontWeight: 600, color: "var(--blue)", formatter: p => h.format(p.value[0], format) + " est." },
        data: pts(estimate).map(r => [r[estimate], r[label]]) },
      outside(above, "Outside, unfavourable", "var(--bad)", " est., above range"),
      outside(below, "Outside, favourable", "var(--good)", " est., below range"),
    ].filter(Boolean),
  };
};
