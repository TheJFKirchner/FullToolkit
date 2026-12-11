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

export const css = `
.xa { display: flex; flex-direction: column; padding: 24px 28px 16px; }
.xa > .lib-lab { font-size: 12px; }
.xa .xa-head { margin: 8px 0 0; font: var(--heading-weight) 28px/1.2 var(--heading-font); color: var(--navy); max-width: 26em; }
.xa .xa-lede { margin: 12px 0 0; font-size: 16px; line-height: 1.55; color: var(--ink); max-width: 68ch; }
.xa .xa-list { list-style: none; counter-reset: xa; margin: 24px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 16px 32px; }
.xa .xa-list li { flex-grow: 1; flex-basis: calc((640px - 100%) * 999); min-width: 0; counter-increment: xa; position: relative; padding: 16px 0 0 40px; border-top: 2px solid var(--navy); font-size: 15px; line-height: 1.55; color: var(--ink); }
.xa .xa-list li::before { content: counter(xa); position: absolute; left: 0; top: 14px; width: 26px; height: 26px; border-radius: 50%; background: var(--tint); color: var(--navy); font: 700 13px/26px var(--heading-font); font-variant-numeric: tabular-nums; text-align: center; }
.xa .xa-list b { display: block; margin-bottom: 4px; line-height: 1.4; color: var(--navy); }
.xa .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
`;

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
