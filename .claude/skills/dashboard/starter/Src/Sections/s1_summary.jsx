// EXAMPLE section: two figure tiles (HC-15 figure-tiles). Its visual is ./s1_summary.visual.js: edit it freely.
// Its rows (one per tile: measure, figure, note) come from its analytic in Analysis/example.py (summary). Replace with real sections.
import Item from '../Components/Item.jsx';
import visual from './s1_summary.visual.js?raw';

export const meta = {
  id: 's1_summary',
  title: 'Summary',
  description: 'Trailing twelve months revenue and the latest month, as tiles',
  tab: 'overview',
  use: 'HC-15',
  library: 'none',
};

// The bullets under the heading. Numbers only as live references {metric|format}.
export const note = `
- Revenue over the trailing year through {latest_month|name} was {revenue_t12|compact}, which {revenue_change|direction} {revenue_change|pct:1} versus the year before.
`;
export const basis = 'Comes from the synthetic sales table, the last 24 months; every region';

export default function Section({ data, metrics }) {
  return <Item use="HC-15" script={visual} rows={data.rows} basis={basis} metrics={metrics} />;
}
