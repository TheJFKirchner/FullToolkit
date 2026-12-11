// HC-06 rank-dots, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for where one group stands among its peers, as its figure and a numbered row of rank positions with its own filled; best used when a region, product or plan needs to be placed against the others, such as second-highest PMPM of six regions.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); rank (text, one); note (text, optional); basis (text, optional); rank-pos (number, one); rank-of (number, one); first-key (text, optional); last-key (text, optional)
// recipe: One card per measure; rank in words (2nd highest of 6 groups); rank-pos, rank-of: the position and the size of the set, which draw the dots
// frames: any
// Copy RankDots into a section file and draw it with the figure's rows: <RankDots rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-06"].

export const sample = [
 {"measure": "Allowed PMPM, Region North", "figure": "$455", "change": "▲ $18 on last year", "compare": "· lower is better", "status": "bad", "rank": "2nd highest of 6 regions", "pos": 2, "set_size": 6, "first_key": "Highest cost", "last_key": "Lowest", "note": "All regions $412 · highest $470", "basis": "Incurred Jan to Dec, paid through Mar, completed · age and sex adjusted"},
 {"measure": "Generic dispensing rate, Product B", "figure": "88%", "change": "▲ 2 pts on last year", "compare": "· higher is better", "status": "good", "rank": "Highest of 5 products", "pos": 1, "set_size": 5, "first_key": "Highest rate", "last_key": "Lowest", "note": "All products 84% · lowest 79%", "basis": "Pharmacy scripts paid Jan to Dec · share of scripts filled as generic"},
];

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.rank { font: var(--heading-weight) calc(var(--card-figure-size, 44px) * .45)/1.25 var(--heading-font); color: var(--card-ink, var(--navy)); margin: 4px 0 0; }
.dots { display: flex; flex-wrap: wrap; gap: 8px; margin: 20px 0 6px; }
.dots span { flex: 1; max-width: 46px; height: 34px; display: flex; align-items: center; justify-content: center; box-sizing: border-box; border: 1.5px solid var(--navy); background: var(--paper); color: var(--muted); font-size: 13px; font-weight: 600; }
.dots span.on { background: var(--blue); border-color: var(--blue); color: var(--paper); }
.ends { display: flex; justify-content: space-between; font-size: 12px; color: var(--card-muted, var(--muted)); }
.lib-card-note.cardnote { margin: 12px 0 16px; }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;
export const basisLine = "Sample values";

// pos: this item's place (1 is first); setSize: how many in the set; compare: the words after the change, null for none
function RankDots({ rows, label = "measure", value = "figure", change = "change", compare = "compare", status = "status", rank = "rank", pos = "pos", setSize = "set_size", firstKey = "first_key", lastKey = "last_key", note = "note", basis = "basis" }) {
  return (
    <div className="lib-cards" data-lib="HC-06">
      {rows.map((r, i) => (
        <div className={"lib-card " + (r[status] || "")} key={i}>
          <div className="lib-card-label">{r[label]}</div>
          <div className="lib-card-figure">{r[value]}</div>
          <div className="lib-card-note"><span className={"lib-card-delta " + (r[status] || "")}>{r[change]}</span> {compare ? r[compare] : ""}</div>
          <p className="rank">{r[rank]}</p>
          <div className="dots" role="img" aria-label={r[rank]}>
            {Array.from({ length: r[setSize] }, (_, k) => <span key={k} className={k + 1 === r[pos] ? "on" : ""}>{k + 1}</span>)}
          </div>
          <div className="ends" style={{ maxWidth: `${54 * r[setSize] - 8}px` }}><span>{r[firstKey]}</span><span>{r[lastKey]}</span></div>
          <p className="lib-card-note cardnote">{r[note]}</p>
          <div className="cardbasis lib-card-note">{r[basis]}</div>
        </div>
      ))}
    </div>
  );
}

export default function Preview() { return <RankDots rows={sample} />; }
