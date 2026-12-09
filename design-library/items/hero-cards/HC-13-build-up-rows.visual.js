// HC-13 build-up-rows, copied from the design library. Edit freely.
// Use for a proposed rate change with the three drivers that build it as signed bars from a zero line, checked against the indicated rate; best used in a renewal readout so the underwriter sees the final figure and what made it in one card.
// data: label (text, one); value (text, one); against (text, one); compare (text, optional); status (text, one); basis (text, optional); step (text, one); step-points (text, one); step-left (number, one); step-width (number, one); total-left (number, one); total-width (number, one)
// recipe: One card per group, its rows repeating the card's columns; step, step-points, step-left, step-width: one row per build-up bar, on a scale with zero at 33.33%; total-left, total-width: the total bar
// frames: any
// from: design-library
const file = "sample";
const label = "measure";
const value = "proposed"; // the total row is named by this column
const against = "against";
const compare = "compare"; // the words after it, in plain text; null: none
const status = "status";
const basis = "basis";
const step = "step";
const step_points = "step_points";
const step_left = "step_left";
const step_width = "step_width";
const total_left = "total_left";
const total_width = "total_width";

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.build { display: grid; grid-template-columns: 8.5em 1fr 3.6em; gap: 10px; align-items: center; margin: 18px 0 16px; font-variant-numeric: tabular-nums; }
.build .v { text-align: right; font-weight: 700; color: var(--navy); }
.build .bar { position: relative; overflow-x: clip; height: 14px; }
.build .bar::before { content: ""; position: absolute; left: 33.33%; top: -6px; width: 2px; height: 26px; background: var(--navy); }
.build .bar b { position: absolute; top: 0; height: 14px; background: var(--blue); }
.build .line { grid-column: 1 / -1; border-top: 2px solid var(--navy); }
.build .t { font-weight: 700; color: var(--navy); }
.build .bar b.t { background: var(--navy); }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;

export const sample = [
 {"measure": "Proposed renewal rate change, Group A", "proposed": "+7.5%", "against": "▼ 0.5 pts below", "compare": "the indicated +8.0% · at or above is better", "status": "bad", "basis": "Premium $480 to $516 PMPM · experience incurred Jan to Dec, paid through Mar · points add to the total", "total_left": 33.33, "total_width": 62.5, "step": "Claims trend", "step_points": "+6.0", "step_left": 33.33, "step_width": 50},
 {"measure": "Proposed renewal rate change, Group A", "step": "Experience", "step_points": "+2.5", "step_left": 33.33, "step_width": 20.83},
 {"measure": "Proposed renewal rate change, Group A", "step": "Benefit changes", "step_points": "−1.0", "step_left": 25, "step_width": 8.33},
 {"measure": "Proposed renewal rate change, Group B", "proposed": "+3.0%", "against": "On the indicated +3.0%", "compare": "· at or above is better", "status": "good", "basis": "Premium $420 to $433 PMPM · experience incurred Jan to Dec, paid through Mar · points add to the total", "total_left": 33.33, "total_width": 25, "step": "Claims trend", "step_points": "+6.0", "step_left": 33.33, "step_width": 50},
 {"measure": "Proposed renewal rate change, Group B", "step": "Experience", "step_points": "−2.5", "step_left": 12.5, "step_width": 20.83},
 {"measure": "Proposed renewal rate change, Group B", "step": "Benefit changes", "step_points": "−0.5", "step_left": 29.17, "step_width": 4.17},
];

export const basisLine = "Sample values. Bars in rate points either side of zero, scale −4 to +8.";

export default (rows, h) => h.html`
<div class="lib-cards">${h.unique(rows, label).map(l => { const g = rows.filter(p => p[label] === l), r = g[0]; return h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${l}</div>
<div class="lib-card-figure">${r[value]}</div>
<div class="lib-card-note"><span class="lib-card-delta ${r[status]}">${r[against]}</span> ${compare ? r[compare] : ""}</div>
<div class="build lib-card-note" role="img" aria-label="${g.map(s => s[step] + " " + s[step_points]).join(", ")}, ${r[value]}">${g.map(s => h.html`<span class="n">${s[step]}</span><div class="bar"><b style="left: ${s[step_left]}%; width: ${s[step_width]}%;"></b></div><span class="v">${s[step_points]}</span>`)}
<div class="line"></div>
<span class="n t">${h.title(value)}</span><div class="bar"><b class="t" style="left: ${r[total_left]}%; width: ${r[total_width]}%;"></b></div><span class="v">${r[value]}</span>
</div>
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`; })}
</div>`;
