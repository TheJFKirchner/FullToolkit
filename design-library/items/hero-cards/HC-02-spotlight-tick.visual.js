// HC-02 spotlight-tick, copied from the design library. Edit freely.
// Use for the page's one lead measure against its target: a large figure with its gap, a sentence saying why, a bar to the target tick and the basis; best used for the headline figure of a report or dashboard, such as loss ratio against target.
// data: label (figure, one); value (figure, one); gap (figure, one); status (figure, one); said (figure, optional); actual-bar (figure, one); target-bar (figure, one); last-bar (figure, optional); scale-low (figure, one); scale-high (figure, one); verdict (figure, optional); ticks (figure, optional); basis (figure, optional)
// recipe: One row, the lead measure: actual-bar, target-bar, last-bar as % of the scale from scale-low to scale-high; status: good or bad against target; gap and verdict in words
// frames: any
// from: james-themes
const file = "sample";
const label = "measure";
const value = "figure";
const gap = "gap";
const status = "status";
const said = "said"; // null: no sentence
const actual_bar = "actual_bar";
const target_bar = "target_bar";
const last_bar = "last_bar"; // null: no last-year tick
const scale_low = "scale_low";
const scale_high = "scale_high";
const verdict = "verdict";
const ticks = "ticks";
const basis = "basis"; // null: no basis line

export const css = `
.fit > [data-visual] { flex: 1; min-height: 0; display: flex; }
.visual-out { flex: 1; display: flex; }
.spot { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.spot .row { display: flex; align-items: baseline; gap: 18px; flex-wrap: wrap; }
.spot .said { color: var(--ink); margin: 6px 0 22px; max-width: 46em; }
.spot .lib-tick { background: var(--paper); }
.spot .lib-tick .l { top: 0; width: 3px; height: 18px; margin-left: -1.5px; background: var(--muted); box-shadow: 0 0 0 1.5px var(--paper); }
.spot .lib-tick .p { margin-left: -1.5px; box-shadow: 0 0 0 1.5px var(--paper); }
.spot .ends { display: flex; justify-content: space-between; font-size: calc(var(--card-note-size, 14px) * .85); color: var(--muted); font-variant-numeric: tabular-nums; margin-top: 6px; }
.spot .foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.cardbasis { margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--rule); }
`;

export const sample = [
 {"measure": "Medical loss ratio, incurred claims to earned premium", "figure": "86.4%", "gap": "▲ 1.4 pts above target", "status": "bad", "said": "Above the 85.0% target for the second quarter running; higher inpatient cost per admission explains most of the gap.", "actual_bar": 57, "target_bar": 50, "last_bar": 45.5, "scale_low": "75%", "scale_high": "95%", "verdict": "1.4 pts worse than target (lower is better)", "ticks": "Tall tick: target 85.0% · short tick: last year 84.1%", "basis": "Incurred Jan to Dec, paid through Mar (3 months run-out), completed with IBNR · all products"},
];

export const basisLine = "Sample values";

export default (rows, h) => {
  const r = rows[0];
  return h.html`
<div class="lib-card lead spot">
<div class="lib-card-label">${r[label]}</div>
<div class="row"><div class="lib-card-figure">${r[value]}</div><span class="lib-card-delta ${r[status]}">${r[gap]}</span></div>
${said ? h.html`<p class="said lib-card-note">${r[said]}</p>` : ""}
<div class="lib-tick" role="img" aria-label="${r[label]} ${r[value]}, ${r[gap]}"><div class="a ${r[status] === "bad" ? "bad" : ""}" style="width: ${r[actual_bar]}%;"></div><div class="p" style="left: ${r[target_bar]}%;"></div>${last_bar ? h.html`<div class="l" style="left: ${r[last_bar]}%;"></div>` : ""}</div>
<div class="ends"><span>${r[scale_low]}</span><span>${r[scale_high]}</span></div>
<div class="foot lib-card-note"><b class="lib-card-delta ${r[status]}">${r[verdict]}</b><span>${r[ticks]}</span></div>
${basis ? h.html`<div class="cardbasis lib-card-note">${r[basis]}</div>` : ""}
</div>`;
};
