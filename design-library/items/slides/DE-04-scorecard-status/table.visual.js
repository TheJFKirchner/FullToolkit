// TB-10 key-row-table, copied from the design library. Edit freely.
// data: label (text, one); note (text, optional); value (number, one or more); key (number, optional)
// recipe: key: 1 on the row to pick out, 0 on the rest
const file   = "sample";
const label  = "line";
const note   = "status";        // a text column shown left-aligned; null: none
const value  = ["plan", "actual", "reserve"];
const key    = "flag";          // 1 marks the key row, 0 the rest; null: none
const format = {"plan": ".0%", "actual": ".0%", "reserve": "text"};

export default (rows, h) => {
  const heads = { line: "Line of business", plan: "Loss ratio, plan", actual: "Loss ratio, actual", reserve: "Reserve position" };
  const dot = r => (key && r[key] ? "bad" : r[value[1]] <= r[value[0]] ? "good" : "");   // places the dot only: the key row red, at or under plan green
  return h.html`
<table class="data">
<thead><tr><th>${heads[label] || h.title(label)}</th>${value.map(c => h.html`<th>${heads[c] || h.title(c)}</th>`)}${note ? h.html`<th style="text-align: left;">${h.title(note)}</th>` : ""}</tr></thead>
<tbody>${rows.map(r => h.html`<tr class="${key && r[key] ? "is-key" : ""}"><td>${r[label]}</td>${value.map(c => h.html`<td>${h.format(r[c], format, c)}</td>`)}${note ? h.html`<td style="text-align: left;"><span class="status-dot ${dot(r)}"></span>${key && r[key] ? h.html`<strong class="text-bad">${r[note]}</strong>` : r[note]}</td>` : ""}</tr>`)}</tbody>
</table>`;
};
