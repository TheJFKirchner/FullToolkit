// TB-05 rate-walk, copied from the design library. Edit freely.
// Use for showing how a renewal rate was reached: experience PMPM, then each adjustment with its basis, factor and signed dollar step, a running total that ties to the cent and an inline walk bar, ending in the required premium and the rate action against current.
// data: title (figure, optional); caption (figure, optional); step (text, one); basis (text, one); factor (text, optional); change (text, one); running (number, one); walk-left (number, one); walk-width (number, one); direction (text, one); required-change (figure, optional); required (figure, optional); action-basis (figure, optional); action-change (figure, optional); action (figure, optional); current-bar (figure, optional); scale-low (figure, optional); scale-high (figure, optional)
// recipe: basis: a^b raises b; walk-left, walk-width, current-bar: % of the walk scale (width 0: a tick); direction: up or dn
// frames: any
// from: design-library
const file = "sample";
const title = "title";
const caption = "caption";
const step = "step";
const basis = "basis";
const factor = "factor";
const change = "change";
const running = "running";
const walk_left = "walk_left";
const walk_width = "walk_width";
const direction = "direction";
const required_change = "required_change";
const required = "required";
const action_basis = "action_basis";
const action_change = "action_change";
const action = "action";
const current_bar = "current_bar";
const scale_low = "scale_low";
const scale_high = "scale_high";

export const css = `
.rw { min-width: 820px; }
.rw th, .rw td { white-space: nowrap; }
.rw td.basis { color: var(--card-muted, var(--muted)); }
.rw td.run { font-weight: 600; }
.rw .wk { text-align: left; width: 150px; padding-right: 2px; }
.walk { position: relative; overflow: hidden; display: block; width: 150px; height: 16px; background: var(--tbl-rule); }
.walk i { position: absolute; top: 2px; height: 12px; background: var(--blue); }
.walk i.dn { background: var(--teal); }
.walk b { position: absolute; top: -3px; width: 3px; height: 22px; background: var(--card-ink, var(--navy)); }
.walk b.cur { background: var(--card-muted, var(--muted)); }
.rw tr.res td { border-top: 1px solid var(--tbl-rule-strong); }
.rw tr.res td:first-child { box-shadow: inset 4px 0 0 var(--blue); }
.rw tr.res td.basis { font-weight: 400; }
.rw tr.res td.act { font: var(--heading-weight) 1.5em var(--heading-font); }
.axis { display: flex; justify-content: space-between; width: 150px; margin-top: 2px; letter-spacing: 0; text-transform: none; color: var(--card-muted, var(--muted)); font-weight: 600; }
`;

export const sample = [
 {"title": "Required premium is 5.3% above current; trend adds $36.54", "caption": "Renewal rate build-up, $ PMPM; each factor or step applies to the running total above it, rounded to the cent", "step": "Experience claims", "basis": "Incurred 12 months, completed", "factor": null, "change": null, "running": 400, "walk_left": 16.67, "walk_width": 0, "direction": "up", "required_change": "+89.85", "required": 489.85, "action_basis": "Against current premium, $465.00", "action_change": "+24.85", "action": "+5.3%", "current_bar": 70.83, "scale_low": "$380", "scale_high": "$500"},
 {"step": "Trend", "basis": "6.0% a year, 18 months: 1.06^1.5", "factor": "1.09134", "change": "+36.54", "running": 436.54, "walk_left": 16.67, "walk_width": 30.45, "direction": "up"},
 {"step": "Plan design change", "basis": "Higher cost sharing", "factor": "0.98500", "change": "−6.55", "running": 429.99, "walk_left": 41.66, "walk_width": 5.46, "direction": "dn"},
 {"step": "Large claim pooling, net", "basis": "−$12.00 over $250K, +$9.00 charge", "factor": null, "change": "−3.00", "running": 426.99, "walk_left": 39.16, "walk_width": 2.5, "direction": "dn"},
 {"step": "Credibility blend", "basis": "80% experience, 20% manual at $450.00", "factor": null, "change": "+4.60", "running": 431.59, "walk_left": 39.16, "walk_width": 3.83, "direction": "up"},
 {"step": "Retention", "basis": "Admin and margin, 13.5% of claims", "factor": "1.13500", "change": "+58.26", "running": 489.85, "walk_left": 42.99, "walk_width": 48.55, "direction": "up"},
];

export const basisLine = "Trend from experience midpoint to rating midpoint &middot; walk: blue raises, teal lowers, dark tick total, grey tick current &middot; sample values";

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
  const fx = v => v == null ? "" : v.toFixed(2), first = c => c == null ? null : h.first(rows, c), round = v => Math.round(v * 100) / 100;
  const last = rows[rows.length - 1], end = round(last[walk_left] + last[walk_width]);
  const cur = first(current_bar), lead = 1;
  const sup = t => { const m = /^(.*?)\^(\S+)(.*)$/.exec(t || ""); return m ? h.html`${m[1]}<sup>${m[2]}</sup>${m[3]}` : t; };
  return h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>${first(title)}</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">${first(caption)}</p>
<div class="tw" style="overflow-x: auto">
<table class="lib-table rw">
<thead><tr><th class="left">Step</th><th class="left">Basis</th><th>Factor</th><th>Change ($)</th><th>Running ($)</th><th class="wk">Walk<span class="axis"><span>${first(scale_low)}</span><span>${first(scale_high)}</span></span></th></tr></thead>
<tbody>${rows.map((r, i) => h.html`<tr class="${i === lead ? "on" : ""}"><td class="left">${r[step]}</td><td class="left basis">${sup(r[basis])}</td><td>${factor ? r[factor] : ""}</td><td>${r[change]}</td><td class="run">${fx(r[running])}</td><td class="wk"><span class="walk">${r[walk_width] ? h.html`<i class="${r[direction] === "dn" ? "dn" : ""}" style="left: ${r[walk_left]}%; width: ${r[walk_width]}%;"></i>` : h.html`<b style="left: ${r[walk_left]}%;"></b>`}</span></td></tr>`)}</tbody>
<tfoot>
<tr><td class="left">Required premium</td><td colspan="2"></td><td>${first(required_change)}</td><td>${fx(first(required))}</td><td class="wk"><span class="walk"><b style="left: ${end}%;"></b></span></td></tr>
<tr class="res"><td class="left">Rate action</td><td class="left basis" colspan="2">${first(action_basis)}</td><td>${first(action_change)}</td><td class="act">${first(action)}</td><td class="wk"><span class="walk">${cur == null ? "" : h.html`<i style="left: ${cur}%; width: ${round(end - cur)}%;"></i><b class="cur" style="left: ${cur}%;"></b>`}<b style="left: ${end}%;"></b></span></td></tr>
</tfoot>
</table>
</div>
</div>`;
};
