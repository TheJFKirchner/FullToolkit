// AN-07 basis-morph, copied from the design library. Edit freely.
// Use for an animated chart, placed whole (a motion moves a chart the project already has): monthly claims by incurred month that start as paid to date, where recent months look low, then the IBNR estimate rises on top of each month to the completed view, so the reader sees the dip is unpaid claims, not lower cost.
// data: period (text, one); paid (number, one); ibnr (number, one); completed (number, one)
// recipe: One row per period (months); ibnr: the estimate not yet paid for each period (0 for complete periods); completed: paid plus ibnr, the label on each bar; the chart shows paid, then paid plus ibnr
// attaches: chart
// fits: deck, report
// from: james-themes
const file      = "sample";
const period    = "period";
const paid      = "paid";
const ibnr      = "ibnr";
const completed = "completed";
const format    = "${v}M";

/* The estimate sits on top of paid, dashed; its label reads paid plus estimate. */

export const css = `
/* The bars move through an ECharts update (700ms, eased) run by item-js; no CSS motion. */
.stage { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.stage .chart { flex: 1; min-height: 0; }
.key { display: flex; gap: 16px; font-size: 13px; color: var(--muted); align-items: center; }
.key i { display: inline-block; width: 14px; height: 14px; margin-right: 6px; vertical-align: -2px; background: var(--blue); }
.key i.est { background: var(--tint); border: 1.5px dashed var(--blue); box-sizing: border-box; }
.ctl { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
`;

export const sample = [
 {"period": "Jan", "paid": 4.2, "ibnr": 0, "completed": 4.2},
 {"period": "Feb", "paid": 4.1, "ibnr": 0.1, "completed": 4.2},
 {"period": "Mar", "paid": 4.3, "ibnr": 0.1, "completed": 4.4},
 {"period": "Apr", "paid": 4, "ibnr": 0.3, "completed": 4.3},
 {"period": "May", "paid": 3.4, "ibnr": 0.9, "completed": 4.3},
 {"period": "Jun", "paid": 2.1, "ibnr": 2.3, "completed": 4.4},
];

export const keyHtml = `
<div class="key"><span><i></i>Paid</span><span><i class="est"></i>Estimate not yet paid (IBNR)</span></div>
`;

export const basisLine = "Sample values &middot; label is paid plus estimate";

export const motionJs = `
/* Paid to date, then completed: plays "paid to date" (recent months look low), then after 1100ms the IBNR estimate rises
   on top of each month (700ms) to the completed view. The buttons switch by hand. The chart as drawn is the completed view. */
(function () {
  var box = document.querySelector('[data-visual]'), cur = 'completed', timer;
  var hd = ItemHost.header(box.querySelector('script[type="text/x-visual"]').textContent), rows = ItemHost.rows(box)[hd.file] || [], k = hd.consts;
  var paid = rows.map(function (r) { return r[k.paid]; }), ibnr = rows.map(function (r) { return r[k.ibnr]; });
  var views = { todate: ibnr.map(function () { return 0; }), completed: ibnr }, names = { todate: 'Paid to date', completed: 'Completed' };
  var ctl = document.createElement('div'), buttons;
  ctl.className = 'ctl';
  ctl.innerHTML = '<div class="lib-seg" role="group" aria-label="Basis">' + Object.keys(names).map(function (n) { return '<button type="button" aria-pressed="false" data-view="' + n + '">' + names[n] + '</button>'; }).join('') + '</div>';
  box.parentNode.insertBefore(ctl, box);
  var key = box.parentNode.querySelector('.key'); if (key) ctl.appendChild(key);   /* the key sits beside the toggle */
  buttons = Array.prototype.slice.call(ctl.querySelectorAll('button'));

  function show(name, move) {
    cur = name;
    if (ItemEngine.chart(box)) ItemEngine.chart(box).setOption({
      animation: move, animationDurationUpdate: 700, animationEasingUpdate: 'cubicInOut',
      series: [{ data: paid }, { data: views[name].map(function (e, i) { return { value: e, itemStyle: { borderWidth: e ? 1.5 : 0 }, label: { formatter: ItemHost.format((paid[i] || 0) + e, k.format) } }; }) }]
    });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === name)); });
  }
  function play() {
    clearTimeout(timer);
    if (!ItemEngine.motion()) return show('completed', false);   /* reduced motion: no autoplay */
    show('todate', false);
    timer = setTimeout(function () { show('completed', true); }, 1100);
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { clearTimeout(timer); ItemEngine.force(); show(b.getAttribute('data-view'), true); }); });   /* explicit: always moves */
  addEventListener('item:replay', play);   /* the engine's public hook: load, Replay button, index */
  addEventListener('item:draw', function () { show(cur, false); });   /* a theme or resize redraws: put the chosen state back */
  play();
})();
`;

export const wrapHtml = {
  box: " class=\"chart\"",
  before: "<div class=\"lib-panel stage\">\n<h2>Recent months look low only because they are not yet paid</h2>\n<p class=\"cap\">Claims $M by incurred month &middot; paid through Jun, completed with the IBNR estimate from completion factors</p>",
  basisClass: "lib-source",
  after: "</div>",
};

export default (rows, h) => ({
  xAxis: { type: "category", data: rows.map(r => r[period]) },
  yAxis: { type: "value", axisLabel: { formatter: h.fmt(format) } },
  grid: { left: 8, right: 8, top: 30, bottom: 8, containLabel: true },
  series: [
    { type: "bar", name: h.title(paid), stack: "c", barWidth: "56%", itemStyle: { color: "var(--blue)" }, data: rows.map(r => r[paid]) },
    {
      type: "bar", name: h.title(completed), stack: "c", label: { show: true, position: "top" },
      itemStyle: { color: "var(--tint)", borderColor: "var(--blue)", borderWidth: 1.5, borderType: "dashed" },
      data: rows.map(r => ({ value: r[ibnr], itemStyle: { borderWidth: r[ibnr] ? 1.5 : 0 }, label: { formatter: h.format(r[completed], format) } })),
    },
  ],
});
