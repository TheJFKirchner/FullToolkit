// HC-06 rank-dots, copied from the design library. Edit freely.
// Use for where one group stands among its peers, as its figure and a numbered row of rank positions with its own filled; best used when a region, product or plan needs to be placed against the others, such as second-highest PMPM of six regions.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); rank (text, one); note (text, optional); basis (text, optional); rank-pos (number, one); rank-of (number, one); first-key (text, optional); last-key (text, optional)
// recipe: One card per measure; rank in words (2nd highest of 6 groups); rank-pos, rank-of: the position and the size of the set, which draw the dots
// frames: any
// from: james-themes
const file = "sample";
const label = "measure";
const value = "figure";
const change = "change";
const compare = "compare"; // the words after the change, in plain text; null: none
const status = "status";
const rank = "rank";
const note = "note";
const basis = "basis";
const rank_pos = "pos";
const rank_of = "set_size";
const first_key = "first_key";
const last_key = "last_key";

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.rank { font: var(--heading-weight) calc(var(--card-figure-size, 44px) * .45)/1.25 var(--heading-font); color: var(--card-ink, var(--navy)); margin: 4px 0 0; }
.dots { display: flex; flex-wrap: wrap; gap: 8px; margin: 20px 0 6px; }
.dots span { flex: 1; max-width: 46px; height: 34px; display: flex; align-items: center; justify-content: center; box-sizing: border-box; border: 1.5px solid var(--navy); background: var(--paper); color: var(--muted); font-size: 13px; font-weight: 600; }
.dots span.on { background: var(--blue); border-color: var(--blue); color: var(--paper); }
.ends { display: flex; justify-content: space-between; font-size: 12px; color: var(--card-muted, var(--muted)); }
.lib-card-note.cardnote { margin: 12px 0 16px; }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;

export const sample = [
 {"measure": "Allowed PMPM, Region North", "figure": "$455", "change": "▲ $18 on last year", "compare": "· lower is better", "status": "bad", "rank": "2nd highest of 6 regions", "pos": 2, "set_size": 6, "first_key": "Highest cost", "last_key": "Lowest", "note": "All regions $412 · highest $470", "basis": "Incurred Jan to Dec, paid through Mar, completed · age and sex adjusted"},
 {"measure": "Generic dispensing rate, Product B", "figure": "88%", "change": "▲ 2 pts on last year", "compare": "· higher is better", "status": "good", "rank": "Highest of 5 products", "pos": 1, "set_size": 5, "first_key": "Highest rate", "last_key": "Lowest", "note": "All products 84% · lowest 79%", "basis": "Pharmacy scripts paid Jan to Dec · share of scripts filled as generic"},
];

export const basisLine = "Sample values";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${r[label]}</div>
<div class="lib-card-figure">${r[value]}</div>
<div class="lib-card-note"><span class="lib-card-delta ${r[status]}">${r[change]}</span> ${compare ? r[compare] : ""}</div>
<p class="rank">${r[rank]}</p>
<div class="dots" role="img" aria-label="${r[rank]}">${Array.from({ length: r[rank_of] }, (_, i) => h.html`<span class="${i + 1 === r[rank_pos] ? "on" : ""}">${i + 1}</span>`)}</div>
<div class="ends" style="max-width: ${54 * r[rank_of] - 8}px;"><span>${r[first_key]}</span><span>${r[last_key]}</span></div>
<p class="lib-card-note cardnote">${r[note]}</p>
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`)}
</div>`;
