// LY-12 summary-band-figures, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure); figure_6 (number, figure); figure_7 (number, figure); figure_8 (number, figure)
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
