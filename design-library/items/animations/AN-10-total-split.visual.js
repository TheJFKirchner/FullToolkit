// AN-10 total-split, copied from the design library. Edit freely.
// Use for an animated chart, placed whole (a motion moves a chart the project already has): a PMPM trend that counts up as one bar and then splits into unit cost, utilisation and mix, each part sized by its share and named underneath, so the reader sees the total first and then what it is made of.
// data: label (figure, optional); value (figure, one); compare (figure, optional); change (figure, optional); status (figure, optional); part (text, one); share (number, one); points (text, one); note (text, optional); footnote (figure, optional)
// recipe: value: the total as a number (0.07 shows +7.0%), counted up on load; compare and change: the words as shown; status: good, bad or neutral; one row per part (up to three take the three colours); share: the part's size in any unit, the bar is cut in proportion; points: the part as shown (+3.5 pts)
// attaches: figure, blocks
// fits: deck, report
// from: james-themes
const file    = "sample";
const label   = "heading";
const value   = "total";
const compare = "versus";
const change  = "delta";
const status  = "tone";
const part    = "part";
const share   = "size";
const points  = "points";
const note    = "note";
const footnote = "footnote";   // a figure: the line under the parts; null: none
const format  = "+.1%";

/* The total, then one bar cut into parts in proportion to share, each named underneath. */

export const css = `
/* Under .play: the total counts up (800ms, the engine), then at 900ms the one dark bar opens into its parts
   (gaps and colours, 700ms, eased) and the part labels fade in at 1400ms. Without .play the split shows. */
.play .split { animation: open .7s cubic-bezier(.4, 0, .2, 1) .9s both; }
.play .split .seg { animation: tone .7s ease .9s both; }
.play .split .part-lab { animation: land .5s ease-out 1.4s both; }
@keyframes open { from { column-gap: 0; } }
@keyframes tone { from { background: var(--navy); } }
@keyframes land { from { opacity: 0; } }
.split-panel { flex: 1; display: flex; flex-direction: column; gap: 10px; }
.total-row { display: flex; align-items: baseline; gap: 18px; flex-wrap: wrap; }
.total-row .lib-big { font-size: 72px; margin: 6px 0 0; }
.split { display: flex; column-gap: 10px; margin-top: 26px; }
.split .part { min-width: 0; }
.split .seg { height: 76px; }
.split .part:nth-child(3n+1) .seg { background: var(--blue); } .split .part:nth-child(3n+2) .seg { background: var(--teal); } .split .part:nth-child(3n) .seg { background: var(--green); }
.part-lab { padding-top: 12px; overflow-wrap: anywhere; font-size: 13px; line-height: 1.4; color: var(--muted); }
.part-lab b { display: block; margin: 2px 0; font: var(--heading-weight) 26px var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; }
.foot { margin: 6px 0 0; padding-top: 12px; border-top: 1px solid var(--rule); font-size: 14px; color: var(--muted); }
`;

export const sample = [
 {"heading": "PMPM trend, 2024 against 2023 · incurred, 3 months run-out", "total": 0.07, "versus": "$420 to $449 PMPM", "delta": "▲ 1.0 pt above the 6.0% pricing trend", "tone": "bad", "part": "Unit cost", "size": 3.5, "points": "+3.5 pts", "note": "Half of trend: price and contract increases", "footnote": "Parts are contributions in points of trend; the small interaction between them is spread across the three."},
 {"part": "Utilisation", "size": 2.5, "points": "+2.5 pts", "note": "More services per 1,000 members"},
 {"part": "Mix", "size": 1, "points": "+1.0 pt", "note": "Shift to costlier settings"},
];

export const basisLine = "Sample values";

export const wrapHtml = {
  box: " data-motion=\"count-up\"",
  before: "<div class=\"lib-panel split-panel\">",
  basisClass: "lib-source",
  after: "</div>",
};

export default (rows, h) => {
  const one = c => h.first(rows, c);
  return h.html`
<div class="lib-lab">${one(label)}</div>
<div class="total-row">
<div class="lib-big">${h.format(one(value), format)}</div>
<div><div class="lib-sub">${one(compare)}</div><span class="lib-delta ${one(status)}">${one(change)}</span></div>
</div>
<div class="split" role="img" aria-label="${rows.map(r => r[part] + " " + r[points]).join(", ")}">${rows.map(r => h.html`<div class="part" style="flex: ${r[share]} 1 0;"><div class="seg"></div><div class="part-lab"><span class="lib-lab">${r[part]}</span><b>${r[points]}</b><span>${note == null ? "" : r[note]}</span></div></div>`)}</div>
${one(footnote) == null ? "" : h.html`<p class="foot">${one(footnote)}</p>`}`;
};
