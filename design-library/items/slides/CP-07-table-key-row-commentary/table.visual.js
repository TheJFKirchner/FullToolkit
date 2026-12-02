// TB-10 key-row-table, copied from the design library. Edit freely.
// data: label (text, one); note (text, optional); value (number, one or more); key (number, optional)
// recipe: key: 1 on the row to pick out, 0 on the rest
const file   = "sample";
const label  = "line";
const note   = null;            // a text column shown left-aligned; null: none
const value  = ["plan", "actual", "difference"];
const key    = "flag";          // 1 marks the key row, 0 the rest; null: none
const format = {"plan": ",.1", "actual": ",.1", "difference": "+,.1"};

export default (rows, h) => h.html`
<table class="data">
<thead><tr><th>$m, 2025</th>${note ? h.html`<th class="left text">${h.title(note)}</th>` : ""}${value.map(c => h.html`<th>${h.title(c)}</th>`)}</tr></thead>
<tbody>${rows.map(r => h.html`<tr class="${key && r[key] ? "is-key" : ""}"><td>${r[label]}</td>${note ? h.html`<td class="left text">${r[note]}</td>` : ""}${value.map(c => h.html`<td>${h.format(r[c], format, c)}</td>`)}</tr>`)}</tbody>
</table>`;
