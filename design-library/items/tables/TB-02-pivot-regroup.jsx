// TB-02 pivot-regroup, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a pivot the reader regroups in place: pick what goes down the rows, across the columns and which measure fills the cells (paid, member months or PMPM, which is recomputed from the sums, never added), with row and column totals and a CSV of the current view.
// data: dim-1 (text, one); dim-2 (text, one); dim-3 (text, one); paid (number, one); member-months (number, one)
// recipe: One row per combination of the three dimensions; PMPM is recomputed from paid and member months, never added
// Copy PivotRegroup into a section file and draw it with the figure's rows: <PivotRegroup rows={data} />. Its column names are its props (the defaults below name the sample's).
// The reader's picks (rows, columns, value) are its React state. Its look: tool/items.css, under [data-lib="TB-02"]; the CSV button: tool/runtime.js.
// frames: any
import { useState } from "react";
import { title as titleOf } from "../../tool/index.js";

export const sample = [
 {"segment": "Product A", "zone": "Region North", "period": "Q1", "paid": 3285, "volume": 9000},
 {"segment": "Product A", "zone": "Region North", "period": "Q2", "paid": 3385, "volume": 9000},
 {"segment": "Product A", "zone": "Region North", "period": "Q3", "paid": 3455, "volume": 9000},
 {"segment": "Product A", "zone": "Region North", "period": "Q4", "paid": 3555, "volume": 9000},
 {"segment": "Product A", "zone": "Region South", "period": "Q1", "paid": 2080, "volume": 6000},
 {"segment": "Product A", "zone": "Region South", "period": "Q2", "paid": 2145, "volume": 6000},
 {"segment": "Product A", "zone": "Region South", "period": "Q3", "paid": 2190, "volume": 6000},
 {"segment": "Product A", "zone": "Region South", "period": "Q4", "paid": 2255, "volume": 6000},
 {"segment": "Product B", "zone": "Region North", "period": "Q1", "paid": 2650, "volume": 6000},
 {"segment": "Product B", "zone": "Region North", "period": "Q2", "paid": 2730, "volume": 6000},
 {"segment": "Product B", "zone": "Region North", "period": "Q3", "paid": 2790, "volume": 6000},
 {"segment": "Product B", "zone": "Region North", "period": "Q4", "paid": 2870, "volume": 6000},
 {"segment": "Product B", "zone": "Region South", "period": "Q1", "paid": 1890, "volume": 4500},
 {"segment": "Product B", "zone": "Region South", "period": "Q2", "paid": 1945, "volume": 4500},
 {"segment": "Product B", "zone": "Region South", "period": "Q3", "paid": 1985, "volume": 4500},
 {"segment": "Product B", "zone": "Region South", "period": "Q4", "paid": 2045, "volume": 4500},
 {"segment": "Product C", "zone": "Region North", "period": "Q1", "paid": 1500, "volume": 3000},
 {"segment": "Product C", "zone": "Region North", "period": "Q2", "paid": 1545, "volume": 3000},
 {"segment": "Product C", "zone": "Region North", "period": "Q3", "paid": 1575, "volume": 3000},
 {"segment": "Product C", "zone": "Region North", "period": "Q4", "paid": 1620, "volume": 3000},
 {"segment": "Product C", "zone": "Region South", "period": "Q1", "paid": 1425, "volume": 3000},
 {"segment": "Product C", "zone": "Region South", "period": "Q2", "paid": 1465, "volume": 3000},
 {"segment": "Product C", "zone": "Region South", "period": "Q3", "paid": 1495, "volume": 3000},
 {"segment": "Product C", "zone": "Region South", "period": "Q4", "paid": 1540, "volume": 3000},
];

export const basisLine = "Incurred Q1 to Q4, paid with three months' run-out &middot; PMPM = paid / member months of the same cells &middot; sample values";

export const css = `
.tw { overflow-x: auto; }
.pv { min-width: 640px; }
.pv th, .pv td { white-space: nowrap; }
.pv td.tot, .pv th.tot { border-left: 1.5px solid var(--tbl-rule-strong); }
.pv td.tot { font-weight: 700; background: var(--tbl-tint); }
.picks { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 0 0 6px; }
.pick { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: var(--card-note-size, 13px); font-weight: 600; color: var(--card-ink, var(--navy)); }
.pick select { font: inherit; font-size: 14px; font-weight: 500; min-height: 36px; padding: 4px 8px; border: 1.5px solid var(--tbl-rule-strong); border-radius: var(--radius); background: var(--paper); color: var(--ink); cursor: pointer; }
`;

const fx = (v, d) => Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const measures = {
  paid: { label: "Paid claims ($K)", short: "paid claims", of: (s) => s.paid, fmt: (v) => fx(v, 0), money: (v) => "$" + fx(v, 0) + "K" },
  mm:   { label: "Member months", short: "member months", of: (s) => s.mm, fmt: (v) => fx(v, 0), money: (v) => fx(v, 0) },
  pmpm: { label: "PMPM ($)", short: "PMPM", ratio: true, of: (s) => (s.mm ? s.paid * 1000 / s.mm : 0), fmt: (v) => fx(v, 2), money: (v) => "$" + fx(v, 2) },
};

// dims: the three columns that can go down the rows or across; start: what the picks start as (row and col are positions in dims)
function PivotRegroup({ rows, dims = ["segment", "zone", "period"], paid = "paid", member_months = "volume", start = { row: 0, col: 2, val: "paid" }, csv = "pivot" }) {
  const [pick, setPick] = useState(start);
  const m = measures[pick.val] || measures.paid;
  const rk = pick.row, ck = pick.col === pick.row ? [0, 1, 2].find((d) => d !== pick.row) : pick.col;
  const uniq = (c) => rows.map((r) => r[c]).filter((v, i, a) => a.indexOf(v) === i);
  const R = uniq(dims[rk]), C = uniq(dims[ck]);
  const zero = () => ({ paid: 0, mm: 0 }), cell = {}, rt = {}, ct = {}, g = zero();
  rows.forEach((r) => {
    const a = r[dims[rk]], b = r[dims[ck]], k = a + "|" + b;
    [cell[k] = cell[k] || zero(), rt[a] = rt[a] || zero(), ct[b] = ct[b] || zero(), g].forEach((s) => { s.paid += r[paid]; s.mm += r[member_months]; });
  });
  const lead = R.reduce((best, a) => (m.of(rt[a]) > m.of(rt[best]) ? a : best), R[0]);
  const head = m.ratio
    ? `${lead} has the highest PMPM: ${m.money(m.of(rt[lead]))} against ${m.money(m.of(g))} overall`
    : `${lead} carries the most ${m.short}: ${m.money(m.of(rt[lead]))} of ${m.money(m.of(g))}`;
  const pickDim = (id, cur, other) => (
    <select value={cur} data-pick={id} onChange={(e) => setPick({ ...pick, [id]: +e.target.value })}>
      {dims.map((d, i) => <option value={i} key={d} disabled={i === other}>{titleOf(d)}</option>)}
    </select>
  );
  return (
    <div className="lib-panel lib-card lib-card--table" data-lib="TB-02">
      <h2 className="lib-card-label"><span>{head}</span><button type="button" className="lib-mini" data-csv={csv}>CSV</button></h2>
      <p className="cap">{m.label} by {titleOf(dims[rk]).toLowerCase()} and {titleOf(dims[ck]).toLowerCase()}</p>
      <div className="picks">
        <label className="pick">Rows {pickDim("row", rk, ck)}</label>
        <label className="pick">Columns {pickDim("col", ck, rk)}</label>
        <label className="pick">Value <select value={pick.val} data-pick="val" onChange={(e) => setPick({ ...pick, val: e.target.value })}>{Object.keys(measures).map((k) => <option value={k} key={k}>{measures[k].label}</option>)}</select></label>
      </div>
      <div className="tw">
        <table className="lib-table pv">
          <thead><tr><th className="left">{titleOf(dims[rk])}</th>{C.map((b) => <th key={b}>{b}</th>)}<th className="tot">Total</th></tr></thead>
          <tbody>
            {R.map((a) => (
              <tr className={a === lead ? "on" : ""} key={a}><td className="left">{a}</td>{C.map((b) => <td key={b}>{m.fmt(m.of(cell[a + "|" + b] || zero()))}</td>)}<td className="tot">{m.fmt(m.of(rt[a]))}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td className="left">Total</td>{C.map((b) => <td key={b}>{m.fmt(m.of(ct[b]))}</td>)}<td className="tot">{m.fmt(m.of(g))}</td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}

export default function Preview() { return <PivotRegroup rows={sample} />; }
