// TB-01 ledger-meters, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a monthly or quarterly cost readout against plan: paid and PMPM by service category against plan, each PMPM with an inline meter carrying a plan tick (over plan in the bad colour), the gap to plan in dollars and percent, the lead row marked and a CSV button.
// data: title (figure, optional); caption (figure, optional); label (text, one); paid (number, one); pmpm (number, one); plan (number, one); gap (text, one); gap-pct (text, one); status (text, one); pmpm-bar (number, one); plan-bar (number, one); total-paid (figure, optional); total-pmpm (figure, optional); total-plan (figure, optional); total-gap (figure, optional); total-gap-pct (figure, optional); total-status (figure, optional)
// recipe: title, caption: the heading (a finding, with its figures) and the line under it; pmpm-bar, plan-bar: pmpm and plan as % of the meter scale (the sample: $0 to $140); gap: pmpm minus plan as text with its arrow (▲ +6.00, ▼ −1.00); status: bad over plan, good under; the figures (title, caption, totals) on the first row
// Copy LedgerMeters into a section file and draw it with the figure's rows: <LedgerMeters rows={data} />. Its column names are its props (the defaults below name the sample's).
// Its look: tool/items.css, under [data-lib="TB-01"]; the CSV button: tool/runtime.js.
// frames: any
import { format, title as titleOf } from "../../tool/index.js";

export const sample = [
 {"title": "Pharmacy runs 7.3% over plan; the total is $7.00 PMPM over", "caption": "Incurred PMPM by service category against plan; 120,000 member months", "service_category": "Inpatient", "paid": 15120, "pmpm": 126, "plan": 120, "gap": "▲ +6.00", "gap_pct": "+5.0%", "status": "bad", "pmpm_bar": 90, "plan_bar": 85.71, "total_paid": 53280, "total_pmpm": 444, "total_plan": 437, "total_gap": "▲ +7.00", "total_gap_pct": "+1.6%", "total_status": "bad"},
 {"service_category": "Outpatient", "paid": 11880, "pmpm": 99, "plan": 100, "gap": "▼ −1.00", "gap_pct": "−1.0%", "status": "good", "pmpm_bar": 70.71, "plan_bar": 71.43},
 {"service_category": "Professional", "paid": 13440, "pmpm": 112, "plan": 115, "gap": "▼ −3.00", "gap_pct": "−2.6%", "status": "good", "pmpm_bar": 80, "plan_bar": 82.14},
 {"service_category": "Pharmacy", "paid": 10560, "pmpm": 88, "plan": 82, "gap": "▲ +6.00", "gap_pct": "+7.3%", "status": "bad", "pmpm_bar": 62.86, "plan_bar": 58.57},
 {"service_category": "Other", "paid": 2280, "pmpm": 19, "plan": 20, "gap": "▼ −1.00", "gap_pct": "−5.0%", "status": "good", "pmpm_bar": 13.57, "plan_bar": 14.29},
];

export const basisLine = "Incurred 12 months, three months' run-out, completed &middot; PMPM = paid / member months &middot; meters on a $0 to $140 scale &middot; sample values";

export const css = `
.tw { overflow-x: auto; }
.lg { min-width: 700px; }
.lg th, .lg td { white-space: nowrap; }
.lg td.val .lib-meter { position: relative; width: 150px; margin-right: 12px; }
.lg td.val .lib-meter i { position: absolute; top: -4px; width: 3px; height: 20px; background: var(--card-ink, var(--navy)); }
.lg td.val .n { display: inline-block; min-width: 56px; text-align: right; font-weight: 600; }
.lg td.pct { color: var(--card-muted, var(--muted)); }
.legend { margin: 0 0 4px; font-size: var(--card-note-size, 13px); color: var(--card-muted, var(--muted)); }
.legend .tk { display: inline-block; width: 3px; height: 14px; margin: 0 6px -2px 0; background: var(--card-ink, var(--navy)); }
`;

// lead: the index of the row to mark as the lead row; a column set to null is left out (no heading, caption or total)
function LedgerMeters({ rows, lead = 3, title = "title", caption = "caption", label = "service_category", paid = "paid", pmpm = "pmpm", plan = "plan",
  gap = "gap", gap_pct = "gap_pct", status = "status", pmpm_bar = "pmpm_bar", plan_bar = "plan_bar", total_paid = "total_paid",
  total_pmpm = "total_pmpm", total_plan = "total_plan", total_gap = "total_gap", total_gap_pct = "total_gap_pct", total_status = "total_status",
  fmt = ",", csv = "ledger" }) {
  const fx = (v) => (v == null ? "" : v.toFixed(2));
  const first = (c) => (c == null || !rows.length ? null : rows[0][c]);
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-01">
      <h2 className="lib-card-label"><span>{first(title) == null ? "" : first(title)}</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      {first(caption) == null ? null : <p className="cap">{first(caption)}</p>}
      <p className="legend"><span className="tk" />Plan on each meter; meter in the bad colour when over plan</p>
      <div className="tw">
        <table className="lib-table lg">
          <thead><tr><th className="left">{titleOf(label)}</th><th>Paid ($K)</th><th>PMPM ($)</th><th>Plan ($)</th><th>Against plan ($)</th><th>Against plan (%)</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr className={i === lead ? "on" : ""} key={i}>
                <td className="left">{r[label]}</td>
                <td>{format(r[paid], fmt)}</td>
                <td className="val"><span className="lib-meter"><b className={r[status] === "bad" ? "bad" : ""} style={{ width: `${r[pmpm_bar]}%` }} /><i style={{ left: `${r[plan_bar]}%` }} /></span><span className="n">{fx(r[pmpm])}</span></td>
                <td>{fx(r[plan])}</td>
                <td><span className={`lib-delta ${r[status]}`}>{r[gap]}</span></td>
                <td className="pct">{r[gap_pct]}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td className="left">Total</td><td>{format(first(total_paid), fmt)}</td><td className="val"><span className="n">{fx(first(total_pmpm))}</span></td><td>{fx(first(total_plan))}</td><td><span className={`lib-delta ${first(total_status)}`}>{first(total_gap)}</span></td><td className="pct">{first(total_gap_pct)}</td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}

export default function Preview() { return <LedgerMeters rows={sample} />; }
