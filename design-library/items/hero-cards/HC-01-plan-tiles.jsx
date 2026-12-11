// HC-01 plan-tiles, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for supporting measures as tiles against plan: the value, a bar to the plan tick and last year, a status top bar and note.
// data: label (text, one); value (text, one); status (text, one); actual-bar (number, one); plan-bar (number, one); last-bar (number, optional); verdict (text, one); plan (text, one)
// recipe: One card per measure; the bars as % of one scale per card (actual width, plan and last-year tick positions); status: good or bad against plan; verdict: the gap in words
// frames: any
// Copy PlanTiles into a section file and draw it with the figure's rows: <PlanTiles rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-01"].

export const sample = [
 {"measure": "Measure A", "figure": "84%", "status": "good", "actual_bar": 84, "plan_bar": 80, "last_bar": 76, "verdict": "4 pts better than plan", "plan": "Plan 80%"},
 {"measure": "Measure B", "figure": "$62K", "status": "bad", "actual_bar": 70, "plan_bar": 60, "last_bar": 64, "verdict": "$6K over plan", "plan": "Plan $56K"},
 {"measure": "Measure C", "figure": "18 days", "status": "good", "actual_bar": 45, "plan_bar": 55, "last_bar": 50, "verdict": "2 days faster than plan", "plan": "Plan 20 days"},
];

export const css = `
.foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
/* last-year tick: full bar height in muted grey with a paper edge (the plan tick stays taller and darker), so it reads on the bar and the track in every theme */
.lib-tick .l { top: 0; width: 3px; height: 18px; margin-left: -1.5px; background: var(--muted); box-shadow: 0 0 0 1.5px var(--paper); }
.lib-tick .p { margin-left: -1.5px; box-shadow: 0 0 0 1.5px var(--paper); }
`;
export const basisLine = "Sample values. Bar = actual, tall tick = plan, short tick = last year.";

// last-year tick: lastBar null for none; each bar is a % of one scale per card
function PlanTiles({ rows, label = "measure", value = "figure", status = "status", actualBar = "actual_bar", planBar = "plan_bar", lastBar = "last_bar", verdict = "verdict", plan = "plan" }) {
  return (
    <div className="lib-cards" data-lib="HC-01">
      {rows.map((r, i) => (
        <div className={"lib-card " + (r[status] || "")} key={i}>
          <div className="lib-card-label">{r[label]}</div>
          <div className="lib-card-figure">{r[value]}</div>
          <div className="lib-tick" role="img" aria-label={`${r[label]} ${r[value]}, ${r[verdict]}`}>
            <div className={"a " + (r[status] === "bad" ? "bad" : "")} style={{ width: `${r[actualBar]}%` }} />
            <div className="p" style={{ left: `${r[planBar]}%` }} />
            {lastBar && r[lastBar] != null ? <div className="l" style={{ left: `${r[lastBar]}%` }} /> : null}
          </div>
          <div className="foot lib-card-note"><b className={"lib-card-delta " + (r[status] || "")}>{r[verdict]}</b><span>{r[plan]}</span></div>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <PlanTiles rows={sample} />; }
