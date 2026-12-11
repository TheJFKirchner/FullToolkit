// TB-08 monthly-experience, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for the regular monthly experience report: member months, paid, IBNR, incurred, percent complete, PMPM against plan and the variance by incurral month, with year-to-date and rolling-12 rows and months under 95% complete marked as estimates.
// data: title (figure, optional); label (text, one); members (number, one); paid (number, one); ibnr (number, one); incurred (number, one); complete (number, one); pmpm (number, one); plan (number, one); gap (text, one); gap-pct (text, one); status (text, one)
// recipe: One row per period; incurred = paid + ibnr; pmpm = incurred / members; complete: share complete as a fraction; prior, ytd and rolling are one row each in the same columns, drawn as <MonthlyExperience rows={data} prior={prior} ytd={ytd} rolling={rolling} />; the title on the first row
// Copy MonthlyExperience into a section file and draw it with the figure's rows. Its column names are its props (the defaults below name the sample's).
// Its look: tool/items.css, under [data-lib="TB-08"]; the CSV button: tool/runtime.js.
// frames: any
import { format } from "../../tool/index.js";

export const sample = [
 {"title": "Year to date runs $3.10 PMPM (0.7%) over plan; the largest overruns are still estimates", "group": "Jan", "volume": 10000, "paid": 4120, "ibnr": 30, "incurred": 4150, "complete": 0.993, "pmpm": 415, "plan": 420, "gap": "▼ −5.00", "gap_pct": "−1.2%", "status": "good"},
 {"group": "Feb", "volume": 10050, "paid": 4120, "ibnr": 60, "incurred": 4180, "complete": 0.986, "pmpm": 415.92, "plan": 420, "gap": "▼ −4.08", "gap_pct": "−1.0%", "status": "good"},
 {"group": "Mar", "volume": 10100, "paid": 4190, "ibnr": 110, "incurred": 4300, "complete": 0.974, "pmpm": 425.74, "plan": 420, "gap": "▲ +5.74", "gap_pct": "+1.4%", "status": "bad"},
 {"group": "Apr", "volume": 10100, "paid": 3980, "ibnr": 280, "incurred": 4260, "complete": 0.934, "pmpm": 421.78, "plan": 420, "gap": "▲ +1.78", "gap_pct": "+0.4%", "status": "bad"},
 {"group": "May", "volume": 10150, "paid": 3700, "ibnr": 650, "incurred": 4350, "complete": 0.851, "pmpm": 428.57, "plan": 420, "gap": "▲ +8.57", "gap_pct": "+2.0%", "status": "bad"},
 {"group": "Jun", "volume": 10200, "paid": 2420, "ibnr": 1980, "incurred": 4400, "complete": 0.55, "pmpm": 431.37, "plan": 420, "gap": "▲ +11.37", "gap_pct": "+2.7%", "status": "bad"},
];

export const basisLine = "Paid through Jun &middot; year to date Jan to Jun, rolling 12 Jul to Jun &middot; incurred = paid + IBNR &middot; PMPM = incurred / member months &middot; total plan weighted by member months &middot; sample values";

export const css = `
.tw { overflow-x: auto; }
.mx { min-width: 800px; }
.mx th, .mx td { white-space: nowrap; }
.mx th { padding: 8px 8px; letter-spacing: .06em; }
.mx td { padding: 7px 8px; }
.mx th.pm, .mx td.pm { border-left: 1.5px solid var(--tbl-rule); }
.mx td.pmv { font-weight: 600; color: var(--card-ink, var(--navy)); }
.mx tr.pri td { color: var(--card-muted, var(--muted)); border-bottom: 1.5px solid var(--tbl-rule-strong); }
.mx tr.pri td.pmv { color: var(--card-muted, var(--muted)); }
.mx tr.est td.e { font-style: italic; }
.mx .tag { display: inline-block; margin-left: 6px; padding: 0 5px; font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; font-style: normal; color: var(--card-muted, var(--muted)); border: 1px solid currentColor; border-radius: var(--radius); }
.mx .pc { display: inline-block; min-width: 46px; margin-left: 6px; font-size: .9em; color: var(--card-muted, var(--muted)); }
.mx tfoot td { padding: 8px 8px; }
.mx tfoot tr + tr td { border-top: 1px solid var(--tbl-rule); }
`;

// one row above the months, and one each under them: the same columns
export const samplePrior = [
 {"group": "Jul to Dec, prior", "volume": 59400, "paid": 23880, "ibnr": 20, "incurred": 23900, "complete": 0.999, "pmpm": 402.36, "plan": 400, "gap": "▲ +2.36", "gap_pct": "+0.6%", "status": "bad"},
];
export const sampleYtd = [
 {"group": "Year to date", "volume": 60600, "paid": 22530, "ibnr": 3110, "incurred": 25640, "complete": 0.879, "pmpm": 423.1, "plan": 420, "gap": "▲ +3.10", "gap_pct": "+0.7%", "status": "bad"},
];
export const sampleRolling = [
 {"group": "Rolling 12 months", "volume": 120000, "paid": 46410, "ibnr": 3130, "incurred": 49540, "complete": 0.937, "pmpm": 412.83, "plan": 410.1, "gap": "▲ +2.73", "gap_pct": "+0.7%", "status": "bad"},
];

// below: months under this share complete are marked as estimates; lead: the index of the row to mark as the lead row (default: the last)
function MonthlyExperience({ rows, prior = [], ytd = [], rolling = [], lead = rows.length - 1, below = 0.95, title = "title", label = "group", members = "volume", paid = "paid",
  ibnr = "ibnr", incurred = "incurred", complete = "complete", pmpm = "pmpm", plan = "plan", gap = "gap", gap_pct = "gap_pct", status = "status",
  members_fmt = ",", complete_fmt = ".1%", csv = "monthly" }) {
  const fx = (v) => (v == null ? "" : v.toFixed(2));
  const n = (v) => format(v, members_fmt);
  const cells = (r, est) => (
    <>
      <td>{n(r[members])}</td><td>{n(r[paid])}</td><td>{n(r[ibnr])}</td><td className={est ? "e" : ""}>{n(r[incurred])}</td><td>{format(r[complete], complete_fmt)}</td>
      <td className={"pm pmv " + (est ? "e" : "")}>{fx(r[pmpm])}</td><td>{fx(r[plan])}</td>
      <td className={"left " + (est ? "e" : "")}><span className={`lib-delta ${r[status]}`}>{r[gap]}</span><span className="pc">{r[gap_pct]}</span></td>
    </>
  );
  const line = (r, cls, k) => <tr className={cls} key={k}><td className="left">{r[label]}</td>{cells(r, false)}</tr>;
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-08">
      <h2 className="lib-card-label"><span>{(rows.find((r) => r[title] != null && r[title] !== "") || {})[title]}</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      <p className="cap">Experience by incurral month, $ PMPM against plan; <span className="tag">est.</span> under {format(below, ".0%")} complete, incurred includes IBNR</p>
      <div className="tw">
        <table className="lib-table mx">
          <thead><tr><th className="left">Incurred</th><th>Member months</th><th>Paid ($K)</th><th>IBNR ($K)</th><th>Incurred ($K)</th><th>Complete</th><th className="pm">PMPM ($)</th><th>Plan ($)</th><th className="left">Against plan</th></tr></thead>
          <tbody>
            {prior.map((r, i) => line(r, "pri", "p" + i))}
            {rows.map((r, i) => {
              const est = r[complete] < below;
              return <tr className={(est ? "est" : "") + " " + (i === lead ? "on" : "")} key={i}><td className="left">{r[label]}{est ? <span className="tag">est.</span> : null}</td>{cells(r, est)}</tr>;
            })}
          </tbody>
          <tfoot>{ytd.map((r, i) => line(r, "", "y" + i))}{rolling.map((r, i) => line(r, "", "r" + i))}</tfoot>
        </table>
      </div>
    </div>
  );
}

export default function Preview() { return <MonthlyExperience rows={sample} prior={samplePrior} ytd={sampleYtd} rolling={sampleRolling} />; }
