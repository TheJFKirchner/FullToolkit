// HC-23 fill-level, copied from the design library. Edit freely.
// Use for a card where a share of a whole is the point: the card fills from the bottom to the figure's share, with a dashed line at the target.
// data: label (text, one); value (number, one); share (number, one); target (number, optional); note (text, optional); status (text, optional); unit (text, optional)
// recipe: share and target as fractions of the whole (0 to 1) the card height stands for; value is the figure shown
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const share  = "share";     // fraction 0 to 1: fill height
const target = "target";    // fraction 0 to 1: dashed line; null: no line
const note   = "note";      // null: no note line
const status = "status";    // a column holding good, bad or neutral; null: no colour
const unit   = "unit";      // each row's own number format; null: format for every card
const format = "$short";

const pct = v => Math.max(0, Math.min(1, v)) * 100;

export const css = `
.lib-card.fillcard { position: relative; overflow: hidden; min-height: 220px; display: flex; flex-direction: column; }
.fillcard .fill-level { position: absolute; left: 0; right: 0; bottom: 0; background: var(--tint); }
.fillcard.good .fill-level { background: color-mix(in srgb, var(--good) 18%, var(--paper)); }
.fillcard.bad .fill-level { background: color-mix(in srgb, var(--bad) 18%, var(--paper)); }
.fillcard .fill-target { position: absolute; left: calc(100% - 64px); right: 0; height: 0; border-top: 1.5px dashed var(--ink); }
.fillcard .fill-target span { position: absolute; right: 4px; bottom: 3px; font-size: calc(var(--card-note-size, 14px) - 3px); color: var(--ink); white-space: nowrap; }
.fillcard .fill-top { position: relative; padding-right: 72px; }
`;

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "share": 0.72, "target": 0.6, "status": "good", "note": "72% of budget used"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "share": 0.84, "target": 0.9, "status": "bad", "note": "6 pts under target"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "share": 0.45, "target": 0.5, "status": "neutral", "note": "Volume, 45% of capacity"},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
  <div class="lib-card fillcard ${status ? r[status] : ""}">
    <div class="fill-level" style="height:${pct(r[share])}%"></div>
    ${target && r[target] != null ? h.html`<div class="fill-target" style="bottom:${pct(r[target])}%"><span>Target</span></div>` : ""}
    <div class="fill-top">
      <div class="lib-card-label">${r[label]}</div>
      <div class="lib-card-figure">${h.format(r[value], unit && r[unit] ? r[unit] : format)}</div>
      ${note ? h.html`<div class="lib-card-note">${r[note]}</div>` : ""}
    </div>
  </div>`)}
</div>`;
