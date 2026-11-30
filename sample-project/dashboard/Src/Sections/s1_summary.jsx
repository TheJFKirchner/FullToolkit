// Summary: LY-12 summary-band-figures, copied from the design library. Change anything in this file.
// The numbers are worked out in Python by its analytic in Analysis/overview.py (the metrics figure, figure_2 ...).
// The words are yours: write each sentence from the metrics with Src/Lib/words.js, so it stays true for every filter
// choice (rose or fell, above or below, the place chosen). The library's sample wording below is flagged MANUAL by
// npm run check until it is replaced.
import Item from '../Components/Item.jsx';
import * as w from '../Lib/words.js';

export const meta = {
  id: 's1_summary', title: 'Summary', tab: 'overview', use: 'LY-12', library: 'none', frame: 'bare',
  description: 'Summary: summary-band-figures, its figures from its analytic',
  tables: ['claims'],
};

// The item's headline sentence (HTML, its figures in spans); the section's heading is the same words as plain text.
const head = (m) => `Cost per member rose <span data-spot="figure">${w.esc(w.number(m.figure))}</span>, almost all of it from outpatient prices; use of care barely moved at <span data-spot="figure-2">${w.esc(w.number(m.figure_2))}</span>.`;
export const headline = (m) => w.plain(head(m));

// The item's block, its figure spots filled from the metrics at every filter change.
export const html = (m) => `<section class="xc">
<div class="xc-say">
<p class="lib-lab" data-spot="kicker">In short</p>
<p class="xc-head" data-spot="headline">${head(m)}</p>
</div>
<dl class="xc-stats">
<div class="xc-stat"><dd data-spot="figure-3">${w.esc(w.number(m.figure_3))}</dd><dt data-spot="text">cost per member per month</dt></div>
<div class="xc-stat"><dd data-spot="figure-4">${w.esc(w.compact(m.figure_4))}</dd><dt data-spot="text-2">above plan, down from 3.9</dt></div>
<div class="xc-stat"><dd data-spot="figure-5">${w.esc(w.number(m.figure_5))}</dd><dt data-spot="text-3">states above 9%</dt></div>
</dl>
</section>`;

const css = `[data-item="LY-12"] .xc { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 28px; background: var(--tint); border-left: 6px solid var(--blue); border-radius: var(--radius); padding: 18px 24px; }
[data-item="LY-12"] .xc .xc-say { flex: 1 1 360px; min-width: 0; }
[data-item="LY-12"] .xc .xc-head { margin: 4px 0 0; font: var(--heading-weight) 21px/1.35 var(--heading-font); color: var(--navy); }
[data-item="LY-12"] .xc .xc-head [data-spot^="figure"] { color: var(--blue); white-space: nowrap; font-variant-numeric: tabular-nums; }
[data-item="LY-12"] .xc .xc-stats { flex: 0 1 auto; display: flex; flex-wrap: wrap; gap: 12px 0; margin: 0; }
[data-item="LY-12"] .xc .xc-stat { padding: 0 22px; border-left: 1px solid var(--rule); min-width: 96px; }
[data-item="LY-12"] .xc .xc-stat:first-child { border-left: 0; padding-left: 0; }
[data-item="LY-12"] .xc .xc-stat dd { margin: 0; font: var(--heading-weight) 28px/1.1 var(--heading-font); color: var(--navy); font-variant-numeric: tabular-nums; }
[data-item="LY-12"] .xc .xc-stat dt { margin-top: 4px; font-size: 12px; line-height: 1.3; color: var(--muted); max-width: 12em; }`;

export default function Section({ data, metrics }) {
  return <Item use="LY-12" html={html} css={css} rows={data.rows} slots={{}} metrics={metrics} />;
}
