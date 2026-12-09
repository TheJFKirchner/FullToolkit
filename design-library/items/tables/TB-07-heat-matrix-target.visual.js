// TB-07 heat-matrix-target, copied from the design library. Edit freely.
// Use for spotting where and when a book runs over target: loss ratio by group and period (such as product and quarter) with every cell shaded by its distance from target (good below, bad above, in three steps), over-target figures in bold so the reading survives greyscale, a premium-weighted overall column and total.
// data: label (text, one); premium (number, one); period (number, one or more); overall (number, one); against (text, one); status (text, one); total-premium (figure, optional); total-overall (figure, optional); total-against (figure, optional); total-period (number, any); target (figure, optional)
// recipe: period: one column per period, as a fraction; overall: the premium-weighted figure; against: overall minus target in points with its arrow; status: bad above target, good below; total-period: the total row, one column per period
// frames: any
// from: design-library
const file = "sample";
const label = "group";
const premium = "premium";
const period = ["Q1", "Q2", "Q3", "Q4"];
const overall = "overall";
const against = "against";
const status = "status";
const total_premium = "total_premium"; // null: no total row
const total_overall = "total_overall";
const total_against = "total_against";
const total_period = ["total_1", "total_2", "total_3", "total_4"];
const target = "target"; // the target ratio, as a fraction
const premium_format = ",";
const period_format = ".1%";
const overall_format = ".1%";

export const css = `
.tw { overflow-x: auto; }
.hmx { min-width: 760px; }
.hmx th, .hmx td { white-space: nowrap; }
.hmx .yr { border-left: 1.5px solid var(--tbl-rule-strong); }
.hmx td.hm { border: 1px solid var(--tbl-rule); }
.hmx td.hm.yr { border-left: 1.5px solid var(--tbl-rule-strong); }
.hmx tbody tr:hover td.hm, .hmx tr.on td.hm { box-shadow: inset 0 2px 0 var(--blue), inset 0 -2px 0 var(--blue); }
.scale { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin: 0 0 8px; font-size: var(--card-note-size, 12px); color: var(--card-muted, var(--muted)); }
.scale .steps { display: inline-flex; }
.scale .steps span { width: 30px; height: 14px; border: 1px solid var(--tbl-rule); margin-right: -1px; }
`;

export const sample = [
 {"group": "Product A", "premium": 4000, "Q1": 0.82, "Q2": 0.84, "Q3": 0.86, "Q4": 0.83, "overall": 0.838, "against": "▼ −1.2 pts", "status": "good", "total_premium": 11500, "total_1": 0.832, "total_2": 0.844, "total_3": 0.866, "total_4": 0.853, "total_overall": 0.849, "total_against": "▼ −0.1 pts", "target": 0.85},
 {"group": "Product B", "premium": 3000, "Q1": 0.88, "Q2": 0.91, "Q3": 0.93, "Q4": 0.9, "overall": 0.905, "against": "▲ +5.5 pts", "status": "bad"},
 {"group": "Product C", "premium": 2000, "Q1": 0.8, "Q2": 0.79, "Q3": 0.82, "Q4": 0.81, "overall": 0.805, "against": "▼ −4.5 pts", "status": "good"},
 {"group": "Product D", "premium": 1500, "Q1": 0.86, "Q2": 0.84, "Q3": 0.89, "Q4": 0.92, "overall": 0.878, "against": "▲ +2.8 pts", "status": "bad"},
 {"group": "Product E", "premium": 1000, "Q1": 0.76, "Q2": 0.78, "Q3": 0.75, "Q4": 0.79, "overall": 0.77, "against": "▼ −8.0 pts", "status": "good"},
];

export const basisLine = "Incurred claims with three months' run-out, completed / earned premium &middot; year and total weighted by premium &middot; sample values";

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
  const first = c => c == null ? null : h.first(rows, c);
  const goal = first(target);
  // shade by distance from the target in three steps, good below and bad above (in bold); within one point, none
  const shade = v => {
    if (v == null || goal == null) return "";
    const d = Math.round((v - goal) * 10000) / 100, a = Math.abs(d), n = a >= 6 ? 3 : a >= 3 ? 2 : a >= 1 ? 1 : 0;
    return n ? `background: color-mix(in srgb, ${d > 0 ? h.theme.bad : h.theme.good} ${n * 16 - 2}%, transparent);${d > 0 ? " font-weight: bold;" : ""}` : "";
  };
  const lead = 1;   // the row to mark as the lead row
  return h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>${rows[lead][label]} runs above the ${h.format(goal, overall_format)} target in every quarter</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">Incurred loss ratio by product and quarter, shaded by distance from the ${h.format(goal, overall_format)} target</p>
<div class="scale"><span>Below target by 6+, 3 to 6, 1 to 3 pts</span><span class="steps">${[-7, -4, -2, 0, 2, 4, 7].map(d => h.html`<span style="${shade(goal + d / 100)}"></span>`)}</span><span>Above by 1 to 3, 3 to 6, 6+ pts, in bold</span></div>
<div class="tw">
<table class="lib-table hmx">
<thead><tr><th class="left">${h.title(label)}</th><th>Premium ($K)</th>${period.map(c => h.html`<th>${h.title(c)}</th>`)}<th class="yr">${h.title(overall)}</th><th>Against target</th></tr></thead>
<tbody>${rows.map((r, i) => h.html`<tr class="${i === lead ? "on" : ""}"><td class="left">${r[label]}</td><td>${h.format(r[premium], premium_format)}</td>${period.map(c => h.html`<td class="hm" style="${shade(r[c])}">${h.format(r[c], period_format)}</td>`)}<td class="hm yr" style="${shade(r[overall])}">${h.format(r[overall], overall_format)}</td><td><span class="lib-delta ${r[status]}">${r[against]}</span></td></tr>`)}</tbody>
<tfoot><tr><td class="left">Total</td><td>${h.format(first(total_premium), premium_format)}</td>${total_period.map(c => h.html`<td class="hm" style="${shade(first(c))}">${h.format(first(c), period_format)}</td>`)}<td class="hm yr" style="${shade(first(total_overall))}">${h.format(first(total_overall), overall_format)}</td><td><span class="lib-delta neutral">${first(total_against)}</span></td></tr></tfoot>
</table>
</div>
</div>`;
};
