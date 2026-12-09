// HC-07 driver-sentence, copied from the design library. Edit freely.
// Use for one sentence naming the biggest driver of a change, on the band colour, with a strip showing its share of the total; best used beside the figure cards when the reader's next question is what caused the movement.
// data: label (text, one); said (text, one); share (number, one); share-label (text, one); compare (text, optional); note (text, optional); basis (text, optional); status (text, one)
// recipe: One card per driver; said: the finding as one sentence; share: the driver's part as a % (the bar's width); status: good or bad
// frames: any
// from: james-themes
const file = "sample";
const label = "measure";
const said = "said";
const share = "share";
const share_label = "share_label";
const compare = "compare";
const note = "note";
const basis = "basis";
const status = "status";

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }

.drv { display: flex; flex-direction: column; }
.drv .said { font: var(--heading-weight) calc(var(--card-figure-size, 44px) * .6)/1.25 var(--heading-font); margin: 12px 0 18px; }
.drv .strip { overflow-x: clip; height: 16px; border: 1.5px solid currentColor; }
.drv .strip b { display: block; height: 16px; background: currentColor; }
.drv .share { display: flex; justify-content: space-between; margin-top: 6px; }
.drv .lib-card-note.note { margin: 14px 0 16px; }
.drv .cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid currentColor; }
.drv .tag { font-weight: 700; }
`;

export const sample = [
 {"measure": "Main driver of the cost increase", "said": "Pharmacy drove 58% of the $24 rise in allowed PMPM.", "share": 58, "share_label": "Pharmacy 58% of the rise", "compare": "Last year 41%", "note": "Unfavourable: specialty drugs are $9 of the $14 pharmacy increase.", "basis": "Allowed PMPM, incurred Jan to Dec against last year, paid through Mar", "status": "bad"},
 {"measure": "Main driver of the result against plan", "said": "Fewer inpatient admissions explain 70% of the $2.0M under plan.", "share": 70, "share_label": "Admissions 70% of the variance", "compare": "Next: unit cost 18%", "note": "Favourable: admissions per 1,000 are 6% below the plan assumption.", "basis": "Incurred claims against plan, Jan to Dec, completed with IBNR", "status": "good"},
];

export const basisLine = "Sample values. The top bar carries the status colour; the note says it in words.";

export default (rows, h) => h.html`
<div class="lib-cards">${rows.map(r => h.html`
<div class="lib-card ${r[status]} drv">
<div class="lib-card-label">${r[label]}</div>
<div class="said">${r[said]}</div>
<div class="strip" role="img" aria-label="${r[share_label]}"><b style="width: ${r[share]}%;"></b></div>
<div class="share lib-card-note"><span class="tag">${r[share_label]}</span><span>${r[compare]}</span></div>
<p class="note lib-card-note">${r[note]}</p>
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`)}
</div>`;
