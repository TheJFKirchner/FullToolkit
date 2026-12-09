// TB-04 experience-contribution, copied from the design library. Edit freely.
// Use for explaining what drove cost trend: PMPM by service category, prior against current, with trend split into utilisation and unit cost for every row and the total, each trend coloured against the pricing assumption and a centred bar for each category's points of the total trend.
// data: title (figure, optional); caption (figure, optional); label (text, one); prior (number, one); current (number, one); trend (text, one); trend-state (text, one); utilisation (text, one); unit-cost (text, one); contribution (text, one); bar-left (number, one); bar-width (number, one); total-prior (figure, optional); total-current (figure, optional); total-trend (figure, optional); total-utilisation (figure, optional); total-unit-cost (figure, optional); total-contribution (figure, optional); total-flag (figure, optional)
// recipe: trend-state, total-flag: over or under the assumed trend; bar-left, bar-width: % of the bar scale
// frames: any
// from: design-library
const file = "sample";
const title = "title";
const caption = "caption";
const label = "service_category";
const prior = "prior";
const current = "current";
const trend = "trend";
const trend_state = "vs_trend";
const utilisation = "utilisation";
const unit_cost = "unit_cost";
const contribution = "contribution";
const bar_left = "bar_left";
const bar_width = "bar_width";
const total_prior = "total_prior";
const total_current = "total_current";
const total_trend = "total_trend";
const total_utilisation = "total_utilisation";
const total_unit_cost = "total_unit_cost";
const total_contribution = "total_contribution";
const total_flag = "total_flag";

export const css = `
.tw { overflow-x: auto; }
.ex { min-width: 780px; white-space: nowrap; }
.ex thead tr:first-child th { border-bottom: 1px solid var(--tbl-rule); text-align: center; }
.ex thead tr:first-child th.left { text-align: left; }
.ex .gap { border-left: 1.5px solid var(--tbl-rule); }
.ex .cb { text-align: left; width: 230px; }
.cbar { position: relative; display: inline-block; vertical-align: middle; width: 150px; height: 14px; margin-right: 10px; background: var(--tbl-rule); }
.cbar.blank { visibility: hidden; }
.cbar i { position: absolute; top: 0; height: 14px; background: var(--blue); }
.cbar i.neg { background: var(--teal); }
.cbar s { position: absolute; top: -4px; left: 16.67%; width: 2px; height: 22px; background: var(--card-ink, var(--navy)); }
.cpts { display: inline-block; min-width: 64px; text-align: right; font-weight: 600; }
.legend { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 0 0 4px; font-size: var(--card-note-size, 13px); color: var(--card-muted, var(--muted)); }
`;

export const sample = [
 {"title": "Outpatient and pharmacy add 4.0 of the 5.7 points of trend", "caption": "PMPM by service category, current year against prior; member months 120,000 prior and 123,000 current", "service_category": "Inpatient", "prior": 120, "current": 126, "trend": "+5.0%", "vs_trend": "under", "utilisation": "−1.0%", "unit_cost": "+6.1%", "contribution": "+1.4 pts", "bar_left": 16.67, "bar_width": 47.6, "total_prior": 420, "total_current": 444, "total_trend": "+5.7%", "total_utilisation": "+1.1%", "total_unit_cost": "+4.5%", "total_contribution": "+5.7 pts", "total_flag": "under"},
 {"service_category": "Outpatient", "prior": 90, "current": 99, "trend": "+10.0%", "vs_trend": "over", "utilisation": "+4.0%", "unit_cost": "+5.8%", "contribution": "+2.1 pts", "bar_left": 16.67, "bar_width": 71.4},
 {"service_category": "Professional", "prior": 110, "current": 112, "trend": "+1.8%", "vs_trend": "under", "utilisation": "+0.5%", "unit_cost": "+1.3%", "contribution": "+0.5 pts", "bar_left": 16.67, "bar_width": 15.9},
 {"service_category": "Pharmacy", "prior": 80, "current": 88, "trend": "+10.0%", "vs_trend": "over", "utilisation": "+3.0%", "unit_cost": "+6.8%", "contribution": "+1.9 pts", "bar_left": 16.67, "bar_width": 63.5},
 {"service_category": "Other", "prior": 20, "current": 19, "trend": "−5.0%", "vs_trend": "under", "utilisation": "−3.0%", "unit_cost": "−2.1%", "contribution": "−0.2 pts", "bar_left": 8.7, "bar_width": 7.97},
];

export const basisLine = "Incurred, three months' run-out, completed &middot; trend = (1 + utilisation) &times; (1 + unit cost) &minus; 1 &middot; total utilisation weighted by prior PMPM, unit cost includes mix &middot; sample values";

export const motionJs = `
(function () {
  function bind() {
    document.querySelectorAll('button[data-csv]').forEach(b => {
      if (b._csv) return; b._csv = true;
      b.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\\ufeff' + Array.from(b.closest('.lib-panel').querySelector('table').rows, r => Array.from(r.cells, c => '"' + c.innerText.trim().replace(/"/g, '""') + '"')).join('\\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'table.csv'; a.click(); };
    });
  }
  bind(); window.addEventListener('item:draw', bind);
})();
`;

export default (rows, h) => {
  const fx = v => v == null ? "" : v.toFixed(2), first = c => c == null ? null : h.first(rows, c), tone = { over: "lib-bad", under: "lib-good" }, lead = 1;
  return h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>${first(title) == null ? "" : first(title)}</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
${first(caption) == null ? "" : h.html`<p class="cap">${first(caption)}</p>`}
<div class="legend"><span>Trend coloured against the assumption: <b class="${tone.over}">above</b>, <b class="${tone.under}">at or below</b></span><span>Bar: points of total trend, line at zero</span></div>
<div class="tw">
<table class="lib-table ex">
<thead>
<tr><th class="left" rowspan="2">${h.title(label)}</th><th colspan="2">PMPM ($)</th><th class="gap" colspan="3">Trend</th><th class="gap cb" rowspan="2">Contribution to trend</th></tr>
<tr><th>Prior</th><th>Current</th><th class="gap">Total</th><th>Utilisation</th><th>Unit cost</th></tr>
</thead>
<tbody>${rows.map((r, i) => h.html`<tr class="${i === lead ? "on" : ""}"><td class="left">${r[label]}</td><td>${fx(r[prior])}</td><td>${fx(r[current])}</td><td class="gap t ${tone[r[trend_state]] || ""}" style="font-weight: 700;">${r[trend]}</td><td>${r[utilisation]}</td><td>${r[unit_cost]}</td><td class="gap cb"><span class="cbar"><i class="${r[bar_left] < 16.67 ? "neg" : ""}" style="left: ${r[bar_left]}%; width: ${r[bar_width]}%;"></i><s></s></span><span class="cpts">${r[contribution]}</span></td></tr>`)}</tbody>
<tfoot><tr><td class="left">Total</td>${[total_prior, total_current].map(c => h.html`<td>${fx(first(c))}</td>`)}<td class="gap t ${tone[first(total_flag)] || ""}" style="font-weight: 700;">${first(total_trend)}</td>${[total_utilisation, total_unit_cost].map(c => h.html`<td>${first(c)}</td>`)}<td class="gap cb"><span class="cbar blank"></span><span class="cpts">${first(total_contribution)}</span></td></tr></tfoot>
</table>
</div>
</div>`;
};
