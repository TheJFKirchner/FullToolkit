// HC-03 split-strip, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a figure with the parts that make it up, as one share strip and a key of values and shares; best used when a total such as PMPM or member months needs its split by service category or product beside it.
// data: label (text, one); value (text, one); change (text, one); status (text, one); compare (text, optional); basis (text, optional); part (text, one); part-value (text, one); part-share (number, one)
// recipe: One card per measure, its first row carrying the card's columns; part, part-value, part-share: one row per part of the strip and its key (share as a fraction)
// Copy SplitStrip into a section file and draw it with the figure's rows: <SplitStrip rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-03"].
import React from "react";
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Allowed cost per member per month", "figure": "$412", "change": "▲ $24 (6.2%)", "status": "bad", "compare": "on last year's $388 · lower is better", "basis": "Incurred Jan to Dec, paid through Mar, completed · by service category", "part": "Inpatient", "part_figure": "$128", "part_share": 0.31},
 {"measure": "Allowed cost per member per month", "part": "Professional", "part_figure": "$112", "part_share": 0.27},
 {"measure": "Allowed cost per member per month", "part": "Outpatient", "part_figure": "$98", "part_share": 0.24},
 {"measure": "Allowed cost per member per month", "part": "Pharmacy", "part_figure": "$74", "part_share": 0.18},
 {"measure": "Member months", "figure": "1.20M", "change": "▲ 36K (3.1%)", "status": "neutral", "compare": "on last year's 1.164M · volume, not good or bad", "basis": "Jan to Dec, average 100,000 members · by product", "part": "Product A", "part_figure": "600K", "part_share": 0.5},
 {"measure": "Member months", "part": "Product B", "part_figure": "360K", "part_share": 0.3},
 {"measure": "Member months", "part": "Product C", "part_figure": "240K", "part_share": 0.2},
];

// one card per measure: its first row carries the card's columns; every row of the measure is one part of the strip
function SplitStrip({ rows, label = "measure", value = "figure", change = "change", status = "status", compare = "compare", basis = "basis", part = "part", partValue = "part_figure", partShare = "part_share", shareFmt = ".0%" }) {
  const labels = [...new Set(rows.map((r) => r[label]))];
  return (
    <div className="lib-cards" data-lib="HC-03">
      {labels.map((l) => {
        const g = rows.filter((p) => p[label] === l), r = g[0];
        return (
          <div className={"lib-card " + (r[status] || "")} key={l}>
            <div className="lib-card-label">{l}</div>
            <div className="lib-card-figure">{r[value]}</div>
            <div className="lib-card-note"><span className={"lib-card-delta " + (r[status] || "")}>{r[change]}</span> <span className="cmp">{r[compare]}</span></div>
            <div className="strip" role="img" aria-label={g.map((p) => p[part] + " " + format(p[partShare], shareFmt)).join(", ")}>
              {g.map((p, i) => <span key={i} className={"c" + (i % 4 + 1)} style={{ width: `${Math.round(p[partShare] * 10000) / 100}%` }} />)}
            </div>
            <div className="key">
              {g.map((p, i) => (
                <React.Fragment key={i}>
                  <i className={"c" + (i % 4 + 1)} /><span>{p[part]}</span><span className="v">{p[partValue]}</span><span className="s">{format(p[partShare], shareFmt)}</span>
                </React.Fragment>
              ))}
            </div>
            <div className="cardbasis lib-card-note">{r[basis]}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function Preview() { return <SplitStrip rows={sample} />; }
