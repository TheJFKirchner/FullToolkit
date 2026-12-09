// HC-14 ratio-centre-bar, copied from the design library. Edit freely.
// Use for an actual-to-expected ratio as a bar from 1.00 with the band of normal variation for its credibility, and a plain-words reading; best used to say whether experience really ran above or below the pricing basis or is within chance.
// data: label (text, one); value (text, one); change (text, one); compare (text, optional); status (text, one); reading (text, optional); band-left (number, one); band-width (number, one); bar-left (number, one); bar-width (number, one); band-key (text, optional); basis (text, optional); scale-low (text, one); scale-mid (text, one); scale-high (text, one)
// recipe: One card per group; reading: words to stress between ** and **; band and bar as % of the scale (1.00 at 50%): the band is the normal variation, the bar runs from 1.00 to the ratio; status: good, bad or neutral (within the band)
// frames: any
// from: design-library
const file = "sample";
const label = "measure";
const value = "figure";
const change = "change";
const compare = "compare"; // the words after the change, in plain text; null: none
const status = "status";
const reading = "reading";
const band_left = "band_left";
const band_width = "band_width";
const bar_left = "bar_left";
const bar_width = "bar_width";
const band_key = "band_key";
const basis = "basis";
const scale_low = "scale_low";
const scale_mid = "scale_mid";
const scale_high = "scale_high";

/* reading: words between ** and ** are shown in bold, in the status colour when good or bad */

export const css = `
.lib-cards { grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
.fit > [data-visual] { margin: auto 0; }
.lib-card { display: flex; flex-direction: column; }

.reading { line-height: 1.35; color: var(--ink); margin: 6px 0 0; }
.ae { position: relative; overflow-x: clip; height: 34px; margin: 22px 0 4px; }
.ae .track { position: absolute; left: 0; right: 0; top: 8px; height: 18px; background: var(--track); }
.ae .band { position: absolute; top: 8px; height: 18px; background: var(--chart-muted); }
.ae .one { position: absolute; left: 50%; top: 0; width: 3px; height: 34px; margin-left: -1.5px; background: var(--navy); }
.ae b { position: absolute; top: 12px; height: 10px; }
.ae b.bad { background: var(--bad); } .ae b.good { background: var(--good); } .ae b.neutral { background: var(--muted); }
.axis { position: relative; height: 16px; font-size: calc(var(--card-note-size, 14px) * .85); color: var(--muted); font-variant-numeric: tabular-nums; }
.axis span { position: absolute; transform: translateX(-50%); } .axis span:first-child { transform: none; } .axis span:last-child { transform: translateX(-100%); }
.key { display: flex; flex-wrap: wrap; gap: 4px 16px; color: var(--muted); margin: 10px 0 16px; }
.key i { display: inline-block; width: 14px; height: 10px; margin-right: 6px; vertical-align: -1px; background: var(--chart-muted); }
.cardbasis { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--rule); }
`;

export const sample = [
 {"measure": "Actual to expected claims, Product A", "figure": "1.06", "change": "▲ 0.06 above 1.00", "compare": "· below 1.00 is better", "status": "bad", "reading": "Claims ran **6% above expected**, $7.0M more than the pricing basis, and outside normal variation.", "band_left": 36.67, "band_width": 26.67, "bar_left": 50, "bar_width": 20, "band_key": "Normal variation 0.96 to 1.04 (fully credible)", "basis": "Incurred Jan to Dec, paid through Mar, completed · 24,000 members · expected $116.6M ($405 PMPM), actual $123.6M", "scale_low": "0.85", "scale_mid": "1.00 expected", "scale_high": "1.15"},
 {"measure": "Actual to expected claims, Product B", "figure": "0.97", "change": "▼ 0.03 below 1.00", "compare": "· below 1.00 is better", "status": "neutral", "reading": "Claims ran 3% below expected, $0.6M less, but **within normal variation** for a group this size: not yet a real gain.", "band_left": 30, "band_width": 40, "bar_left": 40, "bar_width": 10, "band_key": "Normal variation 0.94 to 1.06 (60% credible)", "basis": "Incurred Jan to Dec, paid through Mar, completed · 4,000 members · expected $19.2M ($400 PMPM), actual $18.6M", "scale_low": "0.85", "scale_mid": "1.00 expected", "scale_high": "1.15"},
];

export const basisLine = "Sample values. Bar runs from 1.00 to the ratio; the shaded band is the variation expected by chance.";

export default (rows, h) => {
  const bold = (t, s) => String(t == null ? "" : t).split("**").map((p, i) => (i % 2 ? h.html`<b class="${/^(good|bad)$/.test(s) ? "lib-" + s : ""}">${p}</b>` : p));
  return h.html`
<div class="lib-cards">${rows.map(r => h.html`
<div class="lib-card ${r[status]}">
<div class="lib-card-label">${r[label]}</div>
<div class="lib-card-figure">${r[value]}</div>
<div class="lib-card-note"><span class="lib-card-delta ${r[status]}">${r[change]}</span> ${compare ? r[compare] : ""}</div>
<p class="reading lib-card-note">${bold(r[reading], r[status])}</p>
<div class="ae" role="img" aria-label="${r[label]} ${r[value]}; ${r[band_key]}"><div class="track"></div><div class="band" style="left: ${r[band_left]}%; width: ${r[band_width]}%;"></div><b class="${r[status]}" style="left: ${r[bar_left]}%; width: ${r[bar_width]}%;"></b><div class="one"></div></div>
<div class="axis"><span style="left: 0;">${r[scale_low]}</span><span style="left: 50%;">${r[scale_mid]}</span><span style="left: 100%;">${r[scale_high]}</span></div>
<div class="key lib-card-note"><span><i></i>${r[band_key]}</span></div>
<div class="cardbasis lib-card-note">${r[basis]}</div>
</div>`)}
</div>`;
};
