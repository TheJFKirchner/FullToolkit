// LY-11 summary-change-why-act, copied from the design library. Edit freely.
// Use for an executive summary on a page that leads to a decision or a next look: a three-column brief (what changed, why, what to look at next), each column one figure and one or two sentences, stacked when narrow; the third label becomes "What to do" only when the data supports a recommendation.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure)
// sits: top
const file       = "sample";
const figure     = "figure";
const figure_2   = "figure_2";
const figure_3   = "figure_3";
const figure_4   = "figure_4";
const format     = "+.1%";
const figure_2_format = "{v.1} pts";
const figure_3_format = "$short.1";
const figure_4_format = ".1%";

export const sample = [
 {"figure": 0.068, "figure_2": 4.1, "figure_3": 3200000, "figure_4": 0.035},
];

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<section class="lib-panel xb">
<p class="lib-lab" data-spot="kicker">Executive summary</p>
<h2 class="xb-head" data-spot="headline">Outpatient prices pushed cost per member well past plan; two contracts hold most of the gap</h2>
<div class="xb-cols">
<div class="xb-col"><p class="lib-lab" data-spot="kicker-2">What changed</p><p class="xb-fig">${h.format(h.first(rows, figure), format)}</p><p data-spot="text">Cost per member against last year, about twice the planned ${h.format(h.first(rows, figure_4), figure_4_format)}.</p></div>
<div class="xb-col"><p class="lib-lab" data-spot="kicker-3">Why</p><p class="xb-fig">${h.format(h.first(rows, figure_2), figure_2_format)}</p><p data-spot="text-2">comes from outpatient prices, mostly imaging and day surgery; use of care is flat.</p></div>
<div class="xb-col"><p class="lib-lab" data-spot="kicker-4">What to look at next</p><p class="xb-fig">${h.format(h.first(rows, figure_3), figure_3_format)}</p><p data-spot="text-3">a year rides on the two imaging contracts due for renewal; their prices are the place to look first.</p></div>
</div>
</section>`;
};

export const css = `
.xb { container-type: inline-size; padding: 24px 28px 16px; }
.xb .lib-lab { font-size: 12px; }
.xb .xb-head { margin: 8px 0 24px; font: var(--heading-weight) 24px/1.25 var(--heading-font); color: var(--navy); max-width: 30em; }
.xb .xb-cols { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 20px 32px; }
.xb .xb-col { min-width: 0; padding: 14px 0 0; border-top: 2px solid var(--navy); }
.xb .xb-col .lib-lab { margin: 0; color: var(--blue); }
/* the figure opens its sentence, so it sits close to the words and well clear of the label */
.xb .xb-fig { margin: 12px 0 4px; font: var(--heading-weight) 36px/1.1 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; white-space: nowrap; }
.xb .xb-col p:last-child { margin: 0; font-size: 15px; line-height: 1.55; color: var(--ink); max-width: 36ch; }
@container (max-width: 700px) {
  .xb .xb-head { font-size: 22px; margin-bottom: 20px; }
  .xb .xb-cols { grid-auto-flow: row; }
  .xb .xb-col { display: grid; grid-template-columns: 7rem minmax(0, 1fr); column-gap: 16px; align-items: baseline; }
  .xb .xb-col .lib-lab { grid-column: 1 / -1; }
  .xb .xb-fig { margin: 8px 0 0; font-size: 28px; }
}
`;
