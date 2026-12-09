// HC-03 split-strip, copied from the design library. Edit freely.
// Use for a figure with the parts that make it up, as one share strip and a key of values and shares; best used when a total such as PMPM or member months needs its split by service category or product beside it.
// data: label (text, one); value (text, one); change (text, one); status (text, one); compare (text, optional); basis (text, optional); part (text, one); part-value (text, one); part-share (number, one)
// recipe: One card per measure, its first row carrying the card's columns; part, part-value, part-share: one row per part of the strip and its key (share as a fraction)
// frames: any
// from: james-themes
const file = "sample";
const label = "measure";
const value = "figure";
const change = "change";
const status = "status";
const compare = "compare";
const basis = "basis";
const part = "part";
const part_value = "part_figure";
const part_share = "part_share";
const part_share_format = ".0%";

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.strip { display: flex; height: 18px; margin: 18px 0 12px; outline: 1.5px solid var(--navy); }
.strip span { display: block; height: 18px; box-sizing: border-box; border-right: 2px solid var(--paper); }
.strip span:last-child { border-right: none; }
.key { display: grid; grid-template-columns: auto 1fr auto auto; gap: 7px 12px; align-items: center; font-size: var(--card-note-size, 14px); font-variant-numeric: tabular-nums; margin-bottom: 16px; }
.key i { display: block; width: 12px; height: 12px; box-sizing: border-box; border: 1.5px solid var(--navy); }
.key .v { text-align: right; font-weight: 600; color: var(--navy); }
.key .s { text-align: right; color: var(--muted); min-width: 3em; }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }

.c1 { background: var(--navy); } .c2 { background: var(--blue); } .c3 { background: var(--teal); } .c4 { background: var(--green); }
`;

export const sample = [
 {"measure": "Allowed cost per member per month", "figure": "$412", "change": "▲ $24 (6.2%)", "status": "bad", "compare": "on last year's $388 · lower is better", "basis": "Incurred Jan to Dec, paid through Mar, completed · by service category", "part": "Inpatient", "part_figure": "$128", "part_share": 0.31},
 {"measure": "Allowed cost per member per month", "part": "Professional", "part_figure": "$112", "part_share": 0.27},
 {"measure": "Allowed cost per member per month", "part": "Outpatient", "part_figure": "$98", "part_share": 0.24},
 {"measure": "Allowed cost per member per month", "part": "Pharmacy", "part_figure": "$74", "part_share": 0.18},
 {"measure": "Member months", "figure": "1.20M", "change": "▲ 36K (3.1%)", "status": "neutral", "compare": "on last year's 1.164M · volume, not good or bad", "basis": "Jan to Dec, average 100,000 members · by product", "part": "Product A", "part_figure": "600K", "part_share": 0.5},
 {"measure": "Member months", "part": "Product B", "part_figure": "360K", "part_share": 0.3},
 {"measure": "Member months", "part": "Product C", "part_figure": "240K", "part_share": 0.2},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-cards">${h.unique(rows, label).map(l => { const g = rows.filter(p => p[label] === l), r = g[0]; return h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${l}</div>
<div class="lib-card-figure">${r[value]}</div>
<div class="lib-card-note"><span class="lib-card-delta ${r[status]}">${r[change]}</span> <span class="cmp">${r[compare]}</span></div>
<div class="strip" role="img" aria-label="${g.map(p => p[part] + " " + h.format(p[part_share], part_share_format)).join(", ")}">${g.map((p, i) => h.html`<span class="c${i % 4 + 1}" style="width: ${Math.round(p[part_share] * 10000) / 100}%;"></span>`)}</div>
<div class="key">${g.map((p, i) => h.html`<i class="c${i % 4 + 1}"></i><span>${p[part]}</span><span class="v">${p[part_value]}</span><span class="s">${h.format(p[part_share], part_share_format)}</span>`)}</div>
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`; })}
</div>`;
