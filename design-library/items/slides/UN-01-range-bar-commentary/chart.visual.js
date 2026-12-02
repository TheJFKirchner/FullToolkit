// CT-11 range-bar, copied from the design library. Edit freely.
// data: label (text, one); low (number, one); range (number, one); central (figure, optional); selected (figure, optional); over (figure, optional)
// recipe: range: high minus low; over: selected over central minus 1, a fraction (0.024)
const file        = "sample";
const label       = "group";
const low         = "low";
const range       = "range";
const central     = "central_estimate";     // a figure: a dashed line; null draws none
const selected    = "carried";    // a figure: a solid blue line; null draws none
const over        = null;        // a figure: selected against central, a fraction (0.024), shown after the selected label; null: none
const format      = "${v}m";
const over_format = "+.1%";

export default (rows, h) => {
  const cen = h.first(rows, central), sel = h.first(rows, selected), ov = h.first(rows, over);
  const lo = Math.min(...rows.map(r => r[low])), hi = Math.max(...rows.map(r => r[low] + r[range]));   // only places the axis ends
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw);
  const end = (x, y, position, text) => ({ coord: [x, y], label: { position, distance: 10, formatter: text } });
  return {
    grid:  { left: 30, right: 30, top: 34, bottom: 40, containLabel: true },
    xAxis: { type: "value", min: Math.floor((lo - (hi - lo) * 0.4) / step) * step, max: Math.ceil((hi + (hi - lo) * 0.35) / step) * step, interval: step,
      show: false },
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
