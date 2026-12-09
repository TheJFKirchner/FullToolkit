// HC-01 plan-tiles, copied from the design library. Edit freely.
// Use for supporting measures as tiles against plan: the value, a bar to the plan tick and last year, a status top bar and note.
// data: label (text, one); value (text, one); status (text, one); actual-bar (number, one); plan-bar (number, one); last-bar (number, optional); verdict (text, one); plan (text, one)
// recipe: One card per measure; the bars as % of one scale per card (actual width, plan and last-year tick positions); status: good or bad against plan; verdict: the gap in words
// frames: any
// from: james-themes
const file = "sample";
const label = "measure";
const value = "figure";
const status = "status";
const actual_bar = "actual_bar";
const plan_bar = "plan_bar";
const last_bar = "last_bar"; // null: no last-year tick
const verdict = "verdict";
const plan = "plan";

export const css = `
.foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
/* last-year tick: full bar height in muted grey with a paper edge (the plan tick stays taller and darker), so it reads on the bar and the track in every theme */
.lib-tick .l { top: 0; width: 3px; height: 18px; margin-left: -1.5px; background: var(--muted); box-shadow: 0 0 0 1.5px var(--paper); }
.lib-tick .p { margin-left: -1.5px; box-shadow: 0 0 0 1.5px var(--paper); }
`;

export const sample = [
 {"measure": "Measure A", "figure": "84%", "status": "good", "actual_bar": 84, "plan_bar": 80, "last_bar": 76, "verdict": "4 pts better than plan", "plan": "Plan 80%"},
 {"measure": "Measure B", "figure": "$62K", "status": "bad", "actual_bar": 70, "plan_bar": 60, "last_bar": 64, "verdict": "$6K over plan", "plan": "Plan $56K"},
 {"measure": "Measure C", "figure": "18 days", "status": "good", "actual_bar": 45, "plan_bar": 55, "last_bar": 50, "verdict": "2 days faster than plan", "plan": "Plan 20 days"},
];

export const basisLine = "Sample values. Bar = actual, tall tick = plan, short tick = last year.";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${r[label]}</div>
<div class="lib-card-figure">${r[value]}</div>
<div class="lib-tick" role="img" aria-label="${r[label]} ${r[value]}, ${r[verdict]}"><div class="a ${r[status] === "bad" ? "bad" : ""}" style="width: ${r[actual_bar]}%;"></div><div class="p" style="left: ${r[plan_bar]}%;"></div>${last_bar && r[last_bar] != null ? h.html`<div class="l" style="left: ${r[last_bar]}%;"></div>` : ""}</div>
<div class="foot lib-card-note"><b class="lib-card-delta ${r[status]}">${r[verdict]}</b><span>${r[plan]}</span></div>
</div>`)}
</div>`;
