// MO-02 grow, copied from the design library. Edit freely.
// Use for a bar or column chart that should rise from zero once, as it comes into view, stacked bars included; the finished chart is exactly the one drawn without it.
// fits: bar and column charts, stacked or not (a bar series in any ECharts chart); meter bars in cards and tables
// settings: none
// sample: {"on_item":"CT-34","settings":{}}
// Bars and columns rise from zero; the chart ends as it was drawn. The runtime calls this once, as the chart scrolls into view.
(function () {
const ms = 1100;
window.__motions = window.__motions || {};
window.__motions["grow"] = function (box, ctx) {
  const isBar = s => s.type === "bar";
  const charts = (ctx.charts && ctx.charts.length ? ctx.charts : [ctx.chart]).filter(Boolean).filter(c => (c.getOption().series || []).some(isBar));
  charts.forEach(c => {
    const o = c.getOption();
    c.clear();
    c.setOption(Object.assign({}, o, { animation: true, animationDuration: ms, animationEasing: "cubicOut",
      series: o.series.map(s => Object.assign({}, s, { animation: isBar(s) })) }), true);
  });
  /* meter bars in HTML (a card or table): width from zero to the width they carry */
  const meters = Array.from(box.querySelectorAll(".lib-meter b, [data-grow]")).filter(el => el.style.width);
  meters.forEach(el => { el._to = el.style.width; el.style.width = "0%"; });
  const t0 = performance.now(), ease = k => 1 - Math.pow(1 - k, 3);
  const step = now => {
    const k = Math.min(1, (now - t0) / ms);
    meters.forEach(el => { el.style.width = (parseFloat(el._to) * ease(k)) + (el._to.replace(/[\d.]+/, "") || "%"); });
    if (k < 1) requestAnimationFrame(step); else meters.forEach(el => { el.style.width = el._to; });
  };
  if (meters.length) requestAnimationFrame(step);
  setTimeout(() => { charts.forEach(c => { if (!c.isDisposed()) c.setOption({ animation: false }); }); ctx.done(); }, ms + 150);
};
})();
