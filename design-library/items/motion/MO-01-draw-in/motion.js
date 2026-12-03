// MO-01 draw-in, copied from the design library. Edit freely.
// Lines and areas draw from left to right; the chart ends as it was drawn. The runtime calls this once, as the chart scrolls into view.
(function () {
const ms = 1400;
window.__motions = window.__motions || {};
window.__motions["draw-in"] = function (box, ctx) {
  const isLine = s => s.type === "line";
  const charts = (ctx.charts && ctx.charts.length ? ctx.charts : [ctx.chart]).filter(Boolean).filter(c => (c.getOption().series || []).some(isLine));
  if (!charts.length) return ctx.done();
  charts.forEach(c => {
    const o = c.getOption();
    c.clear();
    c.setOption(Object.assign({}, o, { animation: true, animationDuration: ms, animationEasing: "cubicOut",
      series: o.series.map(s => Object.assign({}, s, { animation: isLine(s) })) }), true);
  });
  setTimeout(() => { charts.forEach(c => { if (!c.isDisposed()) c.setOption({ animation: false }); }); ctx.done(); }, ms + 150);
};
})();
