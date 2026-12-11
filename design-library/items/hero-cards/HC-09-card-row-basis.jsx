// HC-09 card-row-basis, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a row of four small figure cards that work as a set at the top of a report or dashboard, each with its change and good direction, sharing one basis line; best used for the opening summary of member months, PMPM, loss ratio and completion.
// data: label (text, one); value (text, one); change (text, one); status (text, one); compare (text, one); direction (text, optional); basis (figure, optional)
// recipe: One card per measure (four fit a row); status: good, bad or neutral (volume); direction: which way is better, in words
// frames: any
// Copy CardRowBasis into a section file and draw it with the figure's rows: <CardRowBasis rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-09"].

export const sample = [
 {"basis": "incurred Jan to Dec, paid through Mar (3 months run-out), completed with IBNR; last year on the same basis.", "measure": "Member months", "figure": "1.20M", "change": "▲ 3.1%", "status": "neutral", "compare": "on 1.164M last year", "direction": "Volume: the denominator"},
 {"measure": "Allowed PMPM", "figure": "$412", "change": "▲ 6.2%", "status": "bad", "compare": "on $388 last year", "direction": "Lower is better"},
 {"measure": "Loss ratio", "figure": "86.4%", "change": "▲ 2.3 pts", "status": "bad", "compare": "on 84.1% last year", "direction": "Lower is better · target 85.0%"},
 {"measure": "Claims completion", "figure": "95%", "change": "▲ 1 pt", "status": "good", "compare": "on 94% last year", "direction": "Higher is better: less left to estimate"},
];

export const css = `
.fit > [data-visual] { margin: auto 0; }
.set .lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr)); gap: 14px; }
.set .dir { margin-top: 6px; }
.set .head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 10px; }
.set .head b { font: var(--heading-weight) calc(var(--card-figure-size, 44px) * .4)/1.25 var(--heading-font); color: var(--navy); }
.set .setbasis { margin: 12px 0 0; padding-top: 10px; border-top: 1px solid var(--rule); }
.set .setbasis b { color: var(--ink); font-weight: 600; }
`;
export const basisLine = "Sample values";

// basis: a column holding the basis shared by all the cards (its first non-empty value is shown under them); null: none; direction: null for no line
function CardRowBasis({ rows, label = "measure", value = "figure", change = "change", status = "status", compare = "compare", direction = "direction", basis = "basis" }) {
  const shared = basis ? (rows.find((r) => r[basis] != null) || {})[basis] : null;
  return (
    <div className="set" data-lib="HC-09">
      <div className="head"><b>Period summary, all products</b><span className="lib-card-label">Against last year</span></div>
      <div className="lib-cards">
        {rows.map((r, i) => (
          <div className={"lib-card " + (r[status] || "")} key={i}>
            <div className="lib-card-label">{r[label]}</div>
            <div className="lib-card-figure">{r[value]}</div>
            <div className="lib-card-note"><span className={"lib-card-delta " + (r[status] || "")}>{r[change]}</span> <span className="cmp">{r[compare]}</span></div>
            {direction ? <div className="dir lib-card-note">{r[direction]}</div> : null}
          </div>
        ))}
      </div>
      {shared == null ? null : <p className="setbasis lib-card-note"><b>Basis for all {rows.length === 4 ? "four" : rows.length}:</b> {shared}</p>}
    </div>
  );
}

export default function Preview() { return <CardRowBasis rows={sample} />; }
