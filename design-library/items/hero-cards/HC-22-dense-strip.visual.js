// HC-22 dense-strip, copied from the design library. Edit freely.
// Use for a compact bar of many measures side by side, each a label, a figure and its change.
// data: label (text, one); value (number, one); change (text, one); status (text, optional); unit (text, optional)
// recipe: One row per cell of the bar; status: good, bad or neutral from the change against plan
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const value  = "figure";
const change = "change";
const status = "status";    // a column holding good, bad or neutral; null: no colour
const unit   = "unit";      // each row's own number format; null: format for every cell
const format = "short.2";

export const css = `
.strip { display: flex; min-width: 0; width: 100%; margin: 6px 0; }
.strip-cell { flex: 1 1 0; min-width: 0; padding: 2px 12px; border-left: 1px solid color-mix(in srgb, currentColor 14%, transparent); color: var(--card-ink, currentColor); }
.strip-cell:first-child { border-left: 0; padding-left: 0; }
.strip-cell:last-child { padding-right: 0; }
.strip-l { font-size: calc(var(--card-label-size, 12px) - 1px); font-weight: 600; color: var(--card-muted, var(--muted)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.strip-val { display: flex; align-items: baseline; gap: 8px; white-space: nowrap; }
.strip-f { margin: 2px 0 0; font: var(--heading-weight) calc(var(--card-figure-size, 44px) * .5)/1.25 var(--heading-font); color: var(--card-ink, var(--navy)); font-variant-numeric: tabular-nums; }
.strip-d { font-size: calc(var(--card-delta-size, 14px) - 2px); font-weight: 700; font-variant-numeric: tabular-nums; }
.strip-d.good { color: var(--good); } .strip-d.bad { color: var(--bad); } .strip-d.neutral { color: var(--neutral); }
`;

export const sample = [
 {"measure": "Measure A", "figure": 62000, "unit": "$short", "change": "+5%", "status": "good"},
 {"measure": "Measure B", "figure": 0.84, "unit": ".0%", "change": "+2 pts", "status": "good"},
 {"measure": "Measure C", "figure": 1200000, "unit": "short.2", "change": "-3%", "status": "bad"},
 {"measure": "Measure D", "figure": 410, "unit": "short.2", "change": "0%", "status": "neutral"},
 {"measure": "Measure E", "figure": 18500, "unit": "$short", "change": "-1%", "status": "bad"},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-card">
  <div class="strip">${rows.map(r => h.html`
  <div class="strip-cell">
    <div class="strip-l">${r[label]}</div>
    <div class="strip-val">
      <div class="strip-f">${h.format(r[value], unit && r[unit] ? r[unit] : format)}</div>
      <div class="strip-d ${status ? r[status] : ""}">${r[change]}</div>
    </div>
  </div>`)}
  </div>
</div>`;
