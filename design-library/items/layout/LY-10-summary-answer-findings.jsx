// LY-10 summary-answer-findings, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for an executive summary at the top of a report or dashboard page when the reader needs the answer and its reasons more than an action: the answer as a one-line headline, a short lede and three numbered key findings side by side (stacked when narrow).
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure)
// sits: top
// Copy AnswerFindings, Finding and SumFig into a section file; write the words as props and children, each figure a <SumFig v={data.x} f="spec" />.
// Its look: tool/items.css, under [data-lib="LY-10"].
import { format } from "../../tool/index.js";

export const sample = [
 {"figure": 0.068, "figure_2": 4.1, "figure_3": 0.006, "figure_4": 3.9, "figure_5": 2.7},
];

function AnswerFindings({ kicker = "Executive summary", headline, lede, children }) {
  return (
    <section className="lib-panel xa" data-lib="LY-10">
      <p className="lib-lab" data-spot="kicker">{kicker}</p>
      <h2 className="xa-head" data-spot="headline">{headline}</h2>
      {lede ? <p className="xa-lede" data-spot="text">{lede}</p> : null}
      <ol className="xa-list" data-spot="bullets">{children}</ol>
    </section>
  );
}

// one numbered finding: a bold lead-in, then the sentence as children
function Finding({ lead, children }) {
  return <li><b>{lead}</b> {children}</li>;
}

function SumFig({ v, f = "," }) {
  return <span className="fg">{format(v, f)}</span>;
}

export default function Preview() {
  const r = sample[0];
  return (
    <AnswerFindings
      headline={<>Cost per member is up <SumFig v={r.figure} f=".1%" /> on last year, about twice the planned rise</>}
      lede="Most of the rise comes from higher prices for outpatient care, not from members using more care; the gap to plan has started to close.">
      <Finding lead="Prices drive the rise.">Outpatient prices add <SumFig v={r.figure_2} f="{v.1} points" /> of it, mostly imaging and day surgery.</Finding>
      <Finding lead="Use is steady.">Visits per thousand members moved <SumFig v={r.figure_3} f=".1%" />, inside the normal range.</Finding>
      <Finding lead="The gap to plan is narrowing.">It fell from <SumFig v={r.figure_4} f="{v.1}" /> to <SumFig v={r.figure_5} f="{v.1} points" /> over the last three months.</Finding>
    </AnswerFindings>
  );
}
