// LY-14 note-callout, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for one caveat or implication that must not be missed, never for routine notes: a callout set apart from the body text with an accent bar and a short label (implication turns the amber caveat blue).
// data: figure (number, figure); figure_2 (text, figure)
// Copy NoteCallout and NoteFig into a section file; write the words as children, each figure a <NoteFig v={data.x} f="spec" />.
// Its look: tool/items.css, under [data-lib="LY-14"].
import { format } from "../../tool/index.js";

export const sample = [
 {"figure": 0.08, "figure_2": "1 to 2 points"},
];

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
