// LY-13 note-findings-list, copied from the design library (converted from its old form). Edit freely.
// data: figure (number, figure); figure_2 (text, figure); figure_3 (number, figure); figure_4 (text, figure); figure_5 (text, figure); figure_6 (number, figure)
const file              = "s1_paid_by_month::metrics";
const paid_by_type_file = "s2_paid_by_type::metrics";
const figure            = "smallest";
const format            = "$short.0";
const figure_2          = "smallest_label";
const figure_3          = "largest";
const figure_3_format   = "$short.0";
const figure_4          = "largest_label";
const figure_5          = "largest_label";
const figure_6          = "share";
const figure_6_format   = ".0%";

export default (rows, h, files) => h.html`
<section class="na">
<h3 class="na-head" data-spot="headline">What the claims show</h3>
<ul data-spot="bullets">
<li><b>Month to month.</b> Paid ran from <span data-spot="figure">${h.format(h.first(rows, figure), format)}</span> in ${h.first(rows, figure_2)} to <span data-spot="figure-2">${h.format(h.first(rows, figure_3), figure_3_format)}</span> in ${h.first(rows, figure_4)}.</li>
<li><b>By claim type.</b> ${h.first(files[paid_by_type_file], figure_5)} claims were <span data-spot="figure-3">${h.format(h.first(files[paid_by_type_file], figure_6), figure_6_format)}</span> of what was paid.</li>
<li><b>Read with care.</b> This is made-up data, so none of it says anything about real claims.</li>
<li>[[C2]]</li>
</ul>
<p class="lib-source" data-spot="footnote">Comes from sample claims data, October 2024 to September 2026; paid claims only</p>
</section>`;
