// HC-20 ring-gauge, copied from the design library. Edit freely.
// Use for showing how far a figure has come toward its target: a ring filled to the share, the figure inside it, the label and target beside.
// data: label (text, one); value (number, one); target (number, one); note (text, optional)
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const target = "goal";
const note   = null;        // a text column for a line under the target; null: none
const format = "$short";

export const css = `
.rg { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; }
.rg-ring { position: relative; flex: none; width: calc(var(--card-figure-size, 44px) * 2.8); aspect-ratio: 1; }
.rg-ring svg { display: block; width: 100%; height: 100%; transform: rotate(-90deg); }
.rg-ring circle { fill: none; stroke-width: 10; }
.rg-ring .t { stroke: var(--track); }
.rg-ring .f { stroke: var(--blue); } .rg-ring .f.good { stroke: var(--good); }
.rg-ring .lib-card-figure { position: absolute; inset: 0; margin: 0; display: flex; align-items: center; justify-content: center; font-size: calc(var(--card-figure-size, 44px) * .5); }
.rg-text { flex: 1 1 8em; min-width: 0; display: flex; flex-direction: column; gap: 6px; overflow-wrap: anywhere; }
.rg-text .lib-card-delta { white-space: normal; }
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
  const met = share >= 1;
  const len = 2 * Math.PI * 45;
  return h.html`
  <div class="lib-card ${met ? "good" : ""}">
    <div class="rg">
      <div class="rg-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="t" cx="50" cy="50" r="45"></circle><circle class="f ${met ? "good" : ""}" cx="50" cy="50" r="45" stroke-dasharray="${Math.min(share, 1) * len} ${len}"></circle></svg>
        <div class="lib-card-figure">${h.format(r[value], format)}</div>
      </div>
      <div class="rg-text">
        <div class="lib-card-label">${r[label]}</div>
        <div class="lib-card-delta ${met ? "good" : "neutral"}">${h.format(share, ".0%")} of target</div>
        <div class="lib-card-note">Target ${h.format(r[target], format)}</div>
        ${note && r[note] ? h.html`<div class="lib-card-note">${r[note]}</div>` : ""}
      </div>
    </div>
  </div>`;})}
</div>`;
