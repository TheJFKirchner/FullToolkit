// EXAMPLE section: revenue by month (CT-35 plain-line). Its visual is ./s2_revenue_trend.visual.js: edit it freely.
// Its rows (one per month: month, revenue) come from its analytic in Analysis/example.py (revenue_trend). Replace with real sections.
// commentary: the id of its commentary.json item (optional; nothing shows when the file or the id is missing).
import Item from '../Components/Item.jsx';
import visual from './s2_revenue_trend.visual.js?raw';

export const meta = {
  id: 's2_revenue_trend',
  title: 'Monthly revenue',
  description: 'Revenue by month over two years, as a line',
  tab: 'overview',
  use: 'CT-35',
  library: 'echarts',
  commentary: 'C1',
};

// The bullets under the heading. Numbers only as live references {metric|format}.
export const note = `
- Revenue in {latest_month|name} was {latest_revenue|compact}, which {yoy_change|direction} {yoy_change|pct:1} versus the same month a year earlier.
`;
export const basis = 'Comes from the synthetic sales table, the last 24 months; every region';

export default function Section({ data, metrics }) {
  return <Item use="CT-35" script={visual} rows={data.rows} basis={basis} metrics={metrics} />;
}
