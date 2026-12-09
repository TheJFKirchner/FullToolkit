// AN-03 year-stepper, copied from the design library. Edit freely.
// Use for an animated chart, placed whole (a motion moves a chart the project already has): one line against the one before it, stepping through the series once on load or by their buttons (such as monthly PMPM for each year against the year before), so the line moves while its seasonal shape stays visible.
// data: period (text, one); series (number, one or more)
// recipe: period: the points along each line (calendar months for seasonality), one row each; series: one column per line to step through, oldest first (such as one per year), its title labels the buttons and the line; the first is only the baseline for the second
// attaches: chart
// fits: deck, report
// from: design-library
const file   = "sample";
const period = "period";
const series = ["2021", "2022", "2023", "2024"];   // one column per year, oldest first: named by its column
const format = "$,";

/* The last two columns are drawn: the chosen line and the one before it. The motion script steps through the others. */

export const css = `
/* The chart moves through ECharts update animation (700ms, eased) driven by item-js; no CSS motion. */
.stage { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.stage .chart { flex: 1; min-height: 0; }
.ctl { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 4px; }
.readout { margin: 0 16px 0 0; font-size: 15px; color: var(--muted); font-variant-numeric: tabular-nums; }
.readout b { font: var(--heading-weight) 22px var(--heading-font); color: var(--navy); }
`;

export const sample = [
 {"2021": 372, "2022": 394, "2023": 410, "2024": 439, "period": "Jan"},
 {"2021": 365, "2022": 381, "2023": 407, "2024": 429, "period": "Feb"},
 {"2021": 388, "2022": 407, "2023": 429, "2024": 459, "period": "Mar"},
 {"2021": 380, "2022": 403, "2023": 421, "2024": 444, "period": "Apr"},
 {"2021": 384, "2022": 400, "2023": 427, "2024": 451, "period": "May"},
 {"2021": 378, "2022": 398, "2023": 416, "2024": 448, "period": "Jun"},
 {"2021": 374, "2022": 393, "2023": 418, "2024": 438, "period": "Jul"},
 {"2021": 388, "2022": 405, "2023": 430, "2024": 459, "period": "Aug"},
 {"2021": 382, "2022": 404, "2023": 421, "2024": 449, "period": "Sep"},
 {"2021": 396, "2022": 416, "2023": 440, "2024": 462, "period": "Oct"},
 {"2021": 402, "2022": 421, "2023": 448, "2024": 473, "period": "Nov"},
 {"2021": 420, "2022": 443, "2023": 464, "2024": 495, "period": "Dec"},
];

export const basisLine = "Sample values";

export const motionJs = `
/* Stepper: plays through the series once, oldest first (900ms apart, each move 700ms); the buttons step by hand; one
   button for every column after the first. The chart as drawn holds the last series. Reduced motion: no autoplay;
   Replay, Play through and the buttons still move the line. */
(function () {
  var box = document.querySelector('[data-visual]'), timers = [];
  var hd = ItemHost.header(box.querySelector('script[type="text/x-visual"]').textContent), rows = ItemHost.rows(box)[hd.file] || [];
  var cols = [].concat(hd.consts.series), steps = cols.slice(1), cur = steps[steps.length - 1], pmpm = {}, name = ItemHost.core.title;
  cols.forEach(function (c) { pmpm[c] = rows.map(function (r) { return r[c]; }); });
  var ctl = document.createElement('div');
  ctl.className = 'ctl';
  ctl.innerHTML = '<p class="readout" aria-live="polite"><b></b> &nbsp;<span class="lib-delta"></span></p><div class="lib-seg" role="group" aria-label="Line shown">'
    + steps.map(function (c) { return '<button type="button" aria-pressed="false" data-col="' + c + '">' + name(c) + '</button>'; }).join('')
    + '</div><button type="button" class="lib-btn sec">Play through</button>';
  box.parentNode.insertBefore(ctl, box);
  var buttons = Array.prototype.slice.call(ctl.querySelectorAll('.lib-seg button')), avg = function (a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; };

  function show(c, move) {
    var prev = cols[cols.indexOf(c) - 1], a = avg(pmpm[c]), chg = (a / avg(pmpm[prev]) - 1) * 100, delta = ctl.querySelector('.lib-delta');
    cur = c;
    if (ItemEngine.chart(box)) ItemEngine.chart(box).setOption({
      animation: move, animationDurationUpdate: 700, animationEasingUpdate: 'cubicInOut',
      series: [{ name: name(prev), data: pmpm[prev], endLabel: { formatter: name(prev) } }, { name: name(c), data: pmpm[c], endLabel: { formatter: name(c) } }]
    });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-col') === c)); });
    ctl.querySelector('b').textContent = name(c) + ' average ' + ItemHost.format(a, hd.consts.format);
    delta.className = 'lib-delta ' + (chg > 0 ? 'bad' : 'good');
    delta.textContent = (chg > 0 ? '▲ ' : '▼ ') + Math.abs(chg).toFixed(1) + '% on ' + name(prev);
  }
  function stop() { timers.forEach(clearTimeout); timers = []; }
  function play() {
    stop();
    if (!ItemEngine.motion()) return show(steps[steps.length - 1], false);   /* reduced motion: no autoplay */
    show(steps[0], false);
    steps.slice(1).forEach(function (c, i) { timers.push(setTimeout(function () { show(c, true); }, 900 * (i + 1))); });
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { stop(); ItemEngine.force(); show(b.getAttribute('data-col'), true); }); });   /* explicit: always moves */
  ctl.querySelector('.lib-btn').addEventListener('click', function () { ItemEngine.play(); });   /* explicit: always plays */
  addEventListener('item:replay', play);   /* the engine's public hook: load, Replay button, index */
  addEventListener('item:draw', function () { show(cur, false); });   /* a theme or resize redraws: put the chosen state back */
  play();
})();
`;

export const wrapHtml = {
  box: " class=\"chart\"",
  before: "<div class=\"lib-panel stage\">\n<h2>Same seasonal shape each year, 5% to 6% higher</h2>\n<p class=\"cap\">PMPM by incurred month &middot; solid line is the chosen series, dashed is the one before</p>",
  basisClass: "lib-source",
  after: "</div>",
};

export default (rows, h) => ({
  xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[period]) },
  yAxis: { type: "value", scale: true, axisLabel: { formatter: h.fmt(format) } },
  grid: { left: 8, right: 84, top: 16, bottom: 8, containLabel: true },
  series: series.slice(-2).map((c, i) => ({
    type: "line", name: h.title(c), data: rows.map(r => r[c]),
    itemStyle: { color: i ? "var(--blue)" : "var(--chart-muted)" },
    lineStyle: i ? { width: 4 } : { type: "dashed", width: 2 },
    showSymbol: !!i, symbolSize: 7,
    endLabel: { show: true, formatter: h.title(c), color: i ? "var(--blue)" : "var(--muted)", fontWeight: i ? 700 : 400 },
  })),
});
