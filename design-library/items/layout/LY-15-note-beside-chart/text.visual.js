// LY-15 note-beside-chart, copied from the design library. Edit freely.
// data: figure (number, figure); figure_2 (number, figure); figure_3 (number, figure)
const file            = "sample";
const figure          = "figure";
const figure_2        = "figure_2";
const figure_3        = "figure_3";
const format          = "{v} points";
const figure_2_format = ".1%";
const figure_3_format = ".1%";

export const sample = [
 {"figure": 3, "figure_2": 0.035, "figure_3": 0.065},
];

export default (rows, h) => {
  const n = (c, s) => h.html`<span class="fg">${h.format(h.first(rows, c), s)}</span>`;
  return h.html`
<div class="nc-side">
<p class="lib-lab" data-spot="kicker">What this shows</p>
<h3 class="nc-head" data-spot="headline">The gap to plan opened in March</h3>
<p class="nc-text" data-spot="text">Each month since March runs at least ${n(figure, format)} above the planned ${n(figure_2, figure_2_format)}.</p>
<p class="nc-text" data-spot="text-2">June eased to ${n(figure_3, figure_3_format)}; one month is too few to call a turn.</p>
</div>`;
};

export const css = `
.nc-side { box-sizing: border-box; flex: 1 1 260px; min-width: 0; max-width: 24rem; height: 100%; display: flex; flex-direction: column; border-left: 3px solid var(--blue); padding: 4px 0 4px 20px; }
.nc-side .lib-lab { margin: 0; font-size: 12px; }
.nc-side .nc-head { margin: 8px 0 12px; font: var(--heading-weight) 18px/1.3 var(--heading-font); color: var(--navy); }
.nc-side p.nc-text { margin: 0 0 12px; font-size: 15px; line-height: 1.55; color: var(--ink); }
.nc-side .fg { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
`;
