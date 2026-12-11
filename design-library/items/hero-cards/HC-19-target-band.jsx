// HC-19 target-band, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for showing a figure against its target: a progress band along the card's bottom edge, filled to the figure's share of target, with a tick at the target.
// data: label (text, one); value (number, one); target (number, one); note (text, optional)
// frames: any
// Copy TargetBand into a section file and draw it with the figure's rows: <TargetBand rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "goal": 75000},
 {"measure": "Measure B", "figure": 91000, "goal": 80000},
 {"measure": "Measure C", "figure": 24000, "goal": 60000},
];

export const css = `
.tb-band { position: relative; height: 10px; background: var(--track); margin-top: 18px; overflow-x: clip; }
.tb-band b { position: absolute; left: 0; top: 0; bottom: 0; background: var(--blue); }
.tb-band b.good { background: var(--good); }
.tb-band i { position: absolute; top: -6px; bottom: -6px; width: 2px; background: var(--ink); }
.tb-foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
`;
export const basisLine = "Sample values";

// note: a text column for a note beside the target (null: none)
function TargetBand({ rows, label = "measure", value = "figure", target = "goal", note = null, fmt = "$short" }) {
  return (
    <div className="lib-cards" data-lib="HC-19">
      {rows.map((r, i) => {
        const share = r[target] ? r[value] / r[target] : 0;
        const top = Math.max(1, share);
        const met = share >= 1;
        return (
          <div className={"lib-card " + (met ? "good" : "")} key={i}>
            <div className="lib-card-label">{r[label]}</div>
            <div className="lib-card-figure">{format(r[value], fmt)}</div>
            <div className="tb-foot">
              <span className="lib-card-note">Target {format(r[target], fmt)}{note && r[note] ? " · " + r[note] : ""}</span>
              <span className={"lib-card-delta " + (met ? "good" : "neutral")}>{format(share, ".0%")} of target</span>
            </div>
            <div className="tb-band"><b className={met ? "good" : ""} style={{ width: `${(share / top) * 100}%` }} /><i style={{ left: `calc(${(1 / top) * 100}% - 1px)` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

export default function Preview() { return <TargetBand rows={sample} />; }
