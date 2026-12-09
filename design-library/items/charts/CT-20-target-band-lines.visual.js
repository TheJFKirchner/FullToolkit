// CT-20 target-band-lines, copied from the design library. Edit freely.
// Use for showing a rate against its target or assumption over time, such as loss ratio by product against target, or the effect of a change against a group that did not change; draws several lines against a shaded target range and a thin target line, the line that matters in blue, an event marked, the latest period dashed as an estimate and each line labelled at its end.
// data: period (text, one); group (number, one or more); estimate (number, any); target (figure, optional); band-low (figure, optional); band-high (figure, optional); event (text, optional)
// recipe: group: one column per group, empty for incomplete periods; estimate: one column per group in the same order, empty except the last complete period and the incomplete ones; band-low and band-high: the target range shaded around the target; event: the words for an event (a rate change) on the row of the period it happened in, empty elsewhere
// from: james-themes
const file      = "sample";
const period    = "period";
const group     = ["Product B", "Product A", "Product C"];                              // the first one is the line that matters (blue)
const estimate  = ["Product B estimate", "Product A estimate", "Product C estimate"];   // one per group, same order; empty list for none
const target    = "target";      // a figure: its first value draws the line; null draws none
const band_low  = "band_low";    // a figure: the bottom of the shaded target range; null: no band
const band_high = "band_high";   // a figure: its top
const event     = "event";       // the words for an event, on the row of the period it happened in (a line there); null: none
const format    = ".0%";

export const sample = [
 {"period": "Q4 24", "Product B": 0.85, "Product A": 0.83, "Product C": 0.79, "Product B estimate": null, "Product A estimate": null, "Product C estimate": null, "target": 0.84, "band_low": 0.82, "band_high": 0.86, "event": null},
 {"period": "Q1 25", "Product B": 0.86, "Product A": 0.84, "Product C": 0.8, "Product B estimate": null, "Product A estimate": null, "Product C estimate": null, "event": null},
 {"period": "Q2 25", "Product B": 0.88, "Product A": 0.85, "Product C": 0.79, "Product B estimate": null, "Product A estimate": null, "Product C estimate": null, "event": null},
 {"period": "Q3 25", "Product B": 0.89, "Product A": 0.83, "Product C": 0.81, "Product B estimate": null, "Product A estimate": null, "Product C estimate": null, "event": null},
 {"period": "Q4 25", "Product B": 0.9, "Product A": 0.84, "Product C": 0.8, "Product B estimate": null, "Product A estimate": null, "Product C estimate": null, "event": null},
 {"period": "Q1 26", "Product B": 0.87, "Product A": 0.85, "Product C": 0.81, "Product B estimate": null, "Product A estimate": null, "Product C estimate": null, "event": "Rate action +6%"},
 {"period": "Q2 26", "Product B": 0.86, "Product A": 0.84, "Product C": 0.8, "Product B estimate": 0.86, "Product A estimate": 0.84, "Product C estimate": 0.8, "event": null},
 {"period": "Q3 26 est.", "Product B": null, "Product A": null, "Product C": null, "Product B estimate": 0.88, "Product A estimate": 0.85, "Product C estimate": 0.82, "event": null},
];

export const basisLine = "Incurred claims with IBNR over earned premium, paid through Oct 2026; target 84% within a range of 82% to 86% (shaded). Q3 26 is mostly IBNR and dashed. Products differ by marker as well as shade. Sample values.";

export const notesText = `
- Each line is two series (reported, then a dashed estimate from the last reported point); the end label sits on the estimate series. The estimate lines are \`silent\` so the chart stays within the run check's four-series reading limit.
- The target is a thin dashed \`markLine\` on the first series; a target range is a \`markArea\` between two \`yAxis\` values, added by hand.
- The same item serves rolling 3, 6 and 12 month trend against the pricing assumption: one line per window, the 12-month line in blue.
`;

export default (rows, h) => {
  const tgt = h.first(rows, target), lo = h.first(rows, band_low), hi = h.first(rows, band_high);
  const events = event ? rows.filter(r => r[event] != null) : [];
  const look = [{ color: "var(--blue)", width: 4, symbol: "circle", size: 9, z: 5, text: "var(--blue)", bold: 700 },
                { color: "var(--muted)", width: 2.5, symbol: "rect", size: 8, z: 4, text: "var(--muted)", bold: 400 },
                { color: "var(--chart-muted)", width: 2.5, symbol: "triangle", size: 8, z: 3, text: "var(--muted)", bold: 400 }];
  const marks = [
    tgt == null ? null : { yAxis: tgt, lineStyle: { color: "var(--good)", type: "dashed", width: 1 },
      label: { position: "insideStartTop", formatter: h.title(target), color: "var(--good)", fontWeight: 600 } },
    ...events.map(r => ({ xAxis: r[period], lineStyle: { color: "var(--ink)", type: "solid", width: 1.5 }, label: { position: "end", formatter: r[event], fontWeight: 600 } })),
  ].filter(Boolean);
  return {
    grid:  { left: 60, right: 140, top: 44, bottom: 34, containLabel: true },
    xAxis: { type: "category", boundaryGap: false,
      data: rows.map(r => (group.every(c => r[c] == null) ? { value: r[period], textStyle: { color: "var(--muted)" } } : r[period])),   // estimate-only periods muted
      name: "Incurred quarter", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) },
      name: "Incurred loss ratio (%)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    series: group.flatMap((c, i) => {
      const s = look[i % look.length], e = estimate[i];
      return [
        { type: "line", name: h.title(c), data: rows.map(r => r[c]), symbol: s.symbol, symbolSize: s.size, z: s.z,
          lineStyle: { width: s.width, color: s.color }, itemStyle: { color: s.color },
          markLine: i > 0 || !marks.length ? undefined : { silent: true, symbol: "none", label: { show: true, color: "var(--ink)", fontSize: 13 }, data: marks },
          markArea: i > 0 || lo == null || hi == null ? undefined : { silent: true, itemStyle: { color: "var(--good)", opacity: 0.13 }, label: { show: false },
            data: [[{ yAxis: lo }, { yAxis: hi }]] } },
        e && { type: "line", name: h.title(e), data: rows.map(r => r[e]), symbol: s.symbol, symbolSize: s.size, z: s.z,
          lineStyle: { width: s.width - 0.5, type: "dashed", color: s.color }, itemStyle: { color: s.color },
          endLabel: { show: true, color: s.text, fontWeight: s.bold, formatter: p => h.title(c) + "  " + h.format(p.value, format) } },
      ].filter(Boolean);
    }),
  };
};
