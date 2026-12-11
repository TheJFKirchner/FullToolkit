// HC-05 streak-months, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for how long a result has persisted, as a run of months marked favourable or unfavourable under the current streak; best used when the point is that claims have run above expected, or under target, for several months in a row.
// data: label (text, one); value (text, one); count (text, one); compare (text, optional); status (text, one); basis (text, optional); flag (text, one or more); over-key (text, optional); under-key (text, optional)
// recipe: One card per measure; flag: one column per period, over or under, each square showing its column name's first letter; count: how many of the periods (7 of the last 12 months); compare: the words after it; the current run is the matching periods at the end
// frames: any
// Copy StreakMonths into a section file and draw it with the figure's rows: <StreakMonths rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-05"].
import { title } from "../../tool/index.js";

export const sample = [
 {"measure": "Months with paid claims above expected", "figure": "4 in a row", "count": "7 of the last 12 months", "compare": "above expected · below is better", "status": "bad", "basis": "Paid in month against expected paid from the pricing basis, Jan to Dec", "over_key": "Above expected", "under_key": "At or below", "Jan": "over", "Feb": "under", "Mar": "over", "Apr": "under", "May": "under", "Jun": "over", "Jul": "under", "Aug": "under", "Sep": "over", "Oct": "over", "Nov": "over", "Dec": "over"},
 {"measure": "Months with loss ratio under target", "figure": "5 in a row", "count": "9 of the last 12 months", "compare": "under the 85% target · under is better", "status": "good", "basis": "Incurred loss ratio by month, completed with IBNR, Jan to Dec", "over_key": "Over target", "under_key": "Under target", "Jan": "over", "Feb": "under", "Mar": "under", "Apr": "under", "May": "under", "Jun": "over", "Jul": "over", "Aug": "under", "Sep": "under", "Oct": "under", "Nov": "under", "Dec": "under"},
];

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.months { display: grid; grid-template-columns: repeat(12, 1fr); gap: 4px; margin: 20px 0 8px; }
.months span { grid-row: 2; height: 30px; display: flex; align-items: center; justify-content: center; font-size: calc(var(--card-note-size, 14px) * .85); font-weight: 700; box-sizing: border-box; }
.months .over { background: var(--bad); color: var(--paper); }
.months .under { background: var(--paper); color: var(--good); border: 2px solid var(--good); }
.months .runbar { grid-row: 1; height: 4px; background: var(--navy); margin: 0 0 2px; }
.key { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: var(--card-note-size, 14px); color: var(--muted); margin: 6px 0 16px; }
.key i { display: inline-block; width: 12px; height: 12px; margin-right: 6px; vertical-align: -1px; box-sizing: border-box; }
.key .o { background: var(--bad); } .key .u { border: 2px solid var(--good); } .key .r { width: 16px; height: 4px; background: var(--navy); vertical-align: 3px; }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;
export const basisLine = "Sample values";

// flags: one column per period holding over or under (each square shows its column's first letter); the current run is the matching periods at the end
function StreakMonths({ rows, label = "measure", value = "figure", count = "count", compare = "compare", status = "status", basis = "basis", flags = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], overKey = "over_key", underKey = "under_key" }) {
  return (
    <div className="lib-cards" data-lib="HC-05">
      {rows.map((r, i) => {
        let n = 0;
        for (let j = flags.length - 1; j >= 0 && r[flags[j]] === r[flags[flags.length - 1]]; j--) n++;
        return (
          <div className={"lib-card " + (r[status] || "")} key={i}>
            <div className="lib-card-label">{r[label]}</div>
            <div className="lib-card-figure">{r[value]}</div>
            <div className="lib-card-note"><b className={"lib-card-delta " + (r[status] || "")}>{r[count]}</b> {compare ? r[compare] : ""}</div>
            <div className="months" role="img" aria-label={`${r[label]}: ${r[count]}, ${r[value]}`}>
              <i className="runbar" style={{ gridColumn: `${flags.length - n + 1} / span ${n}` }} />
              {flags.map((c) => <span key={c} className={r[c] || ""}>{title(c).charAt(0)}</span>)}
            </div>
            <div className="key"><span><i className="o" />{r[overKey]}</span><span><i className="u" />{r[underKey]}</span><span><i className="r" />Current run</span></div>
            <div className="cardbasis lib-card-note">{r[basis]}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function Preview() { return <StreakMonths rows={sample} />; }
