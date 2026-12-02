// LY-15 note-beside-chart, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure)
const file            = "sample";
const figure          = "figure";
const figure_2        = "figure_2";
const figure_3        = "figure_3";
const format          = "{v} points";
const figure_2_format = ".1%";
const figure_3_format = ".1%";

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<div class="nc-side">
<p class="lib-lab" data-spot="kicker">What this shows</p>
<h3 class="nc-head" data-spot="headline">The gap to plan opened in March</h3>
<p class="nc-text" data-spot="text">Each month since March runs at least ${n(figure, format)} above the planned ${n(figure_2, figure_2_format)}.</p>
<p class="nc-text" data-spot="text-2">June eased to ${n(figure_3, figure_3_format)}; one month is too few to call a turn.</p>
<p class="lib-source" data-spot="footnote">Bars: trend by month · dashed line: plan · sample wording</p>
</div>`;
};
