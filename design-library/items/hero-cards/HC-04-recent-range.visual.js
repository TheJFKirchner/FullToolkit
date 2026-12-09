// HC-04 recent-range, copied from the design library. Edit freely.
// Use for a figure placed within its own recent range, as a marker on a track with the range shaded; best used for utilisation per 1,000 or any rate where the question is whether this period is unusual for it.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); said (text, optional); range-left (number, one); range-width (number, one); now (number, one); scale-low (text, one); scale-high (text, one); range-key (text, optional); now-key (text, optional); basis (text, optional)
// recipe: One card per measure; range-left, range-width: the recent range as % of the scale; now: the current value's position on it; status: good or bad
// frames: any
// from: james-themes
const file = "sample";
const label = "measure";
const value = "figure";
const change = "change";
const compare = "compare"; // the words after the change, in plain text (· lower is better); null: none
const status = "status";
const said = "said";
const range_left = "range_left";
const range_width = "range_width";
const now = "now";
const scale_low = "scale_low";
const scale_high = "scale_high";
const range_key = "range_key";
const now_key = "now_key";
const basis = "basis";

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.said { color: var(--ink); margin: 2px 0 0; }
.rbar { position: relative; overflow-x: clip; height: 22px; margin: 22px 0 6px; }
.rbar .t { position: absolute; left: 0; right: 0; top: 9px; height: 4px; background: var(--track); }
.rbar .r { position: absolute; top: 6px; height: 10px; background: var(--chart-muted); }
.rbar .d { position: absolute; top: 0; width: 22px; height: 22px; margin-left: -11px; box-sizing: border-box; background: var(--blue); border: 3px solid var(--paper); outline: 1.5px solid var(--navy); }
.ends { display: flex; justify-content: space-between; font-size: calc(var(--card-note-size, 14px) * .85); color: var(--muted); font-variant-numeric: tabular-nums; }
.key { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: var(--card-note-size, 14px); color: var(--muted); margin: 10px 0 16px; font-variant-numeric: tabular-nums; }
.key i { display: inline-block; width: 12px; height: 10px; margin-right: 6px; vertical-align: -1px; background: var(--chart-muted); }
.key i.nw { background: var(--blue); }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;

export const sample = [
 {"measure": "Inpatient admissions per 1,000 members", "figure": "62", "change": "▲ 4 on last year", "compare": "· lower is better", "status": "bad", "said": "Near the top of its 24-month range.", "range_left": 30, "range_width": 30, "now": 55, "scale_low": "40", "scale_high": "80", "range_key": "Last 24 months: 52 to 64", "now_key": "Now: 62", "basis": "Rolling 12 months to Dec, incurred, annualised per 1,000 members"},
 {"measure": "Emergency visits per 1,000 members", "figure": "172", "change": "▼ 11 on last year", "compare": "· lower is better", "status": "good", "said": "Near the low end of its 24-month range.", "range_left": 35, "range_width": 46.25, "now": 40, "scale_low": "140", "scale_high": "220", "range_key": "Last 24 months: 168 to 205", "now_key": "Now: 172", "basis": "Rolling 12 months to Dec, incurred, annualised per 1,000 members"},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${r[label]}</div>
<div class="lib-card-figure">${r[value]}</div>
<div class="lib-card-note"><span class="lib-card-delta ${r[status]}">${r[change]}</span> ${compare ? r[compare] : ""}</div>
<p class="said lib-card-note">${r[said]}</p>
<div class="rbar" role="img" aria-label="${r[label]} ${r[value]}; ${r[range_key]}"><div class="t"></div><div class="r" style="left: ${r[range_left]}%; width: ${r[range_width]}%;"></div><div class="d" style="left: ${r[now]}%;"></div></div>
<div class="ends"><span>${r[scale_low]}</span><span>${r[scale_high]}</span></div>
<div class="key"><span><i></i>${r[range_key]}</span><span><i class="nw"></i>${r[now_key]}</span></div>
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`)}
</div>`;
