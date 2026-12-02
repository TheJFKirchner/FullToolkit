// LY-14 note-callout, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (text, figure)
const file       = "sample";
const figure     = "figure";
const figure_2   = "figure_2";
const format     = ".0%";
const figure_2_format = "text";

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<aside class="nb">
<div class="nb-mark" aria-hidden="true">!</div>
<div class="nb-body">
<p class="lib-lab" data-spot="kicker">Read with care</p>
<p class="nb-text" data-spot="text">The latest three months are not complete: about ${n(figure, format)} of their cost is still to be paid, so the trend for them is likely to rise by ${n(figure_2, figure_2_format)}.</p>
<p class="nb-text" data-spot="text-2">Compare like with like: judge the year on the months up to the last complete quarter.</p>
</div>
</aside>`;
};
