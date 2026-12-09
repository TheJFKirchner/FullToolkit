// HC-24 figure-change, copied from the design library. Edit freely.
// Use for a plain headline figure: a label, a big figure, its change coloured good or bad, and one note line.
// data: label (text, one); value (number, one); change (text, one); status (text, optional); note (text, optional); unit (text, optional)
// recipe: status: good, bad or neutral for the change (favourable or not)
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const change = "change";    // direction and amount in words, e.g. "Up 5%"
const status = "status";    // a column holding good, bad or neutral
const note   = "note";      // null: no note line
const unit   = "unit";      // each row's own number format; null: format for every card
const format = "$short";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "change": "Up 5%", "status": "good", "note": "Against last year"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "change": "Down 2 pts", "status": "bad", "note": "Against plan"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "change": "Flat", "status": "neutral", "note": "Volume, against 1.16M last year"},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
  <div class="lib-card">
    <div class="lib-card-label">${r[label]}</div>
    <div class="lib-card-figure">${h.format(r[value], unit && r[unit] ? r[unit] : format)}</div>
    <div class="lib-card-delta ${status ? r[status] : ""}">${r[change]}</div>
    ${note ? h.html`<div class="lib-card-note">${r[note]}</div>` : ""}
  </div>`)}
</div>`;
