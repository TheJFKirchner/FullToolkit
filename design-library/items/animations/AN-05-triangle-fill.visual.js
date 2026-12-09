// AN-05 triangle-fill, copied from the design library. Edit freely.
// Use for an animated chart, placed whole (a motion moves a chart the project already has): a paid claims development triangle that fills in one calendar diagonal at a time and ends on the latest diagonal highlighted, so the reader sees that each new month of payments adds one diagonal.
// data: title (figure, optional); caption (figure, optional); label (text, one); lag (number, one or more); key-note (figure, optional)
// recipe: One row per incurral month; lag: one column per month since incurred, cumulative paid, empty after the latest diagonal (empty cells become gaps)
// attaches: table
// fits: deck, report
// from: design-library
const file     = "sample";
const title    = "title";    // a figure: the heading; null: none
const caption  = "caption";  // a figure: the line under it; null: none
const label    = "incurred";
const lag      = ["lag_0", "lag_1", "lag_2", "lag_3", "lag_4", "lag_5"];
const key_note = "note";    // a figure: the line under the table; null: none
const format   = ",";

/* A cell's calendar diagonal is its row plus its column. Each diagonal lands 320ms after the one before; the last one is the
   latest payment month and is marked. An empty cell is a gap. */

export const css = `
/* Each value cell lands (opacity, 450ms) after a delay of 320ms per diagonal, set on the cell; only under .play. */
.play .tri td.v { animation: land .45s ease-out both; }
@keyframes land { from { opacity: 0; } }
.play .tri-key { animation: land .5s ease-out 2s both; }
.tri { table-layout: fixed; }
.tri th:first-child, .tri td:first-child { width: 120px; }
.tri td.gap { background: var(--wash); }
.tri td.now { background: var(--tint); color: var(--navy); font-weight: 700; box-shadow: inset 0 -3px 0 var(--blue); }
.tri-head { display: flex; justify-content: flex-end; }
.tri-head .lib-lab { width: calc(100% - 120px); text-align: center; padding-bottom: 2px; }
.tri-key { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 14px; color: var(--ink); }
.tri-key i { display: inline-block; width: 26px; height: 16px; background: var(--tint); box-shadow: inset 0 -3px 0 var(--blue); }
`;

export const sample = [
 {"title": "June payments complete the latest diagonal", "caption": "Cumulative paid claims, $K, by incurred month and months since incurred · paid through Jun", "incurred": "Jan", "lag_0": 118, "lag_1": 302, "lag_2": 352, "lag_3": 368, "lag_4": 374, "lag_5": 377, "note": "Latest diagonal: payments made in Jun, $1,908K paid to date across all six months"},
 {"incurred": "Feb", "lag_0": 112, "lag_1": 291, "lag_2": 340, "lag_3": 355, "lag_4": 361, "lag_5": null},
 {"incurred": "Mar", "lag_0": 125, "lag_1": 318, "lag_2": 371, "lag_3": 388, "lag_4": null, "lag_5": null},
 {"incurred": "Apr", "lag_0": 120, "lag_1": 309, "lag_2": 360, "lag_3": null, "lag_4": null, "lag_5": null},
 {"incurred": "May", "lag_0": 116, "lag_1": 300, "lag_2": null, "lag_3": null, "lag_4": null, "lag_5": null},
 {"incurred": "Jun", "lag_0": 122, "lag_1": null, "lag_2": null, "lag_3": null, "lag_4": null, "lag_5": null},
];

export const basisLine = "Sample values";

export const wrapHtml = {
  before: "<div class=\"lib-panel\">",
  basisClass: "lib-source",
  after: "</div>",
};

export default (rows, h) => h.html`
${h.first(rows, title) == null ? "" : h.html`<h2>${h.first(rows, title)}</h2>`}${h.first(rows, caption) == null ? "" : h.html`<p class="cap">${h.first(rows, caption)}</p>`}
<div class="tri-head"><span class="lib-lab">Months since incurred</span></div>
<table class="lib-table tri">
<thead><tr><th class="left">${h.title(label)}</th>${lag.map(c => h.html`<th>${h.title(c)}</th>`)}</tr></thead>
<tbody>${rows.map((r, i) => h.html`<tr><td class="left">${r[label]}</td>${lag.map((c, k) => (r[c] == null ? h.html`<td class="gap"></td>` : h.html`<td class="v${i + k === rows.length - 1 ? " now" : ""}" style="animation-delay: ${(i + k) * 320}ms;">${h.format(r[c], format)}</td>`))}</tr>`)}</tbody>
</table>
${h.first(rows, key_note) == null ? "" : h.html`<div class="tri-key"><i></i><span>${h.first(rows, key_note)}</span></div>`}`;
