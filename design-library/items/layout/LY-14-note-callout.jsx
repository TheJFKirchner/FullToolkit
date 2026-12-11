// LY-14 note-callout, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for one caveat or implication that must not be missed, never for routine notes: a callout set apart from the body text with an accent bar and a short label (implication turns the amber caveat blue).
// data: figure (number, figure); figure_2 (text, figure)
// Copy NoteCallout and NoteFig into a section file; write the words as children, each figure a <NoteFig v={data.x} f="spec" />.
// Its look: tool/items.css, under [data-lib="LY-14"].
import { format } from "../../tool/index.js";

export const sample = [
 {"figure": 0.08, "figure_2": "1 to 2 points"},
];

export const css = `
.nb { display: flex; gap: 12px; max-width: 42rem; background: color-mix(in srgb, var(--bad) 7%, var(--paper)); border-left: 4px solid var(--bad); border-radius: var(--radius); padding: 16px 20px 18px 16px; }
.nb.implication { border-left-color: var(--blue); background: var(--tint); }
.nb .nb-mark { flex: 0 0 24px; height: 24px; border-radius: 50%; background: var(--bad); color: var(--paper); font: 700 15px/24px var(--heading-font); text-align: center; }
.nb.implication .nb-mark { background: var(--blue); }
.nb .nb-body { min-width: 0; }
/* the label sits on the mark's centre line; its colour is the accent darkened with ink so it holds on the tinted ground */
.nb .lib-lab { margin: 0; font-size: 12px; line-height: 24px; color: color-mix(in srgb, var(--bad) 78%, var(--ink)); }
.nb.implication .lib-lab { color: color-mix(in srgb, var(--blue) 78%, var(--ink)); }
.nb .nb-text { margin: 4px 0 0; font-size: 15px; line-height: 1.55; color: var(--ink); }
.nb .nb-text + .nb-text { margin-top: 8px; font-weight: 600; }
.nb .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
`;

function NoteCallout({ kicker = "Read with care", implication = false, children }) {
  return (
    <aside className={"nb" + (implication ? " implication" : "")} data-lib="LY-14">
      <div className="nb-mark" aria-hidden="true">!</div>
      <div className="nb-body">
        <p className="lib-lab" data-spot="kicker">{kicker}</p>
        {children}
      </div>
    </aside>
  );
}

function NoteFig({ v, f = "," }) {
  return <span className="fg">{format(v, f)}</span>;
}

export default function Preview() {
  const r = sample[0];
  return (
    <NoteCallout>
      <p className="nb-text" data-spot="text">The latest three months are not complete: about <NoteFig v={r.figure} f=".0%" /> of their cost is still to be paid, so the trend for them is likely to rise by <NoteFig v={r.figure_2} f="text" />.</p>
      <p className="nb-text" data-spot="text-2">Compare like with like: judge the year on the months up to the last complete quarter.</p>
    </NoteCallout>
  );
}
