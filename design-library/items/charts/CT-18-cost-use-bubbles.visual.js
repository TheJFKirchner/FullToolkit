// CT-18 cost-use-bubbles, copied from the design library. Edit freely.
// Use for seeing which categories drive one group's trend, such as service categories within one product, through price, through use, or both; draws bubbles placed by change in utilisation and change in unit cost, sized by PMPM with the PMPM printed on each label, quadrant labels and a diagonal at the pricing trend, the categories past it in blue.
// data: x (number, one); y (number, one); size (number, one); name (text, one); trend (figure, optional)
// recipe: x: change in use (utilisation), y: change in unit cost, both as fractions; size: the amount the bubble area shows (printed on its label); trend: the pricing trend as a fraction (0.06): the diagonal where x + y equals it, the points past it in blue
// from: design-library
const file        = "sample";
const x           = "measure_x";
const y           = "measure_y";
const size        = "measure_size";
const name        = "group";
const trend       = "pricing_trend";   // a figure: the diagonal where x + y equals it, named by its column; blue: the points past it; null: no diagonal, blue above the average
const x_format    = ".0%";
const y_format    = ".0%";
const size_format = "$,";

export const sample = [
 {"group": "Inpatient", "measure_x": 0.01, "measure_y": 0.075, "measure_size": 140, "pricing_trend": 0.06},
 {"group": "Outpatient", "measure_x": 0.055, "measure_y": 0.04, "measure_size": 100, "pricing_trend": 0.06},
 {"group": "Professional", "measure_x": 0.02, "measure_y": 0.03, "measure_size": 110, "pricing_trend": 0.06},
 {"group": "Pharmacy", "measure_x": 0.03, "measure_y": 0.085, "measure_size": 120, "pricing_trend": 0.06},
 {"group": "Emergency", "measure_x": -0.02, "measure_y": 0.065, "measure_size": 25, "pricing_trend": 0.06},
 {"group": "Imaging", "measure_x": 0.04, "measure_y": 0.01, "measure_size": 40, "pricing_trend": 0.06},
];

export const basisLine = "Product A, allowed claims Jan to Sep 2026 on the same months of 2025, by service category, paid through Oct 2026 with IBNR. Bubble area is 2026 allowed PMPM, printed on each label. Categories above the dashed diagonal (in blue) are growing faster than the 6% pricing trend. Sample values.";

export const notesText = `
- One product per chart (or one panel per product, same axes): two products on one plot double the labels and hide the reading.
- Each point is \`[x, y, size, name]\`; the continuous \`visualMap\` scales its symbol with the size column, and printing the size on the label replaces a size key.
- Quadrant names are \`markArea\` labels on transparent areas. Blue marks the categories whose change in cost plus use is above the average; replace that rule with your pricing trend if you have one.
`;

export default (rows, h) => {
  const ends = c => { const v = rows.map(r => r[c]), lo = Math.min(0, ...v), hi = Math.max(0, ...v), p = (hi - lo) * 0.12; return [Math.floor((lo - p) * 50) / 50, Math.ceil((hi + p) * 50) / 50]; };   // axis ends, zero inside, on whole 2% steps
  const [x0, x1] = ends(x), [y0, y1] = ends(y);
  const t = h.first(rows, trend);
  const cut = t != null ? t : rows.reduce((s, r) => s + r[x] + r[y], 0) / rows.length;   // blue: past the diagonal (or the average)
  const sizes = rows.map(r => r[size]);
  const zone = (a, b, position, text) => [{ coord: a, label: { show: true, position, formatter: text, color: "var(--muted)", fontSize: 13 }, itemStyle: { color: "transparent" } }, { coord: b }];
  const da = Math.max(x0, t - y1), db = Math.min(x1, t - y0);   // the diagonal, kept inside the axes
  const diagonal = t == null ? [] : [[{ coord: [da, t - da], lineStyle: { type: "dashed", width: 1.5, color: "var(--navy)" },
    label: { show: true, position: "start", formatter: "Cost + use = " + h.format(t, x_format) + "\n(" + h.title(trend).toLowerCase() + ")", color: "var(--navy)", fontSize: 13, lineHeight: 17 } },
    { coord: [db, t - db] }]];
  return {
    grid:  { left: 8, right: 30, top: 40, bottom: 34, containLabel: true },
    xAxis: { type: "value", min: x0, max: x1, splitLine: { show: true }, axisLine: { show: false, onZero: false }, axisLabel: { formatter: h.fmt(x_format) },
      name: "Change in utilisation per thousand members, 2026 on 2025 (%)", nameLocation: "middle", nameGap: 34, nameTextStyle: { color: "var(--muted)", fontSize: 13 } },
    yAxis: { type: "value", min: y0, max: y1, axisLine: { onZero: false }, axisLabel: { formatter: h.fmt(y_format) },
      name: "Change in unit cost (%)", nameLocation: "end", nameGap: 16, nameTextStyle: { color: "var(--muted)", fontSize: 13, align: "left" } },
    visualMap: { show: false, type: "continuous", dimension: 2, seriesIndex: 0, min: Math.min(...sizes), max: Math.max(...sizes), inRange: { symbolSize: [18, 40] } },
    series: [{
      type: "scatter", name: h.title(size), z: 5, itemStyle: { opacity: 0.9, borderColor: "var(--paper)", borderWidth: 1.5 },
      label: { show: true, fontSize: 13, distance: 6, lineHeight: 16, rich: { n: { fontWeight: 600, fontSize: 13 } },
        formatter: p => "{n|" + p.value[3] + "}\n" + h.format(p.value[2], size_format) + " PMPM" },
      data: rows.map(r => { const hot = r[x] + r[y] > cut;
        return { value: [r[x], r[y], r[size], r[name]], itemStyle: { color: hot ? "var(--blue)" : "var(--muted)" },
          label: { position: r[x] < 0 ? "left" : hot ? "right" : r[y] < (y0 + y1) / 4 ? "left" : "bottom", color: hot ? "var(--ink)" : "var(--muted)" } }; }),
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: "var(--muted)", type: "solid", width: 1 }, data: [{ xAxis: 0 }, { yAxis: 0 }, ...diagonal] },
      markArea: { silent: true, data: [
        zone([0, y1], [x1, 0], "insideTopRight", "Cost and use both up"), zone([x0, y1], [0, 0], "insideTopLeft", "Cost-led"),
        zone([0, 0], [x1, y0], "insideBottomRight", "Use-led"), zone([x0, 0], [0, y0], "insideBottomLeft", "Both down") ] },
    }],
  };
};
