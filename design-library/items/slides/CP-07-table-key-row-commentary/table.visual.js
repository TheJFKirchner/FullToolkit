// TB-09 plain-table, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more)
const file   = "sample";
const label  = "line";
const value  = ["plan", "actual", "difference"];
const format = {"plan": ",.1", "actual": ",.1", "difference": "+,.1"};

export default (rows, h) => h.html`
<div class="lib-panel lib-card lib-card--table">
<h2 class="lib-card-label"><span>Heading: what the table shows</span><button type="button" class="lib-mini" data-csv>CSV</button></h2>
<p class="cap">Caption: the measure and the period</p>
<table class="lib-table">
<thead><tr><th class="left">${h.title(label)}</th>${value.map(c => h.html`<th>${h.title(c)}</th>`)}</tr></thead>
<tbody>${rows.map(r => h.html`<tr><td class="left">${r[label]}</td>${value.map(c => h.html`<td>${h.format(r[c], format, c)}</td>`)}</tr>`)}</tbody>
</table>
</div>`;
