// TB-07 heat-matrix-target, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for spotting where and when a book runs over target: loss ratio by group and period (such as product and quarter) with every cell shaded by its distance from target (good below, bad above, in three steps), over-target figures in bold so the reading survives greyscale, a premium-weighted overall column and total.
// data: label (text, one); premium (number, one); period (number, one or more); overall (number, one); against (text, one); status (text, one); total-premium (figure, optional); total-overall (figure, optional); total-against (figure, optional); total-period (number, any); target (figure, optional)
// recipe: period: one column per period, as a fraction; overall: the premium-weighted figure; against: overall minus target in points with its arrow; status: bad above target, good below; total-period: the total row, one column per period; target: the target ratio as a fraction, on the first row
// Copy HeatMatrix into a section file and draw it with the figure's rows: <HeatMatrix rows={data} />. Its column names are its props (the defaults below name the sample's).
// Its look: tool/items.css, under [data-lib="TB-07"]; the shading uses the theme's good and bad colours; the CSV button: tool/runtime.js.
// frames: any
import { format, title as titleOf } from "../../tool/index.js";

export const sample = [
 {"group": "Product A", "premium": 4000, "Q1": 0.82, "Q2": 0.84, "Q3": 0.86, "Q4": 0.83, "overall": 0.838, "against": "▼ −1.2 pts", "status": "good", "total_premium": 11500, "total_1": 0.832, "total_2": 0.844, "total_3": 0.866, "total_4": 0.853, "total_overall": 0.849, "total_against": "▼ −0.1 pts", "target": 0.85},
 {"group": "Product B", "premium": 3000, "Q1": 0.88, "Q2": 0.91, "Q3": 0.93, "Q4": 0.9, "overall": 0.905, "against": "▲ +5.5 pts", "status": "bad"},
 {"group": "Product C", "premium": 2000, "Q1": 0.8, "Q2": 0.79, "Q3": 0.82, "Q4": 0.81, "overall": 0.805, "against": "▼ −4.5 pts", "status": "good"},
 {"group": "Product D", "premium": 1500, "Q1": 0.86, "Q2": 0.84, "Q3": 0.89, "Q4": 0.92, "overall": 0.878, "against": "▲ +2.8 pts", "status": "bad"},
 {"group": "Product E", "premium": 1000, "Q1": 0.76, "Q2": 0.78, "Q3": 0.75, "Q4": 0.79, "overall": 0.77, "against": "▼ −8.0 pts", "status": "good"},
];

export const basisLine = "Incurred claims with three months' run-out, completed / earned premium &middot; year and total weighted by premium &middot; sample values";

export const css = `
.tw { overflow-x: auto; }
.hmx { min-width: 760px; }
.hmx th, .hmx td { white-space: nowrap; }
.hmx .yr { border-left: 1.5px solid var(--tbl-rule-strong); }
.hmx td.hm { border: 1px solid var(--tbl-rule); }
.hmx td.hm.yr { border-left: 1.5px solid var(--tbl-rule-strong); }
.hmx tbody tr:hover td.hm, .hmx tr.on td.hm { box-shadow: inset 0 2px 0 var(--blue), inset 0 -2px 0 var(--blue); }
.scale { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin: 0 0 8px; font-size: var(--card-note-size, 12px); color: var(--card-muted, var(--muted)); }
.scale .steps { display: inline-flex; }
.scale .steps span { width: 30px; height: 14px; border: 1px solid var(--tbl-rule); margin-right: -1px; }
`;

// lead: the index of the row to mark as the lead row; period: the period columns; total_period: the total row's, in the same order
function HeatMatrix({ rows, lead = 1, label = "group", premium = "premium", period = ["Q1", "Q2", "Q3", "Q4"], overall = "overall", against = "against", status = "status",
  total_premium = "total_premium", total_overall = "total_overall", total_against = "total_against", total_period = ["total_1", "total_2", "total_3", "total_4"],
  target = "target", premium_fmt = ",", period_fmt = ".1%", overall_fmt = ".1%", csv = "heat-matrix" }) {
  const first = (c) => (c == null || !rows.length ? null : rows[0][c]);
  const goal = first(target);
  // shade by distance from the target in three steps, good below and bad above (in bold); within one point, none
  const shade = (v) => {
    if (v == null || goal == null) return undefined;
    const d = Math.round((v - goal) * 10000) / 100, a = Math.abs(d), n = a >= 6 ? 3 : a >= 3 ? 2 : a >= 1 ? 1 : 0;
    return n ? { background: `color-mix(in srgb, ${d > 0 ? "var(--bad)" : "var(--good)"} ${n * 16 - 2}%, transparent)`, ...(d > 0 ? { fontWeight: "bold" } : {}) } : undefined;
  };
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-07">
      <h2 className="lib-card-label"><span>{rows[lead][label]} runs above the {format(goal, overall_fmt)} target in every quarter</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      <p className="cap">Incurred loss ratio by product and quarter, shaded by distance from the {format(goal, overall_fmt)} target</p>
      <div className="scale"><span>Below target by 6+, 3 to 6, 1 to 3 pts</span><span className="steps">{[-7, -4, -2, 0, 2, 4, 7].map((d) => <span key={d} style={shade(goal + d / 100)} />)}</span><span>Above by 1 to 3, 3 to 6, 6+ pts, in bold</span></div>
      <div className="tw">
        <table className="lib-table hmx">
          <thead><tr><th className="left">{titleOf(label)}</th><th>Premium ($K)</th>{period.map((c) => <th key={c}>{titleOf(c)}</th>)}<th className="yr">{titleOf(overall)}</th><th>Against target</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr className={i === lead ? "on" : ""} key={i}>
                <td className="left">{r[label]}</td><td>{format(r[premium], premium_fmt)}</td>
                {period.map((c) => <td className="hm" style={shade(r[c])} key={c}>{format(r[c], period_fmt)}</td>)}
                <td className="hm yr" style={shade(r[overall])}>{format(r[overall], overall_fmt)}</td>
                <td><span className={`lib-delta ${r[status]}`}>{r[against]}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td className="left">Total</td><td>{format(first(total_premium), premium_fmt)}</td>
              {total_period.map((c) => <td className="hm" style={shade(first(c))} key={c}>{format(first(c), period_fmt)}</td>)}
              <td className="hm yr" style={shade(first(total_overall))}>{format(first(total_overall), overall_fmt)}</td>
              <td><span className="lib-delta neutral">{first(total_against)}</span></td></tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default function Preview() { return <HeatMatrix rows={sample} />; }
