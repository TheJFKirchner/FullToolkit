// LY-13 note-findings-list, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for the regular commentary under a section or chart: a short findings list under a heading, each bullet a bold lead-in and one sentence with its figure.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure)
// Copy FindingsList, FindingItem and NoteFig into a section file; write the words as props and children, each figure a <NoteFig v={data.x} f="spec" />.
// Its look: tool/items.css, under [data-lib="LY-13"].
import { format } from "../../tool/index.js";

export const sample = [
 {"figure": 0.059, "figure_2": 0.074, "figure_3": 100000, "figure_4": 0.4, "figure_5": 0.08},
];

export const css = `
.na { max-width: 42rem; }
.na .na-head { margin: 0 0 12px; font: var(--heading-weight) 18px/1.3 var(--heading-font); color: var(--navy); }
.na ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.na li { position: relative; padding: 0 0 0 20px; font-size: 15px; line-height: 1.55; color: var(--ink); }
.na li::before { content: ""; position: absolute; left: 1px; top: .62em; width: 6px; height: 6px; background: var(--blue); border-radius: 1px; }
.na li b { color: var(--navy); }
.na .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
`;

function FindingsList({ headline, children }) {
  return (
    <section className="na" data-lib="LY-13">
      <h3 className="na-head" data-spot="headline">{headline}</h3>
      <ul data-spot="bullets">{children}</ul>
    </section>
  );
}

// one bullet: a bold lead-in, then the sentence as children
function FindingItem({ lead, children }) {
  return <li><b>{lead}</b> {children}</li>;
}

function NoteFig({ v, f = "," }) {
  return <span className="fg">{format(v, f)}</span>;
}

export default function Preview() {
  const r = sample[0];
  return (
    <FindingsList headline="What the monthly figures show">
      <FindingItem lead="The rise is steady, not a spike.">Every month since the spring sits between <NoteFig v={r.figure} f=".1%" /> and <NoteFig v={r.figure_2} f=".1%" /> above the same month last year.</FindingItem>
      <FindingItem lead="Large claims are not the cause.">Leaving out claims over <NoteFig v={r.figure_3} f="$short" /> lowers the trend by only <NoteFig v={r.figure_4} f="{v.1} points" />.</FindingItem>
      <FindingItem lead="The newest months will move.">About <NoteFig v={r.figure_5} f=".0%" /> of their cost is still to be paid, so read them as a floor.</FindingItem>
    </FindingsList>
  );
}
