// Detail summary: LY-13 note-findings-list, copied from the design library. Change anything in this file.
// The numbers are worked out in Python by its analytic in Analysis/detail.py (the metrics figure, figure_2 ...).
// The words are yours: write each sentence from the metrics with Src/Lib/words.js, so it stays true for every filter
// choice (rose or fell, above or below, the place chosen). The library's sample wording below is flagged MANUAL by
// npm run check until it is replaced.
import Item from '../Components/Item.jsx';
import * as w from '../Lib/words.js';

export const meta = {
  id: 's3_detail_summary', title: 'Detail summary', tab: 'detail', use: 'LY-13', library: 'none', frame: 'bare',
  description: 'Detail summary: note-findings-list, its figures from its analytic',
  tables: ['claims'],
};

// The item's headline sentence (HTML, its figures in spans); the section's heading is the same words as plain text.
const head = (m) => `What the monthly figures show`;
export const headline = (m) => w.plain(head(m));

// The item's block, its figure spots filled from the metrics at every filter change.
export const html = (m) => `<section class="na">
<h3 class="na-head" data-spot="headline">${head(m)}</h3>
<ul data-spot="bullets">
<li><b>The rise is steady, not a spike.</b> Every month since the spring sits between <span data-spot="figure">${w.esc(w.number(m.figure))}</span> and <span data-spot="figure-2">${w.esc(w.number(m.figure_2))}</span> above the same month last year.</li>
<li><b>Large claims are not the cause.</b> Leaving out claims over $100K lowers the trend by only <span data-spot="figure-3">${w.esc(w.number(m.figure_3))}</span>.</li>
<li><b>The newest months will move.</b> About <span data-spot="figure-4">${w.esc(w.compact(m.figure_4))}</span> of their cost is still to be paid, so read them as a floor.</li>
</ul>
<p class="lib-source" data-spot="footnote">Paid claims by month of service &#183; sample wording</p>
</section>`;

const css = `[data-item="LY-13"] .na { max-width: 62em; }
[data-item="LY-13"] .na .na-head { margin: 0 0 8px; font: var(--heading-weight) 18px/1.3 var(--heading-font); color: var(--navy); }
[data-item="LY-13"] .na ul { list-style: none; margin: 0; padding: 0; }
[data-item="LY-13"] .na li { position: relative; padding: 7px 0 7px 22px; font-size: 15px; line-height: 1.5; color: var(--ink); }
[data-item="LY-13"] .na li + li { border-top: 1px solid var(--rule); }
[data-item="LY-13"] .na li::before { content: ""; position: absolute; left: 2px; top: 15px; width: 8px; height: 8px; background: var(--blue); border-radius: 1px; }
[data-item="LY-13"] .na li b { color: var(--navy); }
[data-item="LY-13"] .na [data-spot^="figure"] { font-weight: 700; color: var(--navy); white-space: nowrap; font-variant-numeric: tabular-nums; }
[data-item="LY-13"] .na .lib-source { margin-top: 10px; }`;

export default function Section({ data, metrics }) {
  return <Item use="LY-13" html={html} css={css} rows={data.rows} slots={{}} metrics={metrics} />;
}
