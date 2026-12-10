// MO-04 focus, copied from the design library. Edit freely.
// Use for a chart where one item is the point: after a beat it stays in colour and the rest recede to grey, so the room looks at that one; it holds until Replay.
// fits: bar, column and pie charts (one category in colour), and multi-line charts (one series in colour); table rows when on is given
// settings: on (the category or series label to keep in colour; default: the largest)
// sample: {"on_item":"CT-34","settings":{"on":"Group C"}}
// After a beat one item stays in colour and the rest recede to grey (the grey is the theme chart-muted token); it holds until Replay.
(function () {
const beat = 700;
window.__motions = window.__motions || {};
window.__motions["focus"] = function (box, ctx) {
  const muted = getComputedStyle(document.documentElement).getPropertyValue("--chart-muted").trim();
  const want = ctx.settings.on == null ? "" : String(ctx.settings.on).trim().toLowerCase();
  const num = v => { v = v && typeof v === "object" && !Array.isArray(v) ? v.value : v; v = Array.isArray(v) ? v[v.length - 1] : v; return typeof v === "number" ? v : 0; };
  const c = ctx.chart, o = ctx.option;
  if (!c || !o) {   /* HTML: table rows, by the text of the first cell */
    const rows = Array.from(box.querySelectorAll("tbody tr"));
    const hit = rows.find(r => r.cells[0] && r.cells[0].textContent.trim().toLowerCase() === want);
    if (!hit) return ctx.done();
    setTimeout(() => { rows.forEach(r => { r.style.transition = "opacity .5s"; r.style.opacity = r === hit ? "" : "0.3"; }); ctx.done(); }, beat);
    return;
  }
  const series = o.series || [];
  const cat = [].concat(o.xAxis || [], o.yAxis || []).find(a => a && a.type === "category");
  const names = cat && cat.data ? cat.data.map(d => String(d && d.name != null ? d.name : d)) : null;
  const bySeries = series.findIndex(s => String(s.name).toLowerCase() === want);
  let target;   /* { seriesIndex } or { dataIndex } */
  if (bySeries !== -1 && series.length > 1 && series[bySeries].type !== "pie") target = { series: bySeries };
  else if (series[0] && series[0].type === "pie") {
    const data = series[0].data || [], at = want ? data.findIndex(d => String(d.name).toLowerCase() === want) : data.reduce((b, d, i) => num(d) > num(data[b]) ? i : b, 0);
    if (at !== -1) target = { data: at };
  } else if (names) {
    const total = i => series.reduce((a, s) => a + num((s.data || [])[i]), 0);
    const at = want ? names.findIndex(n => n.toLowerCase() === want) : names.reduce((b, n, i) => total(i) > total(b) ? i : b, 0);
    if (at !== -1) target = { data: at };
  } else if (series.length > 1) {
    const sum = s => (s.data || []).reduce((a, v) => a + num(v), 0);
    target = { series: series.reduce((b, s, i) => sum(s) > sum(series[b]) ? i : b, 0) };
  }
  if (!target) return ctx.done();
  setTimeout(() => {
    c.setOption({ series: series.map(s => ({ emphasis: { focus: target.series != null ? "series" : "self" },
      blur: { itemStyle: { color: muted, borderColor: muted }, lineStyle: { color: muted }, areaStyle: { color: muted }, label: { color: muted } } })) });
    if (target.series != null) c.dispatchAction({ type: "highlight", seriesIndex: target.series });
    else series.forEach((s, i) => c.dispatchAction({ type: "highlight", seriesIndex: i, dataIndex: target.data }));
    ctx.done();
  }, beat);
};
})();
