// LY-10 summary-answer-findings, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure)
const file       = "sample";
const figure     = "figure";
const figure_2   = "figure_2";
const figure_3   = "figure_3";
const figure_4   = "figure_4";
const figure_5   = "figure_5";
const format     = ".1%";
const figure_2_format = "{v.1} points";
const figure_3_format = ".1%";
const figure_4_format = "{v.1}";
const figure_5_format = "{v.1} points";

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<section class="lib-panel xa">
<p class="lib-lab" data-spot="kicker">Executive summary</p>
<h2 class="xa-head" data-spot="headline">Cost per member is up ${n(figure, format)} on last year, about twice the planned rise</h2>
<p class="xa-lede" data-spot="text">Most of the rise comes from higher prices for outpatient care, not from members using more care; the gap to plan has started to close.</p>
<ol class="xa-list" data-spot="bullets">
<li><b>Prices drive the rise.</b> Outpatient prices add ${n(figure_2, figure_2_format)} of it, mostly imaging and day surgery.</li>
<li><b>Use is steady.</b> Visits per thousand members moved ${n(figure_3, figure_3_format)}, inside the normal range.</li>
<li><b>The gap to plan is narrowing.</b> It fell from ${n(figure_4, figure_4_format)} to ${n(figure_5, figure_5_format)} over the last three months.</li>
</ol>
<p class="lib-source" data-spot="footnote">Latest year against the year before · sample wording</p>
</section>`;
};
