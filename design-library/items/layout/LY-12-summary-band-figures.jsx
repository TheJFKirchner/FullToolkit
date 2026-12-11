// LY-12 summary-band-figures, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for an executive summary on a dashboard or short page where the summary must take little height: one sentence with its figures inline and two or three supporting figures beside it (below it when narrow).
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure); figure_6 (number, figure); figure_7 (number, figure); figure_8 (number, figure)
// sits: top
// Copy BandFigures, BandStat and SumFig into a section file; write the words as props and children, each inline figure a <SumFig v={data.x} f="spec" />.
// Its look: tool/items.css, under [data-lib="LY-12"].
import { format } from "../../tool/index.js";

export const sample = [
 {"figure": 0.068, "figure_2": 0.006, "figure_3": 412, "figure_4": 2.7, "figure_5": 3.9, "figure_6": 12, "figure_7": 51, "figure_8": 0.09},
];

// headline: the sentence with its inline figures; the supporting figures are the children
function BandFigures({ kicker = "In short", headline, children }) {
  return (
    <section className="xc" data-lib="LY-12">
      <div className="xc-say">
        <p className="lib-lab" data-spot="kicker">{kicker}</p>
        <p className="xc-head" data-spot="headline">{headline}</p>
      </div>
      <dl className="xc-stats">{children}</dl>
    </section>
  );
}

// one supporting figure and its words; spot names the editable spot of the words
function BandStat({ figure, spot = "text", children }) {
  return <div className="xc-stat"><dd>{figure}</dd><dt data-spot={spot}>{children}</dt></div>;
}

function SumFig({ v, f = "," }) {
  return <span className="fg">{format(v, f)}</span>;
}

export default function Preview() {
  const r = sample[0];
  return (
    <BandFigures headline={<>Cost per member rose <SumFig v={r.figure} f=".1%" />, almost all of it from outpatient prices; use of care barely moved at <SumFig v={r.figure_2} f="+.1%" />.</>}>
      <BandStat figure={format(r.figure_3, "$,")} spot="text">cost per member per month</BandStat>
      <BandStat figure={format(r.figure_4, "{v.1} pts")} spot="text-2">above plan, down from {format(r.figure_5, "{v.1}")}</BandStat>
      <BandStat figure={`${format(r.figure_6, ",")} of ${format(r.figure_7, ",")}`} spot="text-3">states above {format(r.figure_8, ".0%")}</BandStat>
    </BandFigures>
  );
}
