// HC-19 target-band, copied from the design library. Edit freely.
// Use for showing a figure against its target: a progress band along the card's bottom edge, filled to the figure's share of target, with a tick at the target.
// data: label (text, one); value (number, one); target (number, one); note (text, optional)
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const target = "goal";
const note   = null;        // a text column for a note under the label; null: none
const format = "$short";

export const css = `
.tb-band { position: relative; height: 10px; background: var(--track); margin-top: 18px; overflow-x: clip; }
.tb-band b { position: absolute; left: 0; top: 0; bottom: 0; background: var(--blue); }
.tb-band b.good { background: var(--good); }
.tb-band i { position: absolute; top: -6px; bottom: -6px; width: 2px; background: var(--ink); }
.tb-foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
`;

export const sample = [
 {"measure": "Measure A", "figure": 62000, "goal": 75000},
 {"measure": "Measure B", "figure": 91000, "goal": 80000},
 {"measure": "Measure C", "figure": 24000, "goal": 60000},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => {
  const share = r[target] ? r[value] / r[target] : 0;
  const top = Math.max(1, share);
  const met = share >= 1;
  return h.html`
  <div class="lib-card ${met ? "good" : ""}">
    <div class="lib-card-label">${r[label]}</div>
    <div class="lib-card-figure">${h.format(r[value], format)}</div>
    <div class="tb-foot">
      <span class="lib-card-note">Target ${h.format(r[target], format)}${note && r[note] ? " · " + r[note] : ""}</span>
      <span class="lib-card-delta ${met ? "good" : "neutral"}">${h.format(share, ".0%")} of target</span>
    </div>
    <div class="tb-band"><b class="${met ? "good" : ""}" style="width:${share / top * 100}%"></b><i style="left:calc(${1 / top * 100}% - 1px)"></i></div>
  </div>`;})}
</div>`;
