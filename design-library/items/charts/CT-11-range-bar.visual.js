// CT-11 range-bar, copied from the design library. Edit freely.
// Use for showing where a selected figure sits within a reasonable range and how wide the uncertainty is, such as the IBNR reserve against its low-to-high range; draws one grey bar from low to high on a value axis, the central estimate as a dashed line and the selected estimate as a solid blue line.
// data: label (text, one); low (number, one); range (number, one); central (figure, optional); selected (figure, optional); over (figure, optional)
// recipe: range: high minus low; over: selected over central minus 1, a fraction (0.024)
// from: presentation
const file        = "sample";
const label       = "group";
const low         = "low";
const range       = "range";
const central     = "central";     // a figure: a dashed line; null draws none
const selected    = "selected";    // a figure: a solid blue line; null draws none
const over        = "over";        // a figure: selected against central, a fraction (0.024), shown after the selected label; null: none
const format      = "$short";
const over_format = "+.1%";

export const sample = [
 {"group": "Range", "low": 118000000, "range": 20000000, "central": 126000000, "selected": 129000000, "over": 0.024},
];

export const basisLine = "IBNR for incurral months through Sep 2026, paid through Oct 2026. Range from completion-factor, PMPM and Bornhuetter-Ferguson methods; selected includes a margin for adverse deviation. Sample values.";

export const notesText = `
- A range is drawn as a range, never as two bars. The invisible first bar lifts it to the low end.
- The low and high labels are one-pixel \`markPoint\`s at the ends, not labels on the bars: a label on the invisible bar is invisible too.
- Central dashed, selected solid in blue.
`;

export default (rows, h) => {
  const cen = h.first(rows, central), sel = h.first(rows, selected), ov = h.first(rows, over);
  const lo = Math.min(...rows.map(r => r[low])), hi = Math.max(...rows.map(r => r[low] + r[range]));   // only places the axis ends
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw);
  const end = (x, y, position, text) => ({ coord: [x, y], label: { position, distance: 10, formatter: text } });
  return {
    grid:  { left: 30, right: 30, top: 56, bottom: 60, containLabel: true },
    xAxis: { type: "value", min: Math.floor((lo - (hi - lo) * 0.4) / step) * step, max: Math.ceil((hi + (hi - lo) * 0.35) / step) * step, interval: step,
      axisLabel: { formatter: h.fmt(format) },
      name: "IBNR reserve at the Oct 2026 valuation ($M)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "category", data: rows.map(r => r[label]), show: false },
    series: [
      { type: "bar", stack: "range", silent: true, itemStyle: { opacity: 0 }, data: rows.map(r => r[low]) },
      { type: "bar", stack: "range", name: h.title(range), barWidth: 46, itemStyle: { color: "var(--chart-muted)" }, data: rows.map(r => r[range]),
        markPoint: { silent: true, symbol: "rect", symbolSize: 1, itemStyle: { color: "transparent" }, label: { show: true, fontSize: 16, color: "var(--muted)" },
          data: [
            ...rows.map(r => end(r[low], r[label], "left", "Low\n" + h.format(r[low], format))),
            ...rows.map(r => end(r[low] + r[range], r[label], "right", "High\n" + h.format(r[low] + r[range], format))),
            cen == null ? null : { coord: [cen, rows[0][label]], label: { position: "bottom", distance: 40, formatter: h.title(central) + " " + h.format(cen, format),
              color: "var(--muted)", backgroundColor: "var(--paper)", padding: [2, 6] } },
          ].filter(Boolean) },
        markLine: { symbol: "none", silent: true, data: [
          cen == null ? null : { xAxis: cen, lineStyle: { color: "var(--muted)", type: "dashed", width: 2 }, label: { show: false } },
          sel == null ? null : { xAxis: sel, lineStyle: { color: "var(--blue)", type: "solid", width: 4 },
            label: { position: "end", color: "var(--blue)", fontWeight: 600, fontSize: 17,
              formatter: h.title(selected) + " " + h.format(sel, format) + (ov == null ? "" : " (" + h.format(ov, over_format) + " over " + h.title(central).toLowerCase() + ")") } },
        ].filter(Boolean) } },
    ],
  };
};
