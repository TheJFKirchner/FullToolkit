// TB-09 plain-table (table), from: design-library
// Use for a plain table: a label column and one or more value columns, numbers right-aligned, with a CSV button that downloads the rows as shown.
// data: label (text, one); value (number, one or more)
// frames: any
const file   = "sample";
const label  = "group";
const value  = ["measure_a", "measure_b"];
const format = ",";

export const sample = [
 {"group": "Group A", "measure_a": 60, "measure_b": 120},
 {"group": "Group B", "measure_a": 45, "measure_b": 95},
 {"group": "Group C", "measure_a": 80, "measure_b": 150},
 {"group": "Group D", "measure_a": 35, "measure_b": 70},
 {"group": "Group E", "measure_a": 55, "measure_b": 110},
];

export const basisLine = "Sample values";

export const motionJs = `
(function () {
  function bind() {
    document.querySelectorAll('button[data-csv]').forEach(b => {
      if (b._csv) return; b._csv = true;
      b.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\\ufeff' + Array.from(b.closest('.lib-card').querySelector('table').rows, r => Array.from(r.cells, c => '"' + c.innerText.trim().replace(/"/g, '""') + '"')).join('\\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'table.csv'; a.click(); };
    });
  }
  bind(); window.addEventListener('item:draw', bind);
})();
`;

export default (rows, h) => h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>Heading: what the table shows</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">Caption: the measure and the period</p>
<table class="lib-table">
<thead><tr><th class="left">${h.title(label)}</th>${value.map(c => h.html`<th>${h.title(c)}</th>`)}</tr></thead>
<tbody>${rows.map(r => h.html`<tr><td class="left">${r[label]}</td>${value.map(c => h.html`<td>${h.format(r[c], format, c)}</td>`)}</tr>`)}</tbody>
</table>
</div>`;
