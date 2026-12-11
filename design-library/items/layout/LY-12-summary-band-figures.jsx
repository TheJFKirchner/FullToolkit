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

export const css = `
.xc { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 20px 40px; background: var(--tint); border-left: 6px solid var(--blue); border-radius: var(--radius); padding: 20px 28px 22px 24px; }
.xc .xc-say { flex: 3 1 420px; min-width: 0; max-width: 36em; }
.xc .lib-lab { margin: 0; font-size: 12px; line-height: 1.3; }
/* the sentence in regular weight, its figures bold: weight carries the emphasis, the colour stays navy on the tint */
.xc .xc-head { margin: 8px 0 0; font: 400 21px/1.4 var(--heading-font); color: var(--navy); }
.xc .xc-head .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
.xc .xc-stats { container-type: inline-size; flex: 2 1 320px; min-width: 0; display: flex; flex-wrap: wrap; gap: 12px 20px; margin: 0; }
.xc .xc-stat { flex: 1 1 calc((330px - 100%) * 999); min-width: 0; padding: 10px 0 0; border-top: 2px solid var(--navy); }
.xc .xc-stat dd { margin: 0; font: var(--heading-weight) 24px/1.15 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; white-space: nowrap; }
.xc .xc-stat dt { margin-top: 6px; font-size: 13px; line-height: 1.35; color: var(--muted); max-width: 16em; }
@container (max-width: 330px) {
  .xc .xc-stat { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); column-gap: 12px; align-items: baseline; }
  .xc .xc-stat dd { font-size: 22px; }
  .xc .xc-stat dt { margin-top: 0; }
}
`;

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
