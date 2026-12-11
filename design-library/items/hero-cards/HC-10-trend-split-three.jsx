// HC-10 trend-split-three, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for a PMPM trend with its split into unit cost, utilisation and mix as three small signed bars on one scale; best used when the reader needs to see which of the three moved the cost trend, and whether any part pulled the other way.
// data: label (text, one); value (text, one); compare (text, one); status (text, one); check (text, optional); basis (text, optional); part (text, one); part-delta (text, one); part-tone (text, one); part-bar (number, one)
// recipe: One card per group, its rows repeating the card's columns; part, part-delta, part-tone, part-bar: one row per part; the bar is signed, on one shared scale
// frames: any
// Copy TrendSplitThree into a section file and draw it with the figure's rows: <TrendSplitThree rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: tool/items.css, under [data-lib="HC-10"].

export const sample = [
 {"measure": "Allowed PMPM trend, Product A", "figure": "+6.7%", "compare": "$386 to $412 PMPM on last year · lower is better", "status": "bad", "check": "Parts add to the total: 4.1 + 2.1 + 0.5 = 6.7 points", "basis": "Incurred Jan to Dec against last year, paid through Mar, completed", "part": "Unit cost", "part_delta": "▲ 4.1 pts", "part_tone": "bad", "part_bar": 54},
 {"measure": "Allowed PMPM trend, Product A", "part": "Utilisation", "part_delta": "▲ 2.1 pts", "part_tone": "bad", "part_bar": 28},
 {"measure": "Allowed PMPM trend, Product A", "part": "Mix", "part_delta": "▲ 0.5 pts", "part_tone": "bad", "part_bar": 7},
 {"measure": "Allowed PMPM trend, Product B", "figure": "+3.1%", "compare": "$350 to $361 PMPM on last year · lower is better", "status": "bad", "check": "Parts add to the total: 4.5 − 1.8 + 0.4 = 3.1 points", "basis": "Incurred Jan to Dec against last year, paid through Mar, completed", "part": "Unit cost", "part_delta": "▲ 4.5 pts", "part_tone": "bad", "part_bar": 59},
 {"measure": "Allowed PMPM trend, Product B", "part": "Utilisation", "part_delta": "▼ 1.8 pts", "part_tone": "good", "part_bar": -24},
 {"measure": "Allowed PMPM trend, Product B", "part": "Mix", "part_delta": "▲ 0.4 pts", "part_tone": "bad", "part_bar": 5},
];

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.parts { display: grid; grid-template-columns: repeat(3, 1fr); margin: 18px 0 4px; }
.part { text-align: center; }
.part .lib-card-delta { display: block; font-size: calc(var(--card-delta-size, 14px) * 1.2); }
.plot { position: relative; height: 96px; margin: 6px 0; }
.plot .zero { position: absolute; left: 0; right: 0; top: 66px; height: 2px; background: var(--card-ink, var(--navy)); }
.plot b { position: absolute; left: 30%; width: 40%; }
.plot b.up { bottom: 30px; background: var(--bad); }
.plot b.down { top: 68px; background: var(--good); }
.part .name { font-size: var(--card-label-size, 12px); font-weight: 600; color: var(--navy); }
.lib-card-note.check { text-align: center; margin: 10px 0 16px; }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;
export const basisLine = "Sample values. Parts in points of PMPM trend, interaction shared in; bars share one scale; up is a cost increase.";

// one card per measure: its first row carries the card's columns; every row of the measure is one part
// partBar: signed height in px (up above the zero line, down below), one scale for all the bars
function TrendSplitThree({ rows, label = "measure", value = "figure", compare = "compare", status = "status", check = "check", basis = "basis", part = "part", partDelta = "part_delta", partTone = "part_tone", partBar = "part_bar" }) {
  const labels = [...new Set(rows.map((r) => r[label]))];
  return (
    <div className="lib-cards" data-lib="HC-10">
      {labels.map((l) => {
        const g = rows.filter((p) => p[label] === l), r = g[0];
        return (
          <div className={"lib-card " + (r[status] || "")} key={l}>
            <div className="lib-card-label">{l}</div>
            <div className="lib-card-figure">{r[value]}</div>
            <div className="lib-card-note">{r[compare]}</div>
            <div className="parts" role="img" aria-label={g.map((p) => p[part] + " " + p[partDelta]).join(", ")}>
              {g.map((p, i) => (
                <div className="part" key={i}>
                  <span className={"lib-card-delta " + (p[partTone] || "")}>{p[partDelta]}</span>
                  <div className="plot"><div className="zero" /><b className={p[partBar] < 0 ? "down" : "up"} style={{ height: `${Math.abs(p[partBar])}px` }} /></div>
                  <div className="name">{p[part]}</div>
                </div>
              ))}
            </div>
            <div className="check lib-card-note">{r[check]}</div>
            <div className="cardbasis lib-card-note">{r[basis]}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function Preview() { return <TrendSplitThree rows={sample} />; }
