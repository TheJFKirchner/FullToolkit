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

export const css = `
.xc { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 28px; background: var(--tint); border-left: 6px solid var(--blue); border-radius: var(--radius); padding: 18px 24px; }
.xc .xc-say { flex: 1 1 360px; min-width: 0; }
.xc .xc-head { margin: 4px 0 0; font: var(--heading-weight) 21px/1.35 var(--heading-font); color: var(--navy); }
.xc .xc-head [data-spot^="figure"] { color: var(--blue); white-space: nowrap; font-variant-numeric: tabular-nums; }
.xc .xc-stats { flex: 0 1 auto; display: flex; flex-wrap: wrap; gap: 12px 0; margin: 0; }
.xc .xc-stat { padding: 0 22px; border-left: 1px solid var(--rule); min-width: 96px; }
.xc .xc-stat:first-child { border-left: 0; padding-left: 0; }
.xc .xc-stat dd { margin: 0; font: var(--heading-weight) 28px/1.1 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; }
.xc .xc-stat dt { margin-top: 4px; font-size: 12px; line-height: 1.3; color: var(--muted); max-width: 12em; }
`;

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
