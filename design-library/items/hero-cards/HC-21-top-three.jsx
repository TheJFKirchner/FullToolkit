// HC-21 top-three, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for showing the three largest items of one measure: ranked rows, each a name, a value and a share bar.
// data: label (text, one); name (text, one); value (number, one); share (number, optional)
// recipe: the figure returns the three largest rows, largest first (a section never sorts)
// frames: any
// Copy TopThree into a section file and draw it with the figure's rows: <TopThree rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-21"].
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A by group", "item": "Group One", "figure": 480000, "share": 0.38},
 {"measure": "Measure A by group", "item": "Group Two", "figure": 310000, "share": 0.25},
 {"measure": "Measure A by group", "item": "Group Three", "figure": 190000, "share": 0.15},
 {"measure": "Measure A by group", "item": "Group Four", "figure": 90000, "share": 0.07},
];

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
export const basisLine = "Sample values";

// share: each item's share of the whole (0 to 1); null: the bar is the value against the largest
function TopThree({ rows, label = "measure", name = "item", value = "figure", share = "share", fmt = "$short" }) {
  const top = rows.slice().sort((a, b) => b[value] - a[value]).slice(0, 3);   // the three largest, whatever the rows' order
  const max = top.length ? top[0][value] : 1;
  const most = Math.max(...top.map((x) => (share && x[share]) || 0));
  return (
    <div className="lib-card" data-lib="HC-21">
      <div className="lib-card-label">{rows.length ? rows[0][label] : ""}</div>
      {top.map((r, i) => (
        <div className="tt-row" key={i}>
          <span className="tt-rank">{i + 1}</span>
          <span className="tt-name">{r[name]}</span>
          <span className="tt-val">{format(r[value], fmt)}{share && r[share] != null ? " · " + format(r[share], ".0%") : ""}</span>
          <div className="tt-bar"><b style={{ width: `${(share && r[share] != null ? r[share] / most : r[value] / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <TopThree rows={sample} />; }
