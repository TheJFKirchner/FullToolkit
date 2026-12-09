// AN-04 projection-extend, copied from the design library. Edit freely.
// Use for an animated chart, placed whole (a motion moves a chart the project already has): a monthly PMPM line that draws in to the latest actual month, pauses, then extends as a dashed projection with its range opening behind it, against a monthly plan line and a full-year projected-against-plan readout, so the reader sees where actuals stop and compares like with like.
// data: title (figure, optional); caption (figure, optional); period (text, one); actual (number, one); projection (number, one); plan (number, optional); range-low (number, optional); range-width (number, optional); readout (figure, optional); tone (figure, optional); axis-start (figure, optional)
// recipe: One row per period (months); actual: empty after the latest period; projection, range-low and range-width: empty before the latest period, projection starting at the latest actual; range-width: the likely range's high minus its low; readout: the full-year line as text, **bold** and [the change] marked (**Full year:** projected $452 · plan $448 · [+$4 (0.9%)] · range $446 to $458); tone: good or bad, the change's colour
// attaches: chart
// fits: deck, report
// from: james-themes
const file         = "sample";
const title        = "title";       // a figure: the heading; null: none
const caption      = "caption";     // a figure: the line under it; null: none
const period       = "period";
const actual       = "actual";
const projection   = "projected";
const plan         = "plan";        // null: no plan line
const range_low    = "low";         // null: no range band
const range_width  = "width";
const readout      = "readout";     // a figure: the full-year line as text, **bold** and [the change] marked; null: none
const tone         = "tone";        // a figure: good or bad, the colour of the [change]; null: plain
const axis_start   = "axis_start";  // a figure: where the value axis starts; null: worked out
const format       = "$short";

/* The heading, the full-year line and the key sit above the chart (h.chart). The range is two stacked lines, the lower one
   invisible and the upper one a shaded band. */

export const css = `
/* No item motion of its own: every line series sweeps left to right at the same linear pace (1300ms across), and the
   projection and its range start 250ms later, so the line pauses at the last actual month before extending. The monthly
   plan line has no animation: it is in place from the start. */
.stage { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.stagebox, .stagebox > .visual-out { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
.stagebox .chart { flex: 1; min-height: 0; }
.readout { margin: 4px 0 0; font-size: 15px; color: var(--ink); font-variant-numeric: tabular-nums; }
.readout b { color: var(--navy); }
.key { display: flex; gap: 16px; font-size: 13px; color: var(--muted); align-items: center; }
.key i { display: inline-block; width: 22px; height: 0; margin-right: 6px; vertical-align: 3px; border-top: 4px solid var(--blue); }
.key i.est { border-top: 3px dashed var(--blue); }
.key i.rng { height: 12px; border: none; background: var(--tint); vertical-align: -1px; }
.key i.plan { border-top: 2px solid var(--navy); }
`;

export const sample = [
 {"title": "Full-year PMPM projected at $452 against a $448 plan", "caption": "PMPM by incurred month · actual through Aug, completed for run-out · band is the likely range · plan is the monthly budget", "tone": "bad", "axis_start": 400, "period": "Jan", "actual": 438, "projected": null, "plan": 432, "low": null, "width": null, "readout": "**Full year:** projected $452 · plan $448 · [▲ $4 (0.9%)] · range $446 to $458"},
 {"period": "Feb", "actual": 430, "projected": null, "plan": 428, "low": null, "width": null},
 {"period": "Mar", "actual": 452, "projected": null, "plan": 446, "low": null, "width": null},
 {"period": "Apr", "actual": 445, "projected": null, "plan": 440, "low": null, "width": null},
 {"period": "May", "actual": 450, "projected": null, "plan": 446, "low": null, "width": null},
 {"period": "Jun", "actual": 447, "projected": null, "plan": 442, "low": null, "width": null},
 {"period": "Jul", "actual": 440, "projected": null, "plan": 440, "low": null, "width": null},
 {"period": "Aug", "actual": 456, "projected": 456, "plan": 452, "low": 456, "width": 0},
 {"period": "Sep", "actual": null, "projected": 452, "plan": 448, "low": 440, "width": 24},
 {"period": "Oct", "actual": null, "projected": 462, "plan": 456, "low": 446, "width": 32},
 {"period": "Nov", "actual": null, "projected": 470, "plan": 462, "low": 450, "width": 40},
 {"period": "Dec", "actual": null, "projected": 484, "plan": 484, "low": 460, "width": 48},
];

export const basisLine = "Sample values &middot; full year is the average of 8 actual and 4 projected months, against the average monthly plan &middot; axis starts at $400";

export const wrapHtml = {
  box: " class=\"stagebox\"",
  before: "<div class=\"lib-panel stage\">",
  basisClass: "lib-source",
  after: "</div>",
};

export default (rows, h) => {
  const one = c => h.first(rows, c), t = one(tone);
  const marked = s => String(s).split(/(\*\*[^*]+\*\*|\[[^\]]+\])/).map(p => /^\*\*/.test(p) ? h.html`<b>${p.slice(2, -2)}</b>`
    : /^\[/.test(p) ? h.html`<span class="lib-delta ${t || ""}">${p.slice(1, -1)}</span>` : p);
  const sweep = { animationDuration: 1300, animationEasing: "linear" }, later = Object.assign({ animationDelay: 250 }, sweep);
  const line = (c, name, extra) => Object.assign({ type: "line", name, data: rows.map(r => r[c]), showSymbol: false }, extra);
  return h.html`
${one(title) == null ? "" : h.html`<h2>${one(title)}</h2>`}${one(caption) == null ? "" : h.html`<p class="cap">${one(caption)}</p>`}
${one(readout) == null ? "" : h.html`<p class="readout">${marked(one(readout))}</p>`}
<div class="key"><span><i></i>${h.title(actual)}</span><span><i class="est"></i>Projection</span>${range_width ? h.html`<span><i class="rng"></i>Range</span>` : ""}${plan ? h.html`<span><i class="plan"></i>Monthly plan</span>` : ""}</div>
${h.chart({
    xAxis: { type: "category", boundaryGap: false, data: rows.map(r => r[period]) },
    yAxis: { type: "value", scale: true, min: one(axis_start) == null ? undefined : one(axis_start), axisLabel: { formatter: h.fmt(format) } },
    grid: { left: 8, right: 24, top: 16, bottom: 8, containLabel: true },
    series: [
      range_low == null ? null : line(range_low, "_range low", Object.assign({ stack: "range", lineStyle: { opacity: 0 } }, later)),
      range_width == null ? null : line(range_width, "_range width", Object.assign({ stack: "range", lineStyle: { opacity: 0 }, areaStyle: { color: "var(--blue)", opacity: 0.14 } }, later)),
      plan == null ? null : line(plan, "Monthly plan", { animation: false, itemStyle: { color: "var(--navy)" }, lineStyle: { color: "var(--navy)", width: 2 } }),
      line(actual, "Actual", Object.assign({ showSymbol: true, symbolSize: 7, itemStyle: { color: "var(--blue)" }, lineStyle: { width: 4 } }, sweep)),
      line(projection, "Projection", Object.assign({ itemStyle: { color: "var(--blue)" }, lineStyle: { width: 3, type: "dashed" } }, later)),
    ].filter(Boolean),
  })}`;
};
