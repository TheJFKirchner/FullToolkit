// HC-17 lead-three, copied from the design library. Edit freely.
// Use for opening a report or dashboard where one figure matters most: a lead card with a sentence, and exactly three smaller figures with their change below it.
// data: label (text, one); value (number, one); unit (text, one); note (text, optional); change (number, optional); change_note (text, optional); status (text, optional)
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const unit   = "unit";           // each row's own number format
const note   = "note";           // the lead's sentence (first row only)
const change = "change";         // the sub-items' change (rows 2 to 4)
const change_note = "change_note";
const status = "status";         // a column holding good, bad or neutral, for the change

export const css = `
.hc17 { min-width: 0; }
.hc17 > .lib-card-figure { font-size: calc(var(--card-figure-size, 44px) * 1.8); }
.hc17 > .lib-card-note { max-width: none; }
.hc17-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-top: calc(var(--card-gap, 8px) + 8px); width: 100%; box-sizing: border-box; }
.hc17-sub { border-top: 3px solid color-mix(in srgb, currentColor 14%, transparent); padding-top: 10px; min-width: 0; color: var(--card-ink, currentColor); }
.hc17-sl { font-size: var(--card-label-size, 12px); font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--card-muted, var(--muted)); }
.hc17-sf { font: var(--heading-weight) calc(var(--card-figure-size, 44px) * .7)/1.25 var(--heading-font); color: var(--card-ink, var(--navy)); font-variant-numeric: tabular-nums; margin: 6px 0; }
.hc17-sd { font-size: var(--card-delta-size, 14px); font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
.hc17-sd.good { color: var(--good); } .hc17-sd.bad { color: var(--bad); } .hc17-sd.neutral { color: var(--neutral); }
.hc17-sn { font-size: var(--card-note-size, 14px); color: var(--card-muted, var(--muted)); }
`;

export const sample = [
 {"measure": "Lead measure", "figure": 486, "unit": "$,.0", "note": "Sentence about the lead figure, written from the data.", "change": null, "change_note": null, "status": null},
 {"measure": "Measure B", "figure": 412000000, "unit": "$short", "note": null, "change": 24000000, "change_note": "on last year", "status": "bad"},
 {"measure": "Measure C", "figure": 0.864, "unit": ".1%", "note": null, "change": -0.009, "change_note": "on last year", "status": "good"},
 {"measure": "Measure D", "figure": 71200, "unit": "short", "note": null, "change": 0, "change_note": "on last year", "status": "neutral"},
];

export const basisLine = "Sample values";

export default (rows, h) => {
  const lead = rows[0], subs = rows.slice(1, 4);
  return h.html`
<div class="lib-card hc17">
  <div class="lib-card-label">${lead[label]}</div>
  <div class="lib-card-figure">${h.format(lead[value], lead[unit])}</div>
  <div class="lib-card-note">${lead[note]}</div>
  <div class="hc17-row">${subs.map(r => h.html`
    <div class="hc17-sub">
      <div class="hc17-sl">${r[label]}</div>
      <div class="hc17-sf">${h.format(r[value], r[unit])}</div>
      <div><span class="hc17-sd ${r[status]}">${h.format(r[change], "+" + r[unit])}</span> <span class="hc17-sn">${r[change_note]}</span></div>
    </div>`)}
  </div>
</div>`;
};
