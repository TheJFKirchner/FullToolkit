// HC-13 build-up-rows, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a proposed rate change with the three drivers that build it as signed bars from a zero line, checked against the indicated rate; best used in a renewal readout so the underwriter sees the final figure and what made it in one card.
// data: label (text, one); value (text, one); against (text, one); compare (text, optional); status (text, one); basis (text, optional); step (text, one); step-points (text, one); step-left (number, one); step-width (number, one); total-left (number, one); total-width (number, one)
// recipe: One card per group, its rows repeating the card's columns; step, step-points, step-left, step-width: one row per build-up bar, on a scale with zero at 33.33%; total-left, total-width: the total bar
// frames: any
// Copy BuildUpRows into a section file and draw it with the figure's rows: <BuildUpRows rows={data} />. Its column names are
// its props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { Fragment } from "react";

export const sample = [
 {"measure": "Proposed renewal rate change, Group A", "proposed": "+7.5%", "against": "▼ 0.5 pts below", "compare": "the indicated +8.0% · at or above is better", "status": "bad", "basis": "Premium $480 to $516 PMPM · experience incurred Jan to Dec, paid through Mar · points add to the total", "total_left": 33.33, "total_width": 62.5, "step": "Claims trend", "step_points": "+6.0", "step_left": 33.33, "step_width": 50},
 {"measure": "Proposed renewal rate change, Group A", "step": "Experience", "step_points": "+2.5", "step_left": 33.33, "step_width": 20.83},
 {"measure": "Proposed renewal rate change, Group A", "step": "Benefit changes", "step_points": "−1.0", "step_left": 25, "step_width": 8.33},
 {"measure": "Proposed renewal rate change, Group B", "proposed": "+3.0%", "against": "On the indicated +3.0%", "compare": "· at or above is better", "status": "good", "basis": "Premium $420 to $433 PMPM · experience incurred Jan to Dec, paid through Mar · points add to the total", "total_left": 33.33, "total_width": 25, "step": "Claims trend", "step_points": "+6.0", "step_left": 33.33, "step_width": 50},
 {"measure": "Proposed renewal rate change, Group B", "step": "Experience", "step_points": "−2.5", "step_left": 12.5, "step_width": 20.83},
 {"measure": "Proposed renewal rate change, Group B", "step": "Benefit changes", "step_points": "−0.5", "step_left": 29.17, "step_width": 4.17},
];

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.build { display: grid; grid-template-columns: 8.5em 1fr 3.6em; gap: 10px; align-items: center; margin: 18px 0 16px; font-variant-numeric: tabular-nums; }
.build .v { text-align: right; font-weight: 700; color: var(--navy); }
.build .bar { position: relative; overflow-x: clip; height: 14px; }
.build .bar::before { content: ""; position: absolute; left: 33.33%; top: -6px; width: 2px; height: 26px; background: var(--navy); }
.build .bar b { position: absolute; top: 0; height: 14px; background: var(--blue); }
.build .line { grid-column: 1 / -1; border-top: 2px solid var(--navy); }
.build .t { font-weight: 700; color: var(--navy); }
.build .bar b.t { background: var(--navy); }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;
export const basisLine = "Sample values. Bars in rate points either side of zero, scale −4 to +8.";

// value: the total row's column (its name titles the total bar); compare: the words after the change, plain text (null: none).
// A group is the rows sharing a label: its first row carries the card's columns, each row is one bar.
function BuildUpRows({ rows, label = "measure", value = "proposed", against = "against", compare = "compare", status = "status", basis = "basis", step = "step", stepPoints = "step_points", stepLeft = "step_left", stepWidth = "step_width", totalLeft = "total_left", totalWidth = "total_width" }) {
  const labels = [...new Set(rows.map((r) => r[label]))];
  const total = value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ");
  return (
    <div className="lib-cards" data-lib="HC-13">
      {labels.map((l) => {
        const g = rows.filter((p) => p[label] === l), r = g[0];
        return (
          <div className={"lib-card " + (r[status] || "")} key={l}>
            <div className="lib-card-label">{l}</div>
            <div className="lib-card-figure">{r[value]}</div>
            <div className="lib-card-note"><span className={"lib-card-delta " + (r[status] || "")}>{r[against]}</span> {compare ? r[compare] : ""}</div>
            <div className="build lib-card-note" role="img" aria-label={g.map((s) => s[step] + " " + s[stepPoints]).join(", ") + ", " + r[value]}>
              {g.map((s, i) => (
                <Fragment key={i}>
                  <span className="n">{s[step]}</span>
                  <div className="bar"><b style={{ left: s[stepLeft] + "%", width: s[stepWidth] + "%" }} /></div>
                  <span className="v">{s[stepPoints]}</span>
                </Fragment>
              ))}
              <div className="line" />
              <span className="n t">{total}</span>
              <div className="bar"><b className="t" style={{ left: r[totalLeft] + "%", width: r[totalWidth] + "%" }} /></div>
              <span className="v">{r[value]}</span>
            </div>
            <div className="cardbasis lib-card-note">{r[basis]}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function Preview() { return <BuildUpRows rows={sample} />; }
