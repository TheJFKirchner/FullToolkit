// TB-04 experience-contribution, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for explaining what drove cost trend: PMPM by service category, prior against current, with trend split into utilisation and unit cost for every row and the total, each trend coloured against the pricing assumption and a centred bar for each category's points of the total trend.
// data: title (figure, optional); caption (figure, optional); label (text, one); prior (number, one); current (number, one); trend (text, one); trend-state (text, one); utilisation (text, one); unit-cost (text, one); contribution (text, one); bar-left (number, one); bar-width (number, one); total-prior (figure, optional); total-current (figure, optional); total-trend (figure, optional); total-utilisation (figure, optional); total-unit-cost (figure, optional); total-contribution (figure, optional); total-flag (figure, optional)
// recipe: trend-state, total-flag: over or under the assumed trend; bar-left, bar-width: % of the bar scale (the zero line sits at 16.67%); the figures (title, caption, totals) on the first row
// Copy ExperienceContribution into a section file and draw it with the figure's rows: <ExperienceContribution rows={data} />. Its column names are its props (the defaults below name the sample's).
// Its look: tool/items.css, under [data-lib="TB-04"]; the CSV button: tool/runtime.js.
// frames: any
import { title as titleOf } from "../../tool/index.js";

export const sample = [
 {"title": "Outpatient and pharmacy add 4.0 of the 5.7 points of trend", "caption": "PMPM by service category, current year against prior; member months 120,000 prior and 123,000 current", "service_category": "Inpatient", "prior": 120, "current": 126, "trend": "+5.0%", "vs_trend": "under", "utilisation": "−1.0%", "unit_cost": "+6.1%", "contribution": "+1.4 pts", "bar_left": 16.67, "bar_width": 47.6, "total_prior": 420, "total_current": 444, "total_trend": "+5.7%", "total_utilisation": "+1.1%", "total_unit_cost": "+4.5%", "total_contribution": "+5.7 pts", "total_flag": "under"},
 {"service_category": "Outpatient", "prior": 90, "current": 99, "trend": "+10.0%", "vs_trend": "over", "utilisation": "+4.0%", "unit_cost": "+5.8%", "contribution": "+2.1 pts", "bar_left": 16.67, "bar_width": 71.4},
 {"service_category": "Professional", "prior": 110, "current": 112, "trend": "+1.8%", "vs_trend": "under", "utilisation": "+0.5%", "unit_cost": "+1.3%", "contribution": "+0.5 pts", "bar_left": 16.67, "bar_width": 15.9},
 {"service_category": "Pharmacy", "prior": 80, "current": 88, "trend": "+10.0%", "vs_trend": "over", "utilisation": "+3.0%", "unit_cost": "+6.8%", "contribution": "+1.9 pts", "bar_left": 16.67, "bar_width": 63.5},
 {"service_category": "Other", "prior": 20, "current": 19, "trend": "−5.0%", "vs_trend": "under", "utilisation": "−3.0%", "unit_cost": "−2.1%", "contribution": "−0.2 pts", "bar_left": 8.7, "bar_width": 7.97},
];

export const basisLine = "Incurred, three months' run-out, completed &middot; trend = (1 + utilisation) &times; (1 + unit cost) &minus; 1 &middot; total utilisation weighted by prior PMPM, unit cost includes mix &middot; sample values";

export const css = `
.tw { overflow-x: auto; }
.ex { min-width: 780px; white-space: nowrap; }
.ex thead tr:first-child th { border-bottom: 1px solid var(--tbl-rule); text-align: center; }
.ex thead tr:first-child th.left { text-align: left; }
.ex .gap { border-left: 1.5px solid var(--tbl-rule); }
.ex .cb { text-align: left; width: 230px; }
.cbar { position: relative; display: inline-block; vertical-align: middle; width: 150px; height: 14px; margin-right: 10px; background: var(--tbl-rule); }
.cbar.blank { visibility: hidden; }
.cbar i { position: absolute; top: 0; height: 14px; background: var(--blue); }
.cbar i.neg { background: var(--teal); }
.cbar s { position: absolute; top: -4px; left: 16.67%; width: 2px; height: 22px; background: var(--card-ink, var(--navy)); }
.cpts { display: inline-block; min-width: 64px; text-align: right; font-weight: 600; }
.legend { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 0 0 4px; font-size: var(--card-note-size, 13px); color: var(--card-muted, var(--muted)); }
`;

const tone = { over: "lib-bad", under: "lib-good" };

// lead: the index of the row to mark as the lead row; zero: where the zero line sits on the bar scale (%)
function ExperienceContribution({ rows, lead = 1, zero = 16.67, title = "title", caption = "caption", label = "service_category", prior = "prior", current = "current",
  trend = "trend", trend_state = "vs_trend", utilisation = "utilisation", unit_cost = "unit_cost", contribution = "contribution",
  bar_left = "bar_left", bar_width = "bar_width", total_prior = "total_prior", total_current = "total_current", total_trend = "total_trend",
  total_utilisation = "total_utilisation", total_unit_cost = "total_unit_cost", total_contribution = "total_contribution", total_flag = "total_flag", csv = "contribution" }) {
  const fx = (v) => (v == null ? "" : v.toFixed(2));
  const first = (c) => (c == null || !rows.length ? null : rows[0][c]);
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-04">
      <h2 className="lib-card-label"><span>{first(title) == null ? "" : first(title)}</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      {first(caption) == null ? null : <p className="cap">{first(caption)}</p>}
      <div className="legend"><span>Trend coloured against the assumption: <b className={tone.over}>above</b>, <b className={tone.under}>at or below</b></span><span>Bar: points of total trend, line at zero</span></div>
      <div className="tw">
        <table className="lib-table ex">
          <thead>
            <tr><th className="left" rowSpan={2}>{titleOf(label)}</th><th colSpan={2}>PMPM ($)</th><th className="gap" colSpan={3}>Trend</th><th className="gap cb" rowSpan={2}>Contribution to trend</th></tr>
            <tr><th>Prior</th><th>Current</th><th className="gap">Total</th><th>Utilisation</th><th>Unit cost</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr className={i === lead ? "on" : ""} key={i}>
                <td className="left">{r[label]}</td><td>{fx(r[prior])}</td><td>{fx(r[current])}</td>
                <td className={`gap t ${tone[r[trend_state]] || ""}`} style={{ fontWeight: 700 }}>{r[trend]}</td>
                <td>{r[utilisation]}</td><td>{r[unit_cost]}</td>
                <td className="gap cb"><span className="cbar"><i className={r[bar_left] < zero ? "neg" : ""} style={{ left: `${r[bar_left]}%`, width: `${r[bar_width]}%` }} /><s /></span><span className="cpts">{r[contribution]}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td className="left">Total</td><td>{fx(first(total_prior))}</td><td>{fx(first(total_current))}</td>
              <td className={`gap t ${tone[first(total_flag)] || ""}`} style={{ fontWeight: 700 }}>{first(total_trend)}</td>
              <td>{first(total_utilisation)}</td><td>{first(total_unit_cost)}</td>
              <td className="gap cb"><span className="cbar blank" /><span className="cpts">{first(total_contribution)}</span></td></tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default function Preview() { return <ExperienceContribution rows={sample} />; }
