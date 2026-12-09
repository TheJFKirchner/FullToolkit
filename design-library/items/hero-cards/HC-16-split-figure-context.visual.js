// HC-16 split-figure-context, copied from the design library. Edit freely.
// Use for a headline figure that needs its comparisons beside it: a centred figure panel on the left, three labelled comparisons on the right.
// data: label (text, one); value (number, one); unit (text, one); ctx1_label (text, one); ctx1 (number, one); ctx2_label (text, one); ctx2 (number, one); ctx3_label (text, one); ctx3 (number, one); ctx3_change (text, optional); status (text, optional)
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const unit   = "unit";           // each row's own number format
const ctx1_label = "first_name";
const ctx1   = "first";
const ctx2_label = "second_name";
const ctx2   = "second";
const ctx3_label = "third_name";
const ctx3   = "third";
const ctx3_change = "third_change";  // a column with any text (e.g. yes) on a row whose third comparison is a change (sign, bold); empty or null: a plain value
const status = "status";         // a column holding good, bad or neutral; null: none

export const css = `
.hc16-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(400px, 100%), 1fr)); gap: 18px; }
.hc16-card { min-width: 0; }
.hc16-body { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: stretch; margin: calc(var(--card-gap, 8px) * .75) 0; min-height: calc(var(--card-figure-size, 44px) * 2.4); }
.hc16-fig { background: color-mix(in srgb, currentColor 9%, transparent); padding: calc(var(--card-gap, 8px) + 6px); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 6px; min-width: 0; container-type: inline-size; }
.hc16-fig.bad { background: color-mix(in srgb, var(--bad) 18%, transparent); }
.hc16-card .hc16-fig .lib-card-label { position: static; clip-path: none; height: auto; max-width: 100%; width: auto; margin: 0; padding: 0; border: 0; background: none; display: block; text-align: center; white-space: normal; overflow: visible; color: var(--card-muted, var(--muted)); align-self: center; }
.hc16-card .hc16-fig .lib-card-figure { align-self: center; margin: 0; text-align: center; order: 0; font-size: min(calc(var(--card-figure-size, 44px) * 1.5), 27cqi); white-space: nowrap; }
.hc16-ctx { background: color-mix(in srgb, currentColor 9%, transparent); padding: 6px 14px; display: flex; flex-direction: column; justify-content: center; min-width: 0; }
.hc16-ctx div { display: flex; justify-content: space-between; gap: 10px; padding: 6px 0; border-bottom: 1px solid color-mix(in srgb, currentColor 14%, transparent); font-size: var(--card-note-size, 14px); color: var(--card-ink, currentColor); }
.hc16-ctx div:last-child { border-bottom: 0; }
.hc16-ctx div.chg { font-weight: 700; }
.hc16-ctx span:first-child { color: var(--card-muted, var(--muted)); font-weight: 400; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hc16-ctx span:last-child { flex: none; text-align: right; }
`;

export const sample = [
 {"measure": "Measure A", "figure": 412000000, "unit": "$short", "first_name": "Prior year", "first": 388000000, "second_name": "Plan", "second": 405000000, "third_name": "Change", "third": 24000000, "third_change": "yes", "status": "neutral"},
 {"measure": "Measure B", "figure": 486, "unit": "$,.0", "first_name": "Prior year", "first": 455, "second_name": "Plan", "second": 477, "third_name": "Change", "third": 31, "third_change": "yes", "status": "bad"},
 {"measure": "Measure C", "figure": 0.864, "unit": ".1%", "first_name": "Prior year", "first": 0.873, "second_name": "Target", "second": 0.87, "third_name": "Change", "third": -0.009, "third_change": "yes", "status": "good"},
 {"measure": "Measure D", "figure": 71200, "unit": "short", "first_name": "Prior year", "first": 70900, "second_name": "Plan", "second": 71000, "third_name": "Last quarter", "third": 70500, "status": "neutral"},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="hc16-grid">${rows.map(r => h.html`
  <div class="lib-card hc16-card">
    <div class="hc16-body">
    <div class="hc16-fig ${status && r[status] === "bad" ? "bad" : ""}">
      <div class="lib-card-label">${r[label]}</div>
      <div class="lib-card-figure">${h.format(r[value], r[unit])}</div>
    </div>
    <div class="hc16-ctx">
      <div><span>${r[ctx1_label]}</span><span class="mono">${h.format(r[ctx1], r[unit])}</span></div>
      <div><span>${r[ctx2_label]}</span><span class="mono">${h.format(r[ctx2], r[unit])}</span></div>
      ${ctx3_change && r[ctx3_change]
        ? h.html`<div class="chg"><span>${r[ctx3_label]}</span><span class="mono">${h.format(r[ctx3], "+" + r[unit])}</span></div>`
        : h.html`<div><span>${r[ctx3_label]}</span><span class="mono">${h.format(r[ctx3], r[unit])}</span></div>`}
    </div>
    </div>
  </div>`)}
</div>`;
