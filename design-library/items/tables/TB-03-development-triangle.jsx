// TB-03 development-triangle, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for setting or explaining a lag reserve: cumulative paid claims by incurral month and lag with the latest diagonal boxed, age-to-age and completion factors in the footer, and the ultimate and IBNR each row implies.
// data: label (text, one); lag (number, one or more); ultimate (number, one); ibnr (number, one); total-paid (text, optional); total-ultimate (figure, optional); total-ibnr (figure, optional)
// recipe: One row per incurral period; lag: one column per development month, cumulative paid, empty after the latest diagonal; factors: the age-to-age and completion rows as text, one row each, the same lag columns, drawn as <DevelopmentTriangle rows={data} factors={factors} />; the totals on the first row
// Copy DevelopmentTriangle into a section file and draw it with the figure's rows. Its column names are its props (the defaults below name the sample's).
// Its look: tool/items.css, under [data-lib="TB-03"]; the CSV button: tool/runtime.js.
// frames: any
import { format, title as titleOf } from "../../tool/index.js";

export const sample = [
 {"incurred": "Jan", "lag_0": 550, "lag_1": 850, "lag_2": 940, "lag_3": 980, "lag_4": 995, "lag_5": 1000, "ultimate": 1000, "ibnr": 0, "total_paid": "Paid to date 5,325", "total_ultimate": 6010, "total_ibnr": 685},
 {"incurred": "Feb", "lag_0": 530, "lag_1": 820, "lag_2": 900, "lag_3": 940, "lag_4": 955, "lag_5": null, "ultimate": 960, "ibnr": 5},
 {"incurred": "Mar", "lag_0": 575, "lag_1": 885, "lag_2": 975, "lag_3": 1020, "lag_4": null, "lag_5": null, "ultimate": 1042, "ibnr": 22},
 {"incurred": "Apr", "lag_0": 550, "lag_1": 850, "lag_2": 940, "lag_3": null, "lag_4": null, "lag_5": null, "ultimate": 1002, "ibnr": 62},
 {"incurred": "May", "lag_0": 560, "lag_1": 870, "lag_2": null, "lag_3": null, "lag_4": null, "lag_5": null, "ultimate": 1024, "ibnr": 154},
 {"incurred": "Jun", "lag_0": 540, "lag_1": null, "lag_2": null, "lag_3": null, "lag_4": null, "lag_5": null, "ultimate": 982, "ibnr": 442},
];

export const basisLine = "Paid through Jun &middot; volume-weighted factors, no tail after lag 5 &middot; ultimate = paid to date / completion &middot; sample values";

export const css = `
.tw { overflow-x: auto; }
.tri { min-width: 760px; }
.tri th, .tri td { white-space: nowrap; }
.tri thead tr:first-child th { border-bottom: 1px solid var(--tbl-rule); }
.tri thead th.grp { text-align: center; }
.tri th.res, .tri td.res { border-left: 1.5px solid var(--tbl-rule-strong); }
.tri td.dg { font-weight: 700; box-shadow: inset 0 0 0 2px var(--blue); }
.tri td.nil { color: transparent; }
.tri tfoot tr.fac td { font-weight: 600; color: var(--card-muted, var(--muted)); background: transparent; border-top: 1px solid var(--tbl-rule); }
.tri tfoot tr.fac:first-child td { border-top: 2px solid var(--tbl-rule-strong); }
.tri tr.on td:last-child { font-weight: 700; }
.tri tfoot tr.tot td.sum { font-weight: 600; color: var(--card-muted, var(--muted)); }
.lib-panel .sw { display: inline-block; width: 12px; height: 12px; margin: 0 4px -1px 0; box-shadow: inset 0 0 0 2px var(--blue); }
`;

// the factor rows under the triangle: text, the same lag columns
export const sampleFactors = [
 {"incurred": "Age-to-age, to next lag", "lag_0": "1.546", "lag_1": "1.103", "lag_2": "1.044", "lag_3": "1.016", "lag_4": "1.005", "lag_5": "1.000"},
 {"incurred": "Completion", "lag_0": "55.0%", "lag_1": "85.0%", "lag_2": "93.8%", "lag_3": "97.9%", "lag_4": "99.5%", "lag_5": "100.0%"},
];

// lead: the index of the row to mark as the lead row (default: the last)
function DevelopmentTriangle({ rows, factors = [], lead = rows.length - 1, label = "incurred", lag = ["lag_0", "lag_1", "lag_2", "lag_3", "lag_4", "lag_5"], ultimate = "ultimate", ibnr = "ibnr",
  total_paid = "total_paid", total_ultimate = "total_ultimate", total_ibnr = "total_ibnr", fmt = ",", csv = "triangle" }) {
  const first = (c) => (c == null || !rows.length ? null : rows[0][c]);
  const lastCol = (r) => { let k = -1; lag.forEach((c, j) => { if (r[c] != null) k = j; }); return k; };
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-03">
      <h2 className="lib-card-label"><span>{rows[lead][label]} carries {format(rows[lead][ibnr], "$,")}K of the {format(first(total_ibnr), "$,")}K IBNR</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      <p className="cap">Cumulative paid claims ($K) by incurral month and development lag; <span className="sw" />latest diagonal, paid to date</p>
      <div className="tw">
        <table className="lib-table tri">
          <thead>
            <tr><th className="left" rowSpan={2}>{titleOf(label)}</th><th className="grp" colSpan={lag.length}>Development lag, months</th><th className="res" rowSpan={2}>Ultimate ($K)</th><th rowSpan={2}>IBNR ($K)</th></tr>
            <tr>{lag.map((c) => <th key={c}>{String(c).replace(/^\D+/, "")}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr className={i === lead ? "on" : ""} key={i}>
                <td className="left">{r[label]}</td>
                {lag.map((c, j) => <td className={j === lastCol(r) ? "dg" : r[c] == null ? "nil" : ""} key={c}>{r[c] == null ? "\u00a0" : format(r[c], fmt)}</td>)}
                <td className="res">{format(r[ultimate], fmt)}</td><td>{format(r[ibnr], fmt)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {factors.map((f, i) => <tr className="fac" key={i}><td className="left">{f[label]}</td>{lag.map((c) => <td key={c}>{f[c]}</td>)}<td className="res" /><td /></tr>)}
            <tr className="tot"><td className="left">Total</td><td className="sum" colSpan={lag.length}>{first(total_paid)}</td><td className="res">{format(first(total_ultimate), fmt)}</td><td>{format(first(total_ibnr), fmt)}</td></tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default function Preview() { return <DevelopmentTriangle rows={sample} factors={sampleFactors} />; }
