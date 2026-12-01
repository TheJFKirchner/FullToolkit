// Detail summary: LY-12 summary-band-figures, copied from the design library.
// Its words are ./s6_detail_summary.visual.js, a visual script reading one row of figures (converted by npm run convert).
import Item from '../Components/Item.jsx';
import visual from './s6_detail_summary.visual.js?raw';
import * as w from '../Lib/words.js';

export const meta = {
  id: 's6_detail_summary', title: 'Detail summary', tab: 'detail', use: 'LY-12', library: 'none', frame: 'bare',
  description: 'Detail summary: summary-band-figures, its figures from its analytic',
  tables: ['claims_paid'],
};

// The item's headline sentence (HTML, its figures in spans); the section's heading is the same words as plain text.
const head = (m) => `The detail view covers <span data-spot="figure">${w.esc(w.compact(m.figure))}</span> paid across <span data-spot="figure-2">${w.esc(w.number(m.figure_2))}</span> claim lines.`;
export const headline = (m) => w.plain(head(m));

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
  return <Item use="LY-12" script={visual} css={css} rows={data.rows} metrics={metrics} />;
}
