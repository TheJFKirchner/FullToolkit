// LY-12 summary-band-figures, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure); figure_4 (number, figure); figure_5 (number, figure)
const file     = "s6_detail_summary";
const figure   = "figure";
const figure_2 = "figure_2";
const figure_3 = "figure_3";
const figure_4 = "figure_4";
const figure_5 = "figure_5";
const format          = "$short";
const figure_2_format = ",";
const figure_3_format = "$cents";
const figure_4_format = "$short";
const figure_5_format = "$cents";

export default (rows, h) => {
  const n = (c, s, spot) => h.html`<span data-spot="${spot}">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<section class="xc">
<div class="xc-say">
<p class="lib-lab" data-spot="kicker">Detail</p>
<p class="xc-head" data-spot="headline">The detail view covers ${n(figure, format, "figure")} paid across ${n(figure_2, figure_2_format, "figure-2")} claim lines.</p>
</div>
<dl class="xc-stats">
<div class="xc-stat"><dd>${h.format(h.first(rows, figure_3), figure_3_format)}</dd><dt data-spot="text">average paid per claim line</dt></div>
<div class="xc-stat"><dd>${h.format(h.first(rows, figure_4), figure_4_format)}</dd><dt data-spot="text-2">largest paid claim line</dt></div>
<div class="xc-stat"><dd>${h.format(h.first(rows, figure_5), figure_5_format)}</dd><dt data-spot="text-3">smallest paid claim line</dt></div>
</dl>
</section>`;
};
