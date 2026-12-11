// HC-17 lead-three, copied from the design library (the dashboard's JSX form). Edit freely.
// Use for opening a report or dashboard where one figure matters most: a lead card with a sentence, and exactly three smaller figures with their change below it.
// data: label (text, one); value (number, one); unit (text, one); note (text, optional); change (number, optional); change_note (text, optional); status (text, optional)
// Copy LeadThree into a section file and draw it with the figure's rows: <LeadThree rows={data} />. Its column names are its
// props (the defaults below name the sample's). Its look: .lib-card classes, in the dashboard's tool/items.css.
import { format } from "../../tool/index.js";

export const sample = [
 {"measure": "Lead measure", "figure": 486, "unit": "$,.0", "note": "Sentence about the lead figure, written from the data.", "change": null, "change_note": null, "status": null},
 {"measure": "Measure B", "figure": 412000000, "unit": "$short", "note": null, "change": 24000000, "change_note": "on last year", "status": "bad"},
 {"measure": "Measure C", "figure": 0.864, "unit": ".1%", "note": null, "change": -0.009, "change_note": "on last year", "status": "good"},
 {"measure": "Measure D", "figure": 71200, "unit": "short", "note": null, "change": 0, "change_note": "on last year", "status": "neutral"},
];

// rows: the lead first, then the three smaller figures; unit: each row's own number format; note: the lead's sentence;
// change: the smaller figures' change; status: a column holding good, bad or neutral, for the change
function LeadThree({ rows, label = "measure", value = "figure", unit = "unit", note = "note", change = "change", changeNote = "change_note", status = "status" }) {
  const lead = rows[0], subs = rows.slice(1, 4);
  if (!lead) return null;
  return (
    <div className="lib-card hc17" data-lib="HC-17">
      <div className="lib-card-label">{lead[label]}</div>
      <div className="lib-card-figure">{format(lead[value], lead[unit])}</div>
      <div className="lib-card-note">{lead[note]}</div>
      <div className="hc17-row">
        {subs.map((r, i) => (
          <div className="hc17-sub" key={i}>
            <div className="hc17-sl">{r[label]}</div>
            <div className="hc17-sf">{format(r[value], r[unit])}</div>
            <div><span className={"hc17-sd " + (r[status] || "")}>{format(r[change], "+" + r[unit])}</span> <span className="hc17-sn">{r[changeNote]}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Preview() { return <LeadThree rows={sample} />; }
