// TB-03 development-triangle, copied from the design library. Edit freely.
// Use for setting or explaining a lag reserve: cumulative paid claims by incurral month and lag with the latest diagonal boxed, age-to-age and completion factors in the footer, and the ultimate and IBNR each row implies.
// data: label (text, one); lag (number, one or more); ultimate (number, one); ibnr (number, one); total-paid (text, optional); total-ultimate (figure, optional); total-ibnr (figure, optional)
// recipe: One row per incurral period; lag: one column per development month, cumulative paid, empty after the latest diagonal; foot_file: the age-to-age and completion rows as text
// frames: any
// from: design-library
const file         = "sample";
const label        = "incurred";
const lag          = ["lag_0", "lag_1", "lag_2", "lag_3", "lag_4", "lag_5"];
const ultimate     = "ultimate";
const ibnr         = "ibnr";
const total_paid   = "total_paid";       // null: no total line
const total_ultimate = "total_ultimate";
const total_ibnr   = "total_ibnr";
const foot_file    = "factors";          // rows under the triangle, the same lag columns, as text (age-to-age, completion)
const lag_format   = ",";

export const css = `
.tw { overflow-x: auto; }
.tri { min-width: 760px; }
.tri th, .tri td { white-space: nowrap; }
.tri thead tr:first-child th { border-bottom: 1px solid var(--tbl-rule); }
.tri thead th.grp { text-align: center; }
.tri th.res, .tri td.res { border-left: 1.5px solid var(--tbl-rule-strong); }
.tri td.dg { font-weight: 700; box-shadow: inset 0 0 0 2px var(--blue); }
.tri td.nil { color: transparent; }
.tri tfoot tr.fac td { font-weight: 600; color: var(--card-muted, var(--muted)); background: transparent; border-top: 1px solid var(--tbl-rule); }
.tri tfoot tr.fac:first-child td { border-top: 2px solid var(--tbl-rule-strong); }
.tri tr.on td:last-child { font-weight: 700; }
.tri tfoot tr.tot td.sum { font-weight: 600; color: var(--card-muted, var(--muted)); }
.lib-panel .sw { display: inline-block; width: 12px; height: 12px; margin: 0 4px -1px 0; box-shadow: inset 0 0 0 2px var(--blue); }
`;

export const sample = {
  "sample": [
 {"incurred": "Jan", "lag_0": 550, "lag_1": 850, "lag_2": 940, "lag_3": 980, "lag_4": 995, "lag_5": 1000, "ultimate": 1000, "ibnr": 0, "total_paid": "Paid to date 5,325", "total_ultimate": 6010, "total_ibnr": 685},
 {"incurred": "Feb", "lag_0": 530, "lag_1": 820, "lag_2": 900, "lag_3": 940, "lag_4": 955, "lag_5": null, "ultimate": 960, "ibnr": 5},
 {"incurred": "Mar", "lag_0": 575, "lag_1": 885, "lag_2": 975, "lag_3": 1020, "lag_4": null, "lag_5": null, "ultimate": 1042, "ibnr": 22},
 {"incurred": "Apr", "lag_0": 550, "lag_1": 850, "lag_2": 940, "lag_3": null, "lag_4": null, "lag_5": null, "ultimate": 1002, "ibnr": 62},
 {"incurred": "May", "lag_0": 560, "lag_1": 870, "lag_2": null, "lag_3": null, "lag_4": null, "lag_5": null, "ultimate": 1024, "ibnr": 154},
 {"incurred": "Jun", "lag_0": 540, "lag_1": null, "lag_2": null, "lag_3": null, "lag_4": null, "lag_5": null, "ultimate": 982, "ibnr": 442},
  ],
  "factors": [
 {"incurred": "Age-to-age, to next lag", "lag_0": "1.546", "lag_1": "1.103", "lag_2": "1.044", "lag_3": "1.016", "lag_4": "1.005", "lag_5": "1.000"},
 {"incurred": "Completion", "lag_0": "55.0%", "lag_1": "85.0%", "lag_2": "93.8%", "lag_3": "97.9%", "lag_4": "99.5%", "lag_5": "100.0%"},
  ],
};

export const basisLine = "Paid through Jun &middot; volume-weighted factors, no tail after lag 5 &middot; ultimate = paid to date / completion &middot; sample values";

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

export default (rows, h, files) => {
  const first = c => c == null ? null : h.first(rows, c);
  const lastCol = r => { let k = -1; lag.forEach((c, j) => { if (r[c] != null) k = j; }); return k; };
  const lead = rows.length - 1;   // the row to mark as the lead row
  return h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>${rows[lead][label]} carries ${h.format(rows[lead][ibnr], "$,")}K of the ${h.format(first(total_ibnr), "$,")}K IBNR</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">Cumulative paid claims ($K) by incurral month and development lag; <span class="sw"></span>latest diagonal, paid to date</p>
<div class="tw">
<table class="lib-table tri">
<thead>
<tr><th class="left" rowspan="2">${h.title(label)}</th><th class="grp" colspan="${lag.length}">Development lag, months</th><th class="res" rowspan="2">Ultimate ($K)</th><th rowspan="2">IBNR ($K)</th></tr>
<tr>${lag.map(c => h.html`<th>${String(c).replace(/^\D+/, "")}</th>`)}</tr>
</thead>
<tbody>${rows.map((r, i) => h.html`<tr class="${i === lead ? "on" : ""}"><td class="left">${r[label]}</td>${lag.map((c, j) => h.html`<td class="${j === lastCol(r) ? "dg" : r[c] == null ? "nil" : ""}">${r[c] == null ? h.raw("&nbsp;") : h.format(r[c], lag_format)}</td>`)}<td class="res">${h.format(r[ultimate], lag_format)}</td><td>${h.format(r[ibnr], lag_format)}</td></tr>`)}</tbody>
<tfoot>${(files[foot_file] || []).map(f => h.html`<tr class="fac"><td class="left">${f[label]}</td>${lag.map(c => h.html`<td>${f[c]}</td>`)}<td class="res"></td><td></td></tr>`)}
<tr class="tot"><td class="left">Total</td><td class="sum" colspan="${lag.length}">${first(total_paid)}</td><td class="res">${h.format(first(total_ultimate), lag_format)}</td><td>${h.format(first(total_ibnr), lag_format)}</td></tr>
</tfoot>
</table>
</div>
</div>`;
};
