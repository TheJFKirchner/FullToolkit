// TB-16 table-marked-row, copied from the design library. Edit freely.
// data: label (text, one); value (number, one or more); mark (text, optional)
const file   = "sample";
const label  = "group";
const value  = ["value"];
const mark   = "mark";      // a column holding "on" for the row to mark; null: none
const format = ",";

export default (rows, h) => h.html`
<table class="lib-table">
<thead><tr><th class="left">${h.title(label)}</th>${value.map(c => h.html`<th>${h.title(c)}</th>`)}</tr></thead>
<tbody>${rows.map(r => h.html`<tr class="${mark && r[mark] === "on" ? "on" : ""}"><td class="left">${r[label]}</td>${value.map(c => h.html`<td>${h.format(r[c], format, c)}</td>`)}</tr>`)}</tbody>
</table>`;
