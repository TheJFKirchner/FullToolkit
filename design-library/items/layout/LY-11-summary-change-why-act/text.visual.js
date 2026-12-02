// LY-11 summary-change-why-act, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure)
const file       = "sample";
const figure     = "figure";
const figure_2   = "figure_2";
const figure_3   = "figure_3";
const figure_4   = "figure_4";
const format     = "+.1%";
const figure_2_format = "{v.1} pts";
const figure_3_format = "$short.1";
const figure_4_format = ".1%";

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
<p class="lib-source" data-spot="footnote">Latest year against the year before · sample wording</p>
</section>`;
};
