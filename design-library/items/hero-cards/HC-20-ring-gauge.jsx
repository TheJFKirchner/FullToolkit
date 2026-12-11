// HC-20 ring-gauge, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for showing how far a figure has come toward its target: a ring filled to the share, the figure inside it, the label and target beside.
// data: label (text, one); value (number, one); target (number, one); note (text, optional)
// frames: any
// Copy RingGauge into a section file and draw it with the figure's rows: <RingGauge rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Measure A", "figure": 62000, "goal": 75000},
 {"measure": "Measure B", "figure": 91000, "goal": 80000},
 {"measure": "Measure C", "figure": 24000, "goal": 60000},
];

export const css = `
.rg { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; }
.rg-ring { position: relative; flex: none; width: calc(var(--card-figure-size, 44px) * 2.8); aspect-ratio: 1; }
.rg-ring svg { display: block; width: 100%; height: 100%; transform: rotate(-90deg); }
.rg-ring circle { fill: none; stroke-width: 10; }
.rg-ring .t { stroke: var(--track); }
.rg-ring .f { stroke: var(--blue); } .rg-ring .f.good { stroke: var(--good); }
.rg-ring .lib-card-figure { position: absolute; inset: 0; margin: 0; display: flex; align-items: center; justify-content: center; font-size: calc(var(--card-figure-size, 44px) * .5); }
.rg-text { flex: 1 1 8em; min-width: 0; display: flex; flex-direction: column; gap: 6px; overflow-wrap: anywhere; }
.rg-text .lib-card-delta { white-space: normal; }
`;
export const basisLine = "Sample values";

// note: a text column for a line under the target (null: none)
function RingGauge({ rows, label = "measure", value = "figure", target = "goal", note = null, fmt = "$short" }) {
  const len = 2 * Math.PI * 45;
  return (
    <div className="lib-cards" data-lib="HC-20">
      {rows.map((r, i) => {
        const share = r[target] ? r[value] / r[target] : 0;
        const met = share >= 1;
        return (
          <div className={"lib-card " + (met ? "good" : "")} key={i}>
            <div className="rg">
              <div className="rg-ring">
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <circle className="t" cx="50" cy="50" r="45" />
                  <circle className={"f " + (met ? "good" : "")} cx="50" cy="50" r="45" strokeDasharray={`${Math.min(share, 1) * len} ${len}`} />
                </svg>
                <div className="lib-card-figure">{format(r[value], fmt)}</div>
              </div>
              <div className="rg-text">
                <div className="lib-card-label">{r[label]}</div>
                <div className={"lib-card-delta " + (met ? "good" : "neutral")}>{format(share, ".0%")} of target</div>
                <div className="lib-card-note">Target {format(r[target], fmt)}</div>
                {note && r[note] ? <div className="lib-card-note">{r[note]}</div> : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Preview() { return <RingGauge rows={sample} />; }
