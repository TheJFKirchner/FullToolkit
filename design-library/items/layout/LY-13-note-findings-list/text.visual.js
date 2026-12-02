// LY-13 note-findings-list, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure)
const file       = "sample";
const figure     = "figure";
const figure_2   = "figure_2";
const figure_3   = "figure_3";
const figure_4   = "figure_4";
const figure_5   = "figure_5";
const format     = ".1%";
const figure_2_format = ".1%";
const figure_3_format = "$short";
const figure_4_format = "{v.1} points";
const figure_5_format = ".0%";

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<section class="na">
<h3 class="na-head" data-spot="headline">What the monthly figures show</h3>
<ul data-spot="bullets">
<li><b>The rise is steady, not a spike.</b> Every month since the spring sits between ${n(figure, format)} and ${n(figure_2, figure_2_format)} above the same month last year.</li>
<li><b>Large claims are not the cause.</b> Leaving out claims over ${n(figure_3, figure_3_format)} lowers the trend by only ${n(figure_4, figure_4_format)}.</li>
<li><b>The newest months will move.</b> About ${n(figure_5, figure_5_format)} of their cost is still to be paid, so read them as a floor.</li>
</ul>
<p class="lib-source" data-spot="footnote">Paid claims by month of service · sample wording</p>
</section>`;
};
