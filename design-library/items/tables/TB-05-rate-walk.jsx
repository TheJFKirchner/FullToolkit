// TB-05 rate-walk, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for showing how a renewal rate was reached: experience PMPM, then each adjustment with its basis, factor and signed dollar step, a running total that ties to the cent and an inline walk bar, ending in the required premium and the rate action against current.
// data: title (figure, optional); caption (figure, optional); step (text, one); basis (text, one); factor (text, optional); change (text, one); running (number, one); walk-left (number, one); walk-width (number, one); direction (text, one); required-change (figure, optional); required (figure, optional); action-basis (figure, optional); action-change (figure, optional); action (figure, optional); current-bar (figure, optional); scale-low (figure, optional); scale-high (figure, optional)
// recipe: basis: a^b raises b; walk-left, walk-width, current-bar: % of the walk scale (width 0: a tick); direction: up or dn; the figures (title, caption, required, action, scale) on the first row
// Copy RateWalk into a section file and draw it with the figure's rows: <RateWalk rows={data} />. Its column names are its props (the defaults below name the sample's); factor null: no factor column values.
// Its look: tool/items.css, under [data-lib="TB-05"]; the CSV button: tool/runtime.js.
// frames: any
export const sample = [
 {"title": "Required premium is 5.3% above current; trend adds $36.54", "caption": "Renewal rate build-up, $ PMPM; each factor or step applies to the running total above it, rounded to the cent", "step": "Experience claims", "basis": "Incurred 12 months, completed", "factor": null, "change": null, "running": 400, "walk_left": 16.67, "walk_width": 0, "direction": "up", "required_change": "+89.85", "required": 489.85, "action_basis": "Against current premium, $465.00", "action_change": "+24.85", "action": "+5.3%", "current_bar": 70.83, "scale_low": "$380", "scale_high": "$500"},
 {"step": "Trend", "basis": "6.0% a year, 18 months: 1.06^1.5", "factor": "1.09134", "change": "+36.54", "running": 436.54, "walk_left": 16.67, "walk_width": 30.45, "direction": "up"},
 {"step": "Plan design change", "basis": "Higher cost sharing", "factor": "0.98500", "change": "−6.55", "running": 429.99, "walk_left": 41.66, "walk_width": 5.46, "direction": "dn"},
 {"step": "Large claim pooling, net", "basis": "−$12.00 over $250K, +$9.00 charge", "factor": null, "change": "−3.00", "running": 426.99, "walk_left": 39.16, "walk_width": 2.5, "direction": "dn"},
 {"step": "Credibility blend", "basis": "80% experience, 20% manual at $450.00", "factor": null, "change": "+4.60", "running": 431.59, "walk_left": 39.16, "walk_width": 3.83, "direction": "up"},
 {"step": "Retention", "basis": "Admin and margin, 13.5% of claims", "factor": "1.13500", "change": "+58.26", "running": 489.85, "walk_left": 42.99, "walk_width": 48.55, "direction": "up"},
];

export const basisLine = "Trend from experience midpoint to rating midpoint &middot; walk: blue raises, teal lowers, dark tick total, grey tick current &middot; sample values";

export const css = `
.rw { min-width: 820px; }
.rw th, .rw td { white-space: nowrap; }
.rw td.basis { color: var(--card-muted, var(--muted)); }
.rw td.run { font-weight: 600; }
.rw .wk { text-align: left; width: 150px; padding-right: 2px; }
.walk { position: relative; overflow: hidden; display: block; width: 150px; height: 16px; background: var(--tbl-rule); }
.walk i { position: absolute; top: 2px; height: 12px; background: var(--blue); }
.walk i.dn { background: var(--teal); }
.walk b { position: absolute; top: -3px; width: 3px; height: 22px; background: var(--card-ink, var(--navy)); }
.walk b.cur { background: var(--card-muted, var(--muted)); }
.rw tr.res td { border-top: 1px solid var(--tbl-rule-strong); }
.rw tr.res td:first-child { box-shadow: inset 4px 0 0 var(--blue); }
.rw tr.res td.basis { font-weight: 400; }
.rw tr.res td.act { font: var(--heading-weight) 1.5em var(--heading-font); }
.axis { display: flex; justify-content: space-between; width: 150px; margin-top: 2px; letter-spacing: 0; text-transform: none; color: var(--card-muted, var(--muted)); font-weight: 600; }
`;

// a basis written a^b shows b raised
function Sup({ t }) {
  const m = /^(.*?)\^(\S+)(.*)$/.exec(t || "");
  return m ? <>{m[1]}<sup>{m[2]}</sup>{m[3]}</> : <>{t}</>;
}

// lead: the index of the row to mark as the lead row
function RateWalk({ rows, lead = 1, title = "title", caption = "caption", step = "step", basis = "basis", factor = "factor", change = "change",
  running = "running", walk_left = "walk_left", walk_width = "walk_width", direction = "direction", required_change = "required_change",
  required = "required", action_basis = "action_basis", action_change = "action_change", action = "action", current_bar = "current_bar",
  scale_low = "scale_low", scale_high = "scale_high", csv = "rate-walk" }) {
  const fx = (v) => (v == null ? "" : v.toFixed(2));
  const round = (v) => Math.round(v * 100) / 100;
  const first = (c) => (c == null || !rows.length ? null : rows[0][c]);
  const last = rows[rows.length - 1], end = round(last[walk_left] + last[walk_width]);
  const cur = first(current_bar);
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-05">
      <h2 className="lib-card-label"><span>{first(title)}</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      <p className="cap">{first(caption)}</p>
      <div className="tw" style={{ overflowX: "auto" }}>
        <table className="lib-table rw">
          <thead><tr><th className="left">Step</th><th className="left">Basis</th><th>Factor</th><th>Change ($)</th><th>Running ($)</th><th className="wk">Walk<span className="axis"><span>{first(scale_low)}</span><span>{first(scale_high)}</span></span></th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr className={i === lead ? "on" : ""} key={i}>
                <td className="left">{r[step]}</td><td className="left basis"><Sup t={r[basis]} /></td><td>{factor ? r[factor] : ""}</td><td>{r[change]}</td><td className="run">{fx(r[running])}</td>
                <td className="wk"><span className="walk">{r[walk_width] ? <i className={r[direction] === "dn" ? "dn" : ""} style={{ left: `${r[walk_left]}%`, width: `${r[walk_width]}%` }} /> : <b style={{ left: `${r[walk_left]}%` }} />}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td className="left">Required premium</td><td colSpan={2} /><td>{first(required_change)}</td><td>{fx(first(required))}</td><td className="wk"><span className="walk"><b style={{ left: `${end}%` }} /></span></td></tr>
            <tr className="res"><td className="left">Rate action</td><td className="left basis" colSpan={2}>{first(action_basis)}</td><td>{first(action_change)}</td><td className="act">{first(action)}</td>
              <td className="wk"><span className="walk">{cur == null ? null : <><i style={{ left: `${cur}%`, width: `${round(end - cur)}%` }} /><b className="cur" style={{ left: `${cur}%` }} /></>}<b style={{ left: `${end}%` }} /></span></td></tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default function Preview() { return <RateWalk rows={sample} />; }
