// HC-15 figure-tiles, copied from the design library. Edit freely.
// Use for leading with a few headline figures: plain tiles, each a label, a big figure and a note line, with an optional status colour on the top bar.
// data: label (text, one); value (number, one); note (text, optional); status (text, optional); unit (text, optional)
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const note   = "note";      // null: no note line
const status = null;        // a column holding good, bad or neutral
const unit   = "unit";      // each row's own number format ("$short", ".0%", "short.2"); null: format for every tile
const format = "$short";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "note": "Up 5% on last year"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "note": "2 pts above plan"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "note": "Volume, against 1.16M last year"},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
  <div class="lib-card ${status ? r[status] : ""}">
    <div class="lib-card-label">${r[label]}</div>
    <div class="lib-card-figure">${h.format(r[value], unit && r[unit] ? r[unit] : format)}</div>
    ${note ? h.html`<div class="lib-card-note">${r[note]}</div>` : ""}
  </div>`)}
</div>`;
