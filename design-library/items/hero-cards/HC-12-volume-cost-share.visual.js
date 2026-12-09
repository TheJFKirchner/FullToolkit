// HC-12 volume-cost-share, copied from the design library. Edit freely.
// Use for a count over a threshold set against its share of members and its share of total cost, as two bars on one scale; best used for large claimants over a pooling point, or any few cases that carry a large part of a total.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); member-share (number, one); cost-share (number, one); last-share (number, optional); note (text, optional); basis (text, optional)
// recipe: One card per threshold; member-share, cost-share, last-share as fractions (bar widths, the printed shares and the tick)
// frames: any
// from: design-library
const file = "sample";
const label = "measure";
const value = "figure";
const change = "change";
const compare = "compare"; // the words after the change, in plain text; null: none
const status = "status";
const member_share = "share_a";
const cost_share = "share_b";
const last_share = "share_last"; // null: no last-period tick
const note = "note";
const basis = "basis";
const member_share_format = ".2%";
const cost_share_format = ".0%";

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.lib-card-figure small { font-size: .45em; color: var(--muted); font-weight: 600; margin-left: 6px; }
.rows { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; margin: 20px 0 6px; font-variant-numeric: tabular-nums; }
.rows .n { color: var(--muted); font-weight: 600; }
.rows .v { font-weight: 700; color: var(--navy); text-align: right; min-width: 3.4em; }
.bar { position: relative; overflow-x: clip; height: 16px; background: var(--track); }
.bar b { position: absolute; left: 0; top: 0; height: 16px; min-width: 3px; }
.bar b.m { background: var(--neutral); } .bar b.bad { background: var(--bad); } .bar b.good { background: var(--good); }
.bar i { position: absolute; top: -4px; width: 2px; height: 24px; background: var(--navy); box-shadow: 0 0 0 1.5px var(--paper); }
.scale { display: flex; justify-content: space-between; font-size: calc(var(--card-note-size, 14px) * .85); color: var(--muted); grid-column: 2; margin-top: -6px; }
.note { color: var(--ink); margin: 10px 0 16px; }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;

export const sample = [
 {"measure": "Claimants over $250K in the year", "figure": "120", "change": "▲ 15 on last year", "compare": "· fewer is better", "status": "bad", "share_a": 0.0024, "share_b": 0.22, "share_last": 0.19, "note": "$54M paid, $450K per claimant; last year's share 19% (tick).", "basis": "Incurred Jan to Dec, paid through Mar · 50,000 members, $240M total paid, before stop-loss recoveries"},
 {"measure": "Claimants over $1M in the year", "figure": "12", "change": "▼ 3 on last year", "compare": "· fewer is better", "status": "good", "share_a": 0.0002, "share_b": 0.07, "share_last": 0.09, "note": "$17M paid, $1.4M per claimant; last year's share 9% (tick).", "basis": "Incurred Jan to Dec, paid through Mar · 50,000 members, $240M total paid, before stop-loss recoveries"},
];

export const basisLine = "Sample values";

export default (rows, h) => {
  const pct = v => Math.round(v * 10000) / 100;
  return h.html`
<div class="lib-cards">${rows.map(r => h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${r[label]}</div>
<div class="lib-card-figure"><span class="num">${r[value]}</span><small>claimants</small></div>
<div class="lib-card-note"><span class="lib-card-delta ${r[status]}">${r[change]}</span> ${compare ? r[compare] : ""}</div>
<div class="rows lib-card-note" role="img" aria-label="${r[label]}: ${h.format(r[member_share], member_share_format)} of the group carry ${h.format(r[cost_share], cost_share_format)} of the cost">
<span class="n">Share of members</span><div class="bar"><b class="m" style="width: ${pct(r[member_share])}%;"></b></div><span class="v">${h.format(r[member_share], member_share_format)}</span>
<span class="n">Share of paid cost</span><div class="bar"><b class="${r[status]}" style="width: ${pct(r[cost_share])}%;"></b>${last_share ? h.html`<i style="left: ${pct(r[last_share])}%;"></i>` : ""}</div><span class="v">${h.format(r[cost_share], cost_share_format)}</span>
<div class="scale"><span>${h.format(0, cost_share_format)}</span><span>${h.format(1, cost_share_format)}</span></div>
</div>
<p class="note lib-card-note">${r[note]}</p>
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`)}
</div>`;
};
