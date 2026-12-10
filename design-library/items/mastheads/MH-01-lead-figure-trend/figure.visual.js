// HC-01 plan-tiles, copied from the design library. Edit freely.
// data: label (text, one); value (text, one); status (text, one); actual-bar (number, one); plan-bar (number, one); last-bar (number, optional); verdict (text, one); plan (text, one)
// recipe: One card per measure; the bars as % of one scale per card (actual width, plan and last-year tick positions); status: good or bad against plan; verdict: the gap in words
const file       = "sample";
const label      = "measure";
const value      = "figure";
const status     = "status";
const actual_bar = "actual_bar";
const plan_bar   = "plan_bar";
const last_bar   = null;   // null: no last-year tick
const verdict    = "verdict";
const plan       = "plan";

export const sample = [
 {"measure": "Measure A", "figure": "84%", "status": "good", "actual_bar": 84, "plan_bar": 80, "verdict": "4 points better than plan.", "plan": "Plan 80%"},
];

export default (rows, h) => h.html`${rows.map(r => h.html`
<div class="lib-card lead ${r[status]}">
<div class="lib-lab">${r[label]}</div>
<div class="lib-big">${r[value]}</div>
<p class="lib-said">${r[verdict]}</p>
<div class="lib-tick" role="img" aria-label="${r[label]} ${r[value]}, ${r[plan]}"><div class="a ${r[status] === "bad" ? "bad" : ""}" style="width: ${r[actual_bar]}%;"></div><div class="p" style="left: ${r[plan_bar]}%;"></div>${last_bar && r[last_bar] != null ? h.html`<div class="l" style="left: ${r[last_bar]}%;"></div>` : ""}</div>
</div>`)}`;
