// LY-11 summary-change-why-act, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for an executive summary on a page that leads to a decision or a next look: a three-column brief (what changed, why, what to look at next), each column one figure and one or two sentences, stacked when narrow; the third label becomes "What to do" only when the data supports a recommendation.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure)
// sits: top
// Copy ChangeWhyAct and BriefCol into a section file; write the words as props and children, each column's figure a formatted value: <BriefCol kicker="What changed" figure={format(data.x, "spec")}>...</BriefCol>.
// Its look: tool/items.css, under [data-lib="LY-11"].
import { format } from "../../tool/index.js";

export const sample = [
 {"figure": 0.068, "figure_2": 4.1, "figure_3": 3200000, "figure_4": 0.035},
];

export const css = `
.xb { container-type: inline-size; padding: 24px 28px 16px; }
.xb .lib-lab { font-size: 12px; }
.xb .xb-head { margin: 8px 0 24px; font: var(--heading-weight) 24px/1.25 var(--heading-font); color: var(--navy); max-width: 30em; }
.xb .xb-cols { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 20px 32px; }
.xb .xb-col { min-width: 0; padding: 14px 0 0; border-top: 2px solid var(--navy); }
.xb .xb-col .lib-lab { margin: 0; color: var(--blue); }
/* the figure opens its sentence, so it sits close to the words and well clear of the label */
.xb .xb-fig { margin: 12px 0 4px; font: var(--heading-weight) 36px/1.1 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; white-space: nowrap; }
.xb .xb-col p:last-child { margin: 0; font-size: 15px; line-height: 1.55; color: var(--ink); max-width: 36ch; }
@container (max-width: 700px) {
  .xb .xb-head { font-size: 22px; margin-bottom: 20px; }
  .xb .xb-cols { grid-auto-flow: row; }
  .xb .xb-col { display: grid; grid-template-columns: 7rem minmax(0, 1fr); column-gap: 16px; align-items: baseline; }
  .xb .xb-col .lib-lab { grid-column: 1 / -1; }
  .xb .xb-fig { margin: 8px 0 0; font-size: 28px; }
}
`;

function ChangeWhyAct({ kicker = "Executive summary", headline, children }) {
  return (
    <section className="lib-panel xb" data-lib="LY-11">
      <p className="lib-lab" data-spot="kicker">{kicker}</p>
      <h2 className="xb-head" data-spot="headline">{headline}</h2>
      <div className="xb-cols">{children}</div>
    </section>
  );
}

// one column: its label, its figure, and the words as children; kickerSpot and textSpot name the editable spots
function BriefCol({ kicker, figure, kickerSpot = "kicker-2", textSpot = "text", children }) {
  return (
    <div className="xb-col"><p className="lib-lab" data-spot={kickerSpot}>{kicker}</p><p className="xb-fig">{figure}</p><p data-spot={textSpot}>{children}</p></div>
  );
}

export default function Preview() {
  const r = sample[0];
  return (
    <ChangeWhyAct headline="Outpatient prices pushed cost per member well past plan; two contracts hold most of the gap">
      <BriefCol kicker="What changed" figure={format(r.figure, "+.1%")} kickerSpot="kicker-2" textSpot="text">Cost per member against last year, about twice the planned {format(r.figure_4, ".1%")}.</BriefCol>
      <BriefCol kicker="Why" figure={format(r.figure_2, "{v.1} pts")} kickerSpot="kicker-3" textSpot="text-2">comes from outpatient prices, mostly imaging and day surgery; use of care is flat.</BriefCol>
      <BriefCol kicker="What to look at next" figure={format(r.figure_3, "$short.1")} kickerSpot="kicker-4" textSpot="text-3">a year rides on the two imaging contracts due for renewal; their prices are the place to look first.</BriefCol>
    </ChangeWhyAct>
  );
}
