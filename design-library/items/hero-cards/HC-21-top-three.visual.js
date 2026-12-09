// HC-21 top-three, copied from the design library. Edit freely.
// Use for showing the three largest items of one measure: ranked rows, each a name, a value and a share bar.
// data: label (text, one); name (text, one); value (number, one); share (number, optional)
// frames: any
// from: design-library
const file   = "sample";
const label  = "measure";
const name   = "item";
const value  = "figure";
const share  = "share";     // each item's share of the whole (0 to 1); null: the bar is the value against the largest
const format = "$short";

export const css = `
.tt-row { display: grid; grid-template-columns: 1.4em minmax(0, 1fr) auto; column-gap: 10px; align-items: baseline; padding-top: 10px; }
.tt-rank { color: var(--muted); font-variant-numeric: tabular-nums; font-size: var(--card-note-size, 14px); }
.tt-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--card-note-size, 14px); color: var(--ink); }
.tt-val { font-weight: 700; font-variant-numeric: tabular-nums; font-size: var(--card-note-size, 14px); color: var(--navy); }
.tt-bar { grid-column: 2 / 4; height: 6px; background: var(--track); margin-top: 6px; }
.tt-bar b { display: block; height: 100%; max-width: 100%; background: var(--blue); }
.lib-card-label + .tt-row .tt-bar b { background: var(--navy); }
.lib-card-label + .tt-row .tt-name { font-weight: 600; }
`;

export const sample = [
 {"measure": "Measure A by group", "item": "Group One", "figure": 480000, "share": 0.38},
 {"measure": "Measure A by group", "item": "Group Two", "figure": 310000, "share": 0.25},
 {"measure": "Measure A by group", "item": "Group Three", "figure": 190000, "share": 0.15},
 {"measure": "Measure A by group", "item": "Group Four", "figure": 90000, "share": 0.07},
];

export const basisLine = "Sample values";

export default (rows, h) => {
  const top = rows.slice().sort((a, b) => b[value] - a[value]).slice(0, 3);
  const max = top.length ? top[0][value] : 1;
  return h.html`
<div class="lib-card">
  <div class="lib-card-label">${h.first(rows, label)}</div>
  ${top.map((r, i) => h.html`
  <div class="tt-row">
    <span class="tt-rank">${i + 1}</span>
    <span class="tt-name">${r[name]}</span>
    <span class="tt-val">${h.format(r[value], format)}${share && r[share] != null ? " · " + h.format(r[share], ".0%") : ""}</span>
    <div class="tt-bar"><b style="width:${(share && r[share] != null ? r[share] / Math.max(...top.map(x => x[share] || 0)) : r[value] / max) * 100}%"></b></div>
  </div>`)}
</div>`;
};
