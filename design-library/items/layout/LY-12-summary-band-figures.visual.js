// LY-12 summary-band-figures, copied from the design library. Edit freely.
// Use for an executive summary on a dashboard or short page where the summary must take little height: one sentence with its figures inline and two or three supporting figures beside it (below it when narrow).
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure); figure_6 (number, figure); figure_7 (number, figure); figure_8 (number, figure)
// sits: top
const file       = "sample";
const figure     = "figure";
const figure_2   = "figure_2";
const figure_3   = "figure_3";
const figure_4   = "figure_4";
const figure_5   = "figure_5";
const figure_6   = "figure_6";
const figure_7   = "figure_7";
const figure_8   = "figure_8";
const format     = ".1%";
const figure_2_format = "+.1%";
const figure_3_format = "$,";
const figure_4_format = "{v.1} pts";
const figure_5_format = "{v.1}";
const figure_6_format = ",";
const figure_7_format = ",";
const figure_8_format = ".0%";

export const sample = [
 {"figure": 0.068, "figure_2": 0.006, "figure_3": 412, "figure_4": 2.7, "figure_5": 3.9, "figure_6": 12, "figure_7": 51, "figure_8": 0.09},
];

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<section class="xc">
<div class="xc-say">
<p class="lib-lab" data-spot="kicker">In short</p>
<p class="xc-head" data-spot="headline">Cost per member rose ${n(figure, format)}, almost all of it from outpatient prices; use of care barely moved at ${n(figure_2, figure_2_format)}.</p>
</div>
<dl class="xc-stats">
<div class="xc-stat"><dd>${h.format(h.first(rows, figure_3), figure_3_format)}</dd><dt data-spot="text">cost per member per month</dt></div>
<div class="xc-stat"><dd>${h.format(h.first(rows, figure_4), figure_4_format)}</dd><dt data-spot="text-2">above plan, down from ${h.format(h.first(rows, figure_5), figure_5_format)}</dt></div>
<div class="xc-stat"><dd>${h.format(h.first(rows, figure_6), figure_6_format)} of ${h.format(h.first(rows, figure_7), figure_7_format)}</dd><dt data-spot="text-3">states above ${h.format(h.first(rows, figure_8), figure_8_format)}</dt></div>
</dl>
</section>`;
};

export const css = `
.xc { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 20px 40px; background: var(--tint); border-left: 6px solid var(--blue); border-radius: var(--radius); padding: 20px 28px 22px 24px; }
.xc .xc-say { flex: 3 1 420px; min-width: 0; max-width: 36em; }
.xc .lib-lab { margin: 0; font-size: 12px; line-height: 1.3; }
/* the sentence in regular weight, its figures bold: weight carries the emphasis, the colour stays navy on the tint */
.xc .xc-head { margin: 8px 0 0; font: 400 21px/1.4 var(--heading-font); color: var(--navy); }
.xc .xc-head .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
.xc .xc-stats { container-type: inline-size; flex: 2 1 320px; min-width: 0; display: flex; flex-wrap: wrap; gap: 12px 20px; margin: 0; }
.xc .xc-stat { flex: 1 1 calc((330px - 100%) * 999); min-width: 0; padding: 10px 0 0; border-top: 2px solid var(--navy); }
.xc .xc-stat dd { margin: 0; font: var(--heading-weight) 24px/1.15 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; white-space: nowrap; }
.xc .xc-stat dt { margin-top: 6px; font-size: 13px; line-height: 1.35; color: var(--muted); max-width: 16em; }
@container (max-width: 330px) {
  .xc .xc-stat { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); column-gap: 12px; align-items: baseline; }
  .xc .xc-stat dd { font-size: 22px; }
  .xc .xc-stat dt { margin-top: 0; }
}
`;
