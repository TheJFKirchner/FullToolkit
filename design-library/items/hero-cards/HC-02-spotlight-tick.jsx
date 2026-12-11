// HC-02 spotlight-tick, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for the page's one lead measure against its target: a large figure with its gap, a sentence saying why, a bar to the target tick and the basis; best used for the headline figure of a report or dashboard, such as loss ratio against target.
// data: label (figure, one); value (figure, one); gap (figure, one); status (figure, one); said (figure, optional); actual-bar (figure, one); target-bar (figure, one); last-bar (figure, optional); scale-low (figure, one); scale-high (figure, one); verdict (figure, optional); ticks (figure, optional); basis (figure, optional)
// recipe: One row, the lead measure: actual-bar, target-bar, last-bar as % of the scale from scale-low to scale-high; status: good or bad against target; gap and verdict in words
// frames: any
// Copy SpotlightTick into a section file and draw it with the figure's rows: <SpotlightTick rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-02"].

export const sample = [
 {"measure": "Medical loss ratio, incurred claims to earned premium", "figure": "86.4%", "gap": "▲ 1.4 pts above target", "status": "bad", "said": "Above the 85.0% target for the second quarter running; higher inpatient cost per admission explains most of the gap.", "actual_bar": 57, "target_bar": 50, "last_bar": 45.5, "scale_low": "75%", "scale_high": "95%", "verdict": "1.4 pts worse than target (lower is better)", "ticks": "Tall tick: target 85.0% · short tick: last year 84.1%", "basis": "Incurred Jan to Dec, paid through Mar (3 months run-out), completed with IBNR · all products"},
];

export const css = `
.fit > [data-visual] { flex: 1; min-height: 0; display: flex; }
.visual-out { flex: 1; display: flex; }
.spot { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.spot .row { display: flex; align-items: baseline; gap: 18px; flex-wrap: wrap; }
.spot .said { color: var(--ink); margin: 6px 0 22px; max-width: 46em; }
.spot .lib-tick { background: var(--paper); }
.spot .lib-tick .l { top: 0; width: 3px; height: 18px; margin-left: -1.5px; background: var(--muted); box-shadow: 0 0 0 1.5px var(--paper); }
.spot .lib-tick .p { margin-left: -1.5px; box-shadow: 0 0 0 1.5px var(--paper); }
.spot .ends { display: flex; justify-content: space-between; font-size: calc(var(--card-note-size, 14px) * .85); color: var(--muted); font-variant-numeric: tabular-nums; margin-top: 6px; }
.spot .foot { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.cardbasis { margin-top: 16px; padding-top: 10px; border-top: 1px solid var(--rule); }
`;
export const basisLine = "Sample values";

// one row: the lead measure. said, lastBar and basis: null for none
function SpotlightTick({ rows, label = "measure", value = "figure", gap = "gap", status = "status", said = "said", actualBar = "actual_bar", targetBar = "target_bar", lastBar = "last_bar", scaleLow = "scale_low", scaleHigh = "scale_high", verdict = "verdict", ticks = "ticks", basis = "basis" }) {
  const r = rows[0];
  if (!r) return null;
  return (
    <div className="lib-card lead spot" data-lib="HC-02">
      <div className="lib-card-label">{r[label]}</div>
      <div className="row"><div className="lib-card-figure">{r[value]}</div><span className={"lib-card-delta " + (r[status] || "")}>{r[gap]}</span></div>
      {said ? <p className="said lib-card-note">{r[said]}</p> : null}
      <div className="lib-tick" role="img" aria-label={`${r[label]} ${r[value]}, ${r[gap]}`}>
        <div className={"a " + (r[status] === "bad" ? "bad" : "")} style={{ width: `${r[actualBar]}%` }} />
        <div className="p" style={{ left: `${r[targetBar]}%` }} />
        {lastBar ? <div className="l" style={{ left: `${r[lastBar]}%` }} /> : null}
      </div>
      <div className="ends"><span>{r[scaleLow]}</span><span>{r[scaleHigh]}</span></div>
      <div className="foot lib-card-note"><b className={"lib-card-delta " + (r[status] || "")}>{r[verdict]}</b><span>{r[ticks]}</span></div>
      {basis ? <div className="cardbasis lib-card-note">{r[basis]}</div> : null}
    </div>
  );
}

export default function Preview() { return <SpotlightTick rows={sample} />; }
