// LY-15 note-beside-chart, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for words that explain one chart rather than the whole section: a note panel to sit beside any chart (a label, a short heading, two or three sentences with their figures), dropping below the chart when narrow; a host puts its own chart beside the note or takes the note alone.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure)
// Copy NoteBesideChart and NoteFig into a section file; write the words as children, each figure a <NoteFig v={data.x} f="spec" />.
// Its look: the css below, under [data-lib="LY-15"].
import { format } from "../../tool/index.js";

export const sample = [
 {"figure": 3, "figure_2": 0.035, "figure_3": 0.065},
];

export const css = `
.nc-side { box-sizing: border-box; flex: 1 1 260px; min-width: 0; max-width: 24rem; height: 100%; display: flex; flex-direction: column; border-left: 3px solid var(--blue); padding: 4px 0 4px 20px; }
.nc-side .lib-lab { margin: 0; font-size: 12px; }
.nc-side .nc-head { margin: 8px 0 12px; font: var(--heading-weight) 18px/1.3 var(--heading-font); color: var(--navy); }
.nc-side p.nc-text { margin: 0 0 12px; font-size: 15px; line-height: 1.55; color: var(--ink); }
.nc-side .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
`;

function NoteBesideChart({ kicker = "What this shows", headline = "The gap to plan opened in March", children }) {
  return (
    <div className="nc-side" data-lib="LY-15">
      <p className="lib-lab" data-spot="kicker">{kicker}</p>
      <h3 className="nc-head" data-spot="headline">{headline}</h3>
      {children}
    </div>
  );
}

function NoteFig({ v, f = "," }) {
  return <span className="fg">{format(v, f)}</span>;
}

export default function Preview() {
  const r = sample[0];
  return (
    <NoteBesideChart>
      <p className="nc-text" data-spot="text">Each month since March runs at least <NoteFig v={r.figure} f="{v} points" /> above the planned <NoteFig v={r.figure_2} f=".1%" />.</p>
      <p className="nc-text" data-spot="text-2">June eased to <NoteFig v={r.figure_3} f=".1%" />; one month is too few to call a turn.</p>
    </NoteBesideChart>
  );
}
