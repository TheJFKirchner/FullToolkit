// TB-06 large-claim-pooling, copied from the design library. Edit freely.
// Use for showing how few claimants drive a total and what pooling removes: largest claimants ranked with paid amount, share and cumulative share of total paid, and the part above the pooling point, with the pooling point drawn through every bar and as a line in the table.
// data: title (figure, optional); rank (text, one); label (text, one); category (text, one); paid (number, one); paid-bar (number, one); excess-bar (number, one); share (text, one); cumulative (text, one); above (number, one); top-paid (figure, optional); top-share (figure, optional); top-above (figure, optional); all-paid (figure, optional); all-above (figure, optional); all-share (figure, optional)
// recipe: paid-bar, excess-bar: % of the bar scale (excess: above the pooling point)
// frames: any
// from: design-library
const file = "sample";
const title = "title";
const rank = "rank";
const label = "group";
const category = "category";
const paid = "paid";
const paid_bar = "paid_bar";
const excess_bar = "excess_bar";
const share = "share";
const cumulative = "cumulative";
const above = "above";
const top_paid = "top_paid";
const top_share = "top_share";
const top_above = "top_above";
const all_paid = "all_paid";
const all_above = "all_above";
const all_share = "all_share";
const paid_format = ",";

export const css = `
.lc { min-width: 800px; }
.lc th, .lc td { white-space: nowrap; }
.lc td.rk { color: var(--card-muted, var(--muted)); font-weight: 600; width: 36px; }
.lc td.cat, .lc .dash { color: var(--card-muted, var(--muted)); }
.lc .amt { text-align: left; }
.lc .v { display: inline-block; min-width: 50px; text-align: right; font-weight: 600; }
.pbar { position: relative; display: inline-block; vertical-align: middle; width: 170px; height: 12px; margin-right: 10px; background: var(--tbl-rule); }
.pbar.blank { visibility: hidden; }
.pbar i { position: absolute; top: 0; left: 0; height: 12px; background: var(--neutral); }
.pbar i.ex { background: var(--blue); }
.pbar s { position: absolute; top: -4px; left: 20.83%; width: 2px; height: 20px; background: var(--card-ink, var(--navy)); }
.lc tr.pool td { padding-top: 4px; padding-bottom: 4px; font-size: var(--card-label-size, 11px); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; border-top: 2px dashed var(--tbl-rule-strong); text-align: left; }
.lc tr.pool td, .lc tr.sub td { background: transparent; }
.lc tr.sub td { font-weight: 600; border-top: 1px solid var(--tbl-rule); }
.sw { display: inline-block; width: 12px; height: 12px; margin: 0 4px -1px 0; background: var(--blue); }
`;

export const sample = [
 {"title": "Six claimants pass the $250K pooling point; $2,230K of paid is pooled", "all_share": "100.0%", "rank": "1", "group": "Claimant 01", "category": "Oncology", "paid": 1150, "paid_bar": 95.83, "excess_bar": 75, "share": "11.5%", "cumulative": "11.5%", "above": 900, "top_paid": 3950, "top_share": "39.5%", "top_above": 2230, "all_paid": 10000, "all_above": 2230},
 {"rank": "2", "group": "Claimant 02", "category": "Transplant", "paid": 820, "paid_bar": 68.33, "excess_bar": 47.5, "share": "8.2%", "cumulative": "19.7%", "above": 570},
 {"rank": "3", "group": "Claimant 03", "category": "Neonatal", "paid": 610, "paid_bar": 50.83, "excess_bar": 30, "share": "6.1%", "cumulative": "25.8%", "above": 360},
 {"rank": "4", "group": "Claimant 04", "category": "Cardiac", "paid": 480, "paid_bar": 40, "excess_bar": 19.17, "share": "4.8%", "cumulative": "30.6%", "above": 230},
 {"rank": "5", "group": "Claimant 05", "category": "Oncology", "paid": 390, "paid_bar": 32.5, "excess_bar": 11.67, "share": "3.9%", "cumulative": "34.5%", "above": 140},
 {"rank": "6", "group": "Claimant 06", "category": "Renal", "paid": 280, "paid_bar": 23.33, "excess_bar": 2.5, "share": "2.8%", "cumulative": "37.3%", "above": 30},
 {"rank": "7", "group": "Claimant 07", "category": "Musculoskeletal", "paid": 220, "paid_bar": 18.33, "excess_bar": 0, "share": "2.2%", "cumulative": "39.5%", "above": 0},
];

export const basisLine = "Incurred 12 months, paid with three months' run-out &middot; share of all paid claims, 2,000 claimants &middot; sample values";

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
  const pc = v => Math.max(0, Math.min(100, +v || 0));   // a bar's length on its scale, kept on it
  const first = c => c == null ? null : h.first(rows, c);
  const pool = 20.83;
  return h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>${first(title)}</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">Largest claimants by paid claims ($K); <span class="sw" style="background: var(--neutral);"></span>kept in experience <span class="sw"></span>above the pooling point</p>
<div class="tw" style="overflow-x: auto">
<table class="lib-table lc">
<thead><tr><th class="left">Rank</th><th class="left">Claimant</th><th class="left">Category</th><th class="amt">Paid ($K)</th><th>Share</th><th>Cumulative</th><th>Above pool ($K)</th></tr></thead>
<tbody>${rows.map((r, i) => h.html`<tr class="${i === 0 ? "on" : ""}"><td class="left rk">${r[rank]}</td><td class="left">${r[label]}</td><td class="left cat">${r[category]}</td><td class="amt"><span class="pbar"><i style="width: ${pc(r[paid_bar])}%;"></i>${r[excess_bar] ? h.html`<i class="ex" style="left: ${pool}%; width: ${pc(Math.min(r[excess_bar], 100 - pool))}%;"></i>` : ""}<s></s></span><span class="v">${h.format(r[paid], paid_format)}</span></td><td>${r[share]}</td><td>${r[cumulative]}</td><td>${h.format(r[above], paid_format)}</td></tr>`)}</tbody>
<tfoot>
<tr class="pool"><td colspan="7">Pooling point: amounts above it are removed from experience and covered by the pooling charge</td></tr>
<tr class="sub"><td class="left" colspan="3">Top ${rows.length} claimants</td><td class="amt"><span class="pbar blank"></span><span class="v">${h.format(first(top_paid), paid_format)}</span></td><td>${first(top_share)}</td><td class="dash">&mdash;</td><td>${h.format(first(top_above), paid_format)}</td></tr>
<tr><td class="left" colspan="3">All claimants</td><td class="amt"><span class="pbar blank"></span><span class="v">${h.format(first(all_paid), paid_format)}</span></td><td>${first(all_share)}</td><td class="dash">&mdash;</td><td>${h.format(first(all_above), paid_format)}</td></tr>
</tfoot>
</table>
</div>
</div>`;
};
